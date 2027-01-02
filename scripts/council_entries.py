"""Generate official entry metadata without modifying the existing redirect routes."""
from html import escape
from pathlib import Path
import json,re,sys

def generate(src,root):
    areas=json.loads((src/'regions.json').read_bytes())
    codes=json.loads((src/'councils.json').read_bytes())
    if len(areas)!=47 or len(codes)!=1788: raise ValueError('registry')
    labels={'':'全国の議案・議決結果・請願を検索'}
    for key,name in areas.items():
        if not re.fullmatch('[0-9]{2}', key): raise ValueError(key)
        labels[key+'/']=name+'の議会を探す'
    for key in codes:
        if not re.fullmatch('[0-9]{5}', key): raise ValueError(key)
        ward=json.loads((src/key/'ward.json').read_bytes())
        if ward['code']!=key: raise ValueError(key)
        prefix='' if key.endswith('000') else areas[key[:2]]+' '
        labels[key+'/']=prefix+ward['name']+'議会の議案・議決結果・請願'
    for route,label in labels.items():
        file=root/route/'index.html'
        dest='https://hanedanews-netizen.github.io/mirai-gikai-otaku/'+route
        if file.is_symlink() or f'id="next" href="{dest}"' not in file.read_text():
            raise ValueError('unexpected target '+route)
        title=escape(label+' | 羽田ゆきまさ版みらい議会')
        desc=escape(label+'。収録範囲や公式資料へのリンクを確認できます。羽田ゆきまさ個人が作成した非公式サイトです。')
        url='https://hanedanews.com/gikai/'+route
        file.write_text(f'''<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<meta property="og:url" content="{url}"><meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}"><meta property="og:type" content="website">
<meta property="og:image" content="https://hanedanews.com/gikai/share.png">
<meta name="twitter:card" content="summary_large_image">
<noscript><meta http-equiv="refresh" content="0;url={dest}"></noscript></head>
<body><a id="next" href="{dest}">{title}を開く</a><script src="/gikai/redirect-v1.js"></script></body></html>
''')
    print(len(labels),'council routes')
if __name__=='__main__':
    generate(Path(sys.argv[1]), Path('gikai'))
