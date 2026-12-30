"""Inspect public minutes binary data. Validation never grants publication approval.

Use validate_links against the same immutable snapshot that supplied the bytes.
No module or JavaScript from the source tree is executed.
"""
import ctypes as ct
import hashlib
import ipaddress
import json
import re
import struct
import subprocess
import sys
import zlib

LIMIT = 16 * 1024 * 1024
ID = re.compile(r'[0-9a-f]{16}')
ANNUAL = re.compile(r'([0-9]{5})/([12][0-9]{3})[.]bin')
PACK = re.compile(r'[0-9]{5}/data/[12][0-9]{3}-([a-f0-9]{16})[.]bin')
SHARD = re.compile(r'([0-9]{5})/fulltext/(s([0-7])-([a-f0-9]{16})[.]bin[.]gz)')
PAGE = re.compile(r'([0-9]{5})/pages[.]bin')
# Versioned executable assets are immutable. Require a deliberate change for any new build.
WASM = {
    'assets/hdi-search-v1.wasm': ('30c4557ad669249cfc76956a7c4235f55fe222bf56b68b7318356da91c028018',
                                  'wasm-search', ['hdi_abi', 'hdi_build', 'hdi_select']),
    'assets/hdi-text-v1.wasm': ('85d161d193ed7209576704be5dd28c72b1341cca5adc25955348000e969bdb2e',
                                'wasm-text', ['hdi_text_abi', 'hdi_crc32', 'hdi_literals', 'hdi_markers']),
    'assets/hdi-text-v2.wasm': ('60706a8a1d387e408f3cd9df283bb61d98b3c214b1345b5edd1ae6404b33ad1d',
                                'wasm-text', ['hdi_text_abi', 'hdi_crc32', 'hdi_literals', 'hdi_markers',
                                              'hdi_weekday', 'hdi_number_check']),
}
CHECK_MODULE = """
const data = require('node:fs').readFileSync(0);
if (!WebAssembly.validate(data)) process.exit(2);
const m = new WebAssembly.Module(data);
const exportsByName = new Map(WebAssembly.Module.exports(m).map(x => [x.name,x.kind]));
if (WebAssembly.Module.imports(m).length || exportsByName.get('memory') !== 'memory' ||
    !process.argv.slice(1).every(n => exportsByName.get(n) === 'function')) process.exit(3);
"""


def _require(ok, reason):
    if not ok:
        raise ValueError(reason)


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _wasm(name, data):
    digest, purpose, functions = WASM[name]
    _require(data.startswith(b'\0asm\1\0\0\0') and _sha(data) == digest, 'wasm version or digest')
    result = subprocess.run(['node', '-e', CHECK_MODULE, 'hdi_alloc', 'hdi_free', *functions],
                            input=data, timeout=10, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    _require(result.returncode == 0, 'wasm module or ABI')
    return purpose


def _gunzip(data):
    obj = zlib.decompressobj(31)
    raw = obj.decompress(data, LIMIT + 1)
    _require(0 < len(raw) <= LIMIT and obj.eof and not obj.unused_data, 'gzip bounds or trailing data')
    return raw


def _unzstd(data):
    _require(data.startswith(b'\x28\xb5\x2f\xfd'), 'zstd signature')
    try:
        from compression import zstd
    except ImportError:
        # Older Python on Ubuntu runners. One frame, known output size, fixed destination bound.
        _require(sys.platform.startswith('linux'), 'Python with compression.zstd required')
        lib = ct.CDLL('libzstd.so.1')
        size = ct.c_size_t
        lib.ZSTD_getFrameContentSize.argtypes = (ct.c_char_p, size)
        lib.ZSTD_getFrameContentSize.restype = ct.c_ulonglong
        lib.ZSTD_findFrameCompressedSize.argtypes = (ct.c_char_p, size)
        lib.ZSTD_findFrameCompressedSize.restype = size
        lib.ZSTD_decompress.argtypes = (ct.c_void_p, size, ct.c_char_p, size)
        lib.ZSTD_decompress.restype = size
        n = lib.ZSTD_getFrameContentSize(data, len(data))
        _require(0 < n <= LIMIT and lib.ZSTD_findFrameCompressedSize(data, len(data)) == len(data),
                 'zstd bounds or trailing data')
        out = ct.create_string_buffer(n)
        _require(lib.ZSTD_decompress(out, n, data, len(data)) == n, 'zstd invalid frame')
        return out.raw
    try:
        d = zstd.ZstdDecompressor(options={zstd.DecompressionParameter.window_log_max: 24})
        raw = d.decompress(data, max_length=LIMIT + 1)
        _require(0 < len(raw) <= LIMIT and d.eof and not d.unused_data, 'zstd bounds or trailing data')
        return raw
    except zstd.ZstdError as exc:
        raise ValueError('invalid zstd') from exc


def _unique(items):
    out = dict(items)
    _require(len(out) == len(items), 'duplicate field')
    return out


def _json(raw):
    return json.loads(raw.decode('utf-8'), object_pairs_hook=_unique)


PRIVATE_TEXT = re.compile(
    r'-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|github_pat_[a-z0-9_]{20,}|gh[pousr]_[a-z0-9]{30,}'
    r'|[a-z]:[\\/](?:users|data|hdi)[\\/]|\\\\[a-z0-9.-]+\\[a-z0-9_-]+'
    r'|https?://(?:localhost|[a-z0-9.-]+[.]local)(?:[:/?#]|$)', re.I)
IP_URL = re.compile(r'https?://(\[[0-9a-f:]+\]|[0-9]+(?:[.][0-9]+){3})(?=[:/?#]|$)', re.I)


def _text(page):
    if not isinstance(page, str) or '\0' in page:
        return False
    if not any(hint in page for hint in (':', chr(92), '-----', '_')):
        return True
    if PRIVATE_TEXT.search(page):
        return False
    for host in IP_URL.findall(page):
        if not ipaddress.ip_address(host.strip('[]')).is_global:
            return False
    return True


def _pages(data, code, read):
    n, = struct.unpack_from('<I', data)
    _require(0 < n <= min(len(data) - 8, 1048576), 'page index header length')
    meta = _json(data[4:4+n])
    _require(isinstance(meta, list) and meta, 'page index header')
    pos = n + 4
    ids = set()
    for row in meta:
        _require(isinstance(row, list) and len(row) == 2, 'page index row')
        key, counts = row
        _require(ID.fullmatch(key) and key not in ids and isinstance(counts, list) and counts, 'page index ID')
        ids.add(key)
        for count in counts:
            _require(type(count) is int and 0 <= count <= (len(data) - pos) // 4, 'page index size')
            end = pos + count * 4
            # Each page is represented by a strictly sorted set of little-endian uint32 values.
            previous = -1
            for value, in struct.iter_unpack('<I', memoryview(data)[pos:end]):
                _require(value > previous, 'page index ordering')
                previous = value
            pos = end
    _require(pos == len(data) and pos > n + 4, 'page index trailing or empty data')
    if read is not None:
        catalog = read(code + '/catalog.js').strip()
        prefix = b'const meetings='
        _require(catalog.startswith(prefix) and catalog.endswith(b';'), 'catalog envelope')
        rows = _json(catalog[len(prefix):-1])
        _require(ids <= {row['id'] for row in rows}, 'page index outside council catalog')
    return 'page-search-index'


def _annual(data, code, year, read):
    docs = _json(_gunzip(data))
    _require(isinstance(docs, dict) and docs, 'annual documents')
    for key, pages in docs.items():
        _require(ID.fullmatch(key) and isinstance(pages, list) and pages
                 and all(_text(page) for page in pages),
                 'annual document or pages')
    if read is not None:
        manifest = _json(read(code + '/minutes.json'))
        file = year + '.bin'
        matches = [f for f in manifest['files'] if f['file'] == file or str(f['year']) == year]
        _require(manifest['code'] == code and len(matches) == 1 and matches[0]['file'] == file
                 and str(matches[0]['year']) == year and matches[0]['sha'] == _sha(data), 'annual manifest')
        items = [r for r in manifest['items'] if str(r['year']) == year]
        _require(len(items) == len(docs) and {r['id'] for r in items} == docs.keys(), 'annual document IDs')
        for row in items:
            _require(re.fullmatch('[0-9a-f]{64}', row['sha256']) and row['id'] == row['sha256'][:16]
                     and type(row['pages']) is int and row['pages'] == len(docs[row['id']]), 'annual page count')
    return 'annual-minutes'


def _shard(data, match, read):
    code, filename, index, prefix = match.groups()
    raw = _gunzip(data)
    digest = _sha(raw)
    _require(len(raw) % 8192 == 0 and digest.startswith(prefix), 'search shard shape or digest')
    if read is not None:
        manifest = _json(read(code + '/fulltext/index-v1.json'))
        _require(manifest['version'] == 'hdi-fulltext-1' and len(manifest['shards']) == 8
                 and isinstance(manifest['records'], list), 'search index version')
        shard = manifest['shards'][int(index)]
        count = len(manifest['records'])
        stride = (count + 7) // 8
        _require(shard['file'] == filename and shard['sha'] == digest
                 and len(raw) == 8192 * stride, 'search shard manifest')
        if count % 8:
            _require(max(raw[stride-1::stride]) < 1 << (count % 8), 'search postings outside catalog')
    return 'fulltext-shard'


def _check(name, data, read):
    try:
        _require(type(data) is bytes and 0 < len(data) <= LIMIT, 'binary payload size')
        if name in WASM:
            return _wasm(name, data)
        if m := PAGE.fullmatch(name):
            return _pages(data, m[1], read)
        if m := ANNUAL.fullmatch(name):
            return _annual(data, m[1], m[2], read)
        if m := SHARD.fullmatch(name):
            return _shard(data, m, read)
        if m := PACK.fullmatch(name):
            raw = _unzstd(data)
            _require(_sha(raw).startswith(m[1]), 'meeting pack content ID')
            docs = _json(raw)
            _require(isinstance(docs, dict) and docs and all(
                ID.fullmatch(k) and v and _text(v) for k, v in docs.items()),
                'meeting pack structure')
            return 'meeting-text-pack'
        raise ValueError('unregistered binary placement')
    except (KeyError, IndexError, TypeError, AttributeError, OSError, zlib.error, struct.error,
            RecursionError, subprocess.SubprocessError) as exc:
        raise ValueError('binary validation or related manifest unavailable') from exc


def validate(name: str, data: bytes) -> str:
    return _check(name, data, None)


def validate_links(name: str, data: bytes, read) -> str:
    _require(callable(read), 'snapshot reader required')
    return _check(name, data, read)
