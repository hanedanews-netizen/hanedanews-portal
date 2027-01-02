"""Discard verified scan payloads on the ephemeral runner after all consumers."""
import json
import os
import re
import stat
import tempfile
from pathlib import Path

HOLD = ('errors', 'remaining', 'ocr_review', 'unreadable', 'ocr_hold',
        'bill_hold', 'titles_only')


def approved(report):
    seen = set()
    good = set()
    for line in report.splitlines():
        if not line.startswith('COUNCIL '):
            continue
        _, code, outcome, metrics = line.split(' ', 3)
        if not re.fullmatch('[0-9]{5}', code) or code in seen:
            raise ValueError('ambiguous verification report')
        seen.add(code)
        flags = json.loads(metrics)
        if outcome in ('updated', 'unchanged') and all(flags.get(k) == 0 for k in HOLD):
            good.add(code)
    return good


def cleanup(root):
    scan = root / 'scan'
    if scan.resolve(strict=True) != scan or (root/'report').is_symlink():
        raise ValueError('unexpected runner path')
    count = released = 0
    for code in sorted(approved((root/'report').read_text())):
        path = scan / (code + '.json')
        info = path.lstat()
        if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            continue
        raw = json.loads(path.read_bytes())
        if (raw.get('code') != code or raw.get('errors') or raw.get('remaining')
                or raw.get('supplements') or raw.get('discovery') or not raw.get('checked')
                or not raw.get('pages') or raw.get('recovery', {}).get('deferred')):
            continue
        pages = raw['pages']
        if any(not p.get('url') or not re.fullmatch('[a-f0-9]{64}', p.get('digest') or '')
               or p.get('error') or p.get('method') in ('unreadable','ocr-review','ocr-reference')
               for p in pages):
            continue
        # Keep provenance. Never derive a filesystem path from a remote URL.
        summary = dict(code=code, checked=raw['checked'], verified=True,
                       sources=[dict(url=p['url'], digest=p['digest']) for p in pages])
        with tempfile.NamedTemporaryFile(dir=scan, delete=False) as f:
            f.write(json.dumps(summary, ensure_ascii=False).encode())
            f.flush()
            os.fsync(f.fileno())
        tmp = Path(f.name)
        try:
            if json.loads(tmp.read_bytes()) != summary or path.lstat() != info:
                continue
            if tmp.stat().st_size >= info.st_size:
                continue
            released += info.st_size - tmp.stat().st_size
            os.replace(tmp, path)
            count += 1
        finally:
            tmp.unlink(missing_ok=True)
    return count, released


if __name__ == '__main__':
    print('Verified scan cleanup: councils=%d bytes=%d' % cleanup(Path(os.environ['RUNNER_TEMP'])))
