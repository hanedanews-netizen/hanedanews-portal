#!/usr/bin/env python3
"""Build one public Pages artifact from the portal and the published minutes source.
Only tracked normal files are copied. Source programs are never executed.
"""
import argparse, hashlib, json, re, shutil, subprocess
from pathlib import Path, PurePosixPath

REVIEW = 'gijiroku/47328/review/index.html'
PUBLIC_WASM = {'assets/hdi-search-v1.wasm', 'assets/hdi-text-v1.wasm', 'assets/hdi-text-v2.wasm'}
SAFE_SOURCE_ROOTS = {'assets', 'update-demo'}
SAFE_SUFFIXES = {'.html','.css','.js','.mjs','.json','.gz','.txt','.pdf','.docx','.part','.svg','.png','.webp','.jpg','.jpeg','.woff','.woff2','.ico','.xml'}
FORBIDDEN_NAMES = {'private','internal','secrets','credentials','credential','passwords','tokens','raw-private','program-source','tests','tools','.git','.github'}
KNOWN = {'01432','01586','10523','12426','32202','40205','46468','47328','47350'}

def git(repo, *args):
    return subprocess.check_output(['git','-C',str(repo),*args])

def repo_files(repo):
    for file in git(repo, 'ls-tree','-r','-z','HEAD').split(b'\0'):
        if not file: continue
        metadata, filename = file.split(b'\t',1)
        mode, typ, sha = metadata.decode().split()
        name = filename.decode('utf-8')
        if mode not in ('100644','100755') or typ != 'blob':
            raise ValueError('Not a regular tracked file: '+name)
        p = PurePosixPath(name)
        if p.is_absolute() or any(s in ('..','.') for s in p.parts) or '\\' in name:
            raise ValueError('Unsafe path in repository')
        yield name, sha

def copy_file(repo, name, expected, destination):
    p = repo/name
    if p.is_symlink() or not p.is_file():
        raise ValueError('Missing or unsafe tracked file: '+name)
    b = p.read_bytes()
    actual = hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
    if actual != expected:
        raise ValueError('Uncommitted or corrupt input: '+name)
    if name in PUBLIC_WASM and not b.startswith(b'\x00asm\x01\x00\x00\x00'):
        raise ValueError('Invalid WebAssembly v1 header: '+name)
    destination.parent.mkdir(parents=True,exist_ok=True)
    destination.write_bytes(b)
    return len(b)

def approved_minutes(name):
    p=PurePosixPath(name)
    if name in {'index.html','favicon.ico','favicon.svg','apple-touch-icon.png',
                'town-councils.csv','tokyo-cities.csv','town-review-185.csv','town-review-235.csv',
                '公開会議録.csv','council-flow-2026.zip','assets/meeting-library.sha256'}: return True
    # Project Pages serves archive120/ independently. Mirror city pages and
    # their data using the exact layouts produced by the public builders.
    if re.fullmatch(r'[0-9]{5}/(?:sources[.]csv|(?:pages|[12][0-9]{3}|data/[12][0-9]{3}-[0-9a-f]{16})[.]bin)',name):
        return True
    if len(p.parts)<2: return False
    root=p.parts[0]
    if root not in SAFE_SOURCE_ROOTS and not re.fullmatch(r'\d{5}',root): return False
    if any(s.lower() in FORBIDDEN_NAMES or s.startswith('.') for s in p.parts):
        raise ValueError('Non-public source path in public runtime: '+name)
    if name in PUBLIC_WASM: return True
    if p.name!='LICENSE' and p.suffix.lower() not in SAFE_SUFFIXES:
        raise ValueError('Unexpected file format in public runtime: '+name)
    return True

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--portal', type=Path, required=True)
    ap.add_argument('--minutes', type=Path, required=True)
    ap.add_argument('--output',type=Path,required=True)
    args=ap.parse_args()
    portal,minutes,out=map(Path.resolve,(args.portal,args.minutes,args.output))
    if out.exists() or any(out==r or r in out.parents for r in (portal,minutes)):
        raise ValueError('Output must be a new directory outside both source trees')
    # Preserve portal content and separately approved review gateway; never
    # preserve old public minutes copies, CI scripts or hidden configuration.
    pfiles=dict(repo_files(portal)); mfiles=dict(repo_files(minutes))
    if (portal/'CNAME').read_text().strip() != 'hanedanews.com':
        raise ValueError('Unexpected portal hostname')
    required={'index.html','assets/archive.mjs','assets/demo-nav.mjs','update-demo/index.html','update-demo/demo.js'}
    required |= {'assets/overview.js','assets/overview.css','assets/public-records.js',
                 'assets/meeting-library.js','assets/fzstd.js','assets/meeting-library.sha256'}
    required |= {f'{c}/{y}/index.html' for c in KNOWN for y in ('2023','2024','2025','2026')}
    required |= {f'{c}/index.html' for c in KNOWN}
    if required.difference(mfiles):
        raise ValueError('Incomplete minutes publication: '+str(sorted(required.difference(mfiles))))
    out.mkdir()
    n_portal=n_minutes=byte_count=0
    for name,sha in pfiles.items():
        root=PurePosixPath(name).parts[0]
        if root.startswith('.') or root=='scripts' or (root=='gijiroku' and name!=REVIEW):
            continue
        copy_file(portal,name,sha,out/name);n_portal+=1
    for name,sha in mfiles.items():
        if not approved_minutes(name): continue
        dest=out/'gijiroku'/name
        if dest.exists(): raise ValueError('Public minutes path collides with portal gateway: '+name)
        byte_count+=copy_file(minutes,name,sha,dest);n_minutes+=1
    if not (out/'index.html').is_file() or not (out/'gijiroku/index.html').is_file(): raise ValueError('Incomplete output')
    directory=out/'gijiroku'
    for entry in (directory/'assets/meeting-library.sha256').read_text().splitlines():
        digest, name=entry.split('  ',1)
        if name not in mfiles or not approved_minutes(name) or hashlib.sha256((directory/name).read_bytes()).hexdigest()!=digest:
            raise ValueError('Missing or inconsistent public file: '+name)
    manifest={'portal_commit':git(portal,'rev-parse','HEAD').decode().strip(),
              'minutes_commit':git(minutes,'rev-parse','HEAD').decode().strip(),
              'portal_files':n_portal,'minutes_files':n_minutes,'minutes_bytes':byte_count}
    (out/'gijiroku/release.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (out/'.nojekyll').touch()
    print(json.dumps(manifest,ensure_ascii=False))
if __name__=='__main__': main()
