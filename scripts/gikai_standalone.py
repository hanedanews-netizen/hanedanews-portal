"""Build an isolated, reproducible Pages tree from a verified public checkout.
Use an empty target. Publish only the resulting files to mirai-gikai-otaku gh-pages.
"""
import re, sys, subprocess, hashlib, gzip, json
from pathlib import Path
from gikai_pack import NAMES

BANNER = r"""(async()=>{
  const base='https://hanedanews.com/gikai/';
  const path=location.pathname.replace(/^\/mirai-gikai-otaku\//,'');
  const url=new URL(base+path+location.search+location.hash);
  if(url.origin!=='https://hanedanews.com'||!url.pathname.startsWith('/gikai/'))return;
  let text='独立版の更新状況を確認できません。';
  try {
    const r=await fetch(base+'council-index.json',{cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
    if(!r.ok)throw Error();
    const data=await r.json();
    if(!data['titles.json']?.sha256||!data['updates.json']?.sha256)throw Error();
    if(data['titles.json'].sha256==='TITLES_HASH'&&data['updates.json'].sha256==='UPDATES_HASH'&&data.build==='BUILD_ID')return;
    text='公式ポータルに別の版があります。';
  } catch {}
  const n=document.createElement('aside'),a=document.createElement('a');
  n.style.cssText='position:fixed;bottom:0;left:0;width:100%;z-index:99999;background:#fff4c2;color:#162b46;text-align:center;padding:8px 0;font:15px sans-serif';
  n.setAttribute('role','status');
  a.href=url.href;a.textContent='公式ポータルで確認する';a.style.color='#003975';
  n.append(text,' ',a);document.body.append(n);
})();"""

def build(out, repo=None):
    repo=repo or Path(__file__).resolve().parents[1]
    def git(*args):
        return subprocess.check_output(['git',*args],cwd=repo)
    src=repo/'gikai'
    meta=json.loads((src/'council-index.json').read_bytes())
    script=BANNER.replace('BUILD_ID',meta['build'])
    for name,token in zip(NAMES,('TITLES_HASH','UPDATES_HASH')):
        raw=gzip.decompress((src/(name+'.gz')).read_bytes())
        if hashlib.sha256(raw).hexdigest()!=meta[name]['sha256']:raise ValueError(name)
        script=script.replace(token,meta[name]['sha256'])
    out.mkdir(exist_ok=False)
    for row in git('ls-tree','-rz','HEAD:gikai').split(b'\0'):
        if not row:continue
        attrs,name=row.split(b'\t',1)
        mode,kind,oid=attrs.split()
        p=Path(name.decode())
        if mode!=b'100644' or any(i.startswith('.') for i in p.parts) or p.is_absolute() or p.suffix not in ('.json','.html','.gz','.js','.ico','.svg','.png','.css','.xml','.woff2','.txt'):
            raise ValueError(p)
        data=(src/p).read_bytes()
        if hashlib.sha1(b'blob %d\0'%len(data)+data).hexdigest().encode()!=oid:raise ValueError(p)
        if p.suffix in ('.html','.js','.css'):
            data=re.sub(rb"""(["'`(])/gikai(?=[/"'`])""",rb"\1/mirai-gikai-otaku",data)
        if p.suffix=='.html':
            if data.count(b'</head>')!=1:raise ValueError(p)
            data=data.replace(b'</head>',b'<script defer src="/mirai-gikai-otaku/version-check.js"></script></head>')
        dst=out/p
        dst.parent.mkdir(parents=True,exist_ok=True)
        dst.write_bytes(data)
    (out/'.nojekyll').touch()
    (out/'version-check.js').write_text(script,encoding='utf8')
    print('snapshot',git('rev-parse','HEAD:gikai').decode().strip())

if __name__=='__main__':build(Path(sys.argv[1]))
