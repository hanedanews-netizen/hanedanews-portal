"""Reversible publication of the national search and daily snapshot."""
from pathlib import Path
import re, gzip, hashlib, json, shutil, sys

NAMES = ('titles.json', 'updates.json')
MARK = b'<script src="/gikai/council-index-v1.js"></script>'
LOADER = r"""// Only the two local council GETs use compressed storage.
(() => {
  const request = window.fetch.bind(window);
  window.fetch = async (resource, options) => {
    if (typeof resource !== 'string' || options && options.method && options.method !== 'GET')
      return request(resource, options);
    const url = new URL(resource, document.baseURI);
    if (url.origin !== location.origin || !['/gikai/titles.json','/gikai/updates.json'].includes(url.pathname))
      return request(resource, options);
    url.pathname += '.gz';
    const response = await request(url, options);
    if (!response.ok) return response;
    const data = new Uint8Array(await response.arrayBuffer());
    // A proxy can already have decoded Content-Encoding.
    const blob = new Blob([data]);
    const body = data[0] === 31 && data[1] === 139
      ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob;
    return new Response(body, {headers: {'Content-Type': 'application/json'}});
  };
})();
"""

def pack(root):
    pages = [root/'index.html', *(p for p in root.glob('[0-9]*/index.html') if len(p.parent.name) in (2,5))]
    if len(pages) != 1836:
        raise ValueError('incomplete council export')
    builds = re.findall(rb'"buildId":"([a-zA-Z0-9_-]{21})"', (root/'index.html').read_bytes())
    if len(builds)!=1:
        raise ValueError('unknown generation')
    manifest = {'build':builds[0].decode()}
    for name in NAMES:
        p = root/name
        raw = p.read_bytes()
        value = json.loads(raw)
        if name == NAMES[0] and (len(value['councils']) != 1788 or not value['rows']):
            raise ValueError('incomplete search')
        if name == NAMES[1] and not value['version']:
            raise ValueError('missing version')
        compressed = gzip.compress(raw, compresslevel=6, mtime=0)
        out = root/(name+'.gz')
        out.write_bytes(compressed)
        if gzip.decompress(out.read_bytes()) != raw:
            raise ValueError(name)
        manifest[name] = dict(bytes=len(raw), packed=len(compressed), sha256=hashlib.sha256(raw).hexdigest())
    for p in pages:
        html = p.read_bytes()
        if html.count(b'</head>') != 1:
            raise ValueError(p)
        if MARK not in html:
            p.write_bytes(html.replace(b'</head>',MARK+b'</head>'))
    (root/'council-index-v1.js').write_text(LOADER,encoding='utf8')
    (root/'council-index.json').write_text(json.dumps(manifest,sort_keys=True)+'\n')
    for name in NAMES:
        (root/name).unlink()
    print(manifest)

def expand(src, dest):
    shutil.copytree(src,dest)
    if not (src/'council-index.json').exists():
        for name in NAMES:
            json.loads((dest/name).read_bytes())
        return
    meta=json.loads((src/'council-index.json').read_bytes())
    for name in NAMES:
        packed=(src/(name+'.gz')).read_bytes()
        raw=gzip.decompress(packed)
        if meta[name]!=dict(bytes=len(raw),packed=len(packed),sha256=hashlib.sha256(raw).hexdigest()):
            raise ValueError('snapshot mismatch '+name)
        with (dest/name).open('xb') as f:
            f.write(raw)

if __name__=='__main__':
    expand(Path(sys.argv[1]),Path(sys.argv[2]))
