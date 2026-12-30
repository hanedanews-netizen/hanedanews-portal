#!/usr/bin/env python3
"""Build one public Pages artifact from the portal and the published minutes source.
Only tracked normal files are copied. Source programs are never executed.
"""
import hdi_formats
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

REVIEWED_LEDGER='a8fc009aee05d8b397232419720bd3c7bc30bd168d8fba8028f9cd4e7811c1c0'
PRESERVED_SET='915d3742256235abeccb93180d057f8d64261f6f2c883f0861ec5aa1bae43d75'

def verify_runtime(directory, names, portal_files):
    """Validate bytes already checked against their Git blobs. Do not run source JS."""
    def read(name):
        if name not in names:
            raise ValueError('Untracked runtime dependency')
        return (directory/name).read_bytes()

    listed=set()
    ledger=read('assets/meeting-library.sha256')
    for entry in ledger.decode('utf-8').splitlines():
        expected, name=entry.split('  ',1)
        if (not re.fullmatch('[a-f0-9]{64}',expected) or name in listed or
                hashlib.sha256(read(name)).hexdigest()!=expected):
            raise ValueError('Duplicate, missing or inconsistent public file')
        listed.add(name)
    if not listed:
        raise ValueError('Empty minutes ledger')

    if hashlib.sha256(ledger).hexdigest()!=REVIEWED_LEDGER:
        raise ValueError('Changed minutes ledger requires separate review')
    if not PUBLIC_WASM.issubset(names):
        raise ValueError('Missing public WebAssembly module')
    catalogs={n.split('/')[0] for n in names if n.endswith('/catalog.js')}
    for code in catalogs:
        if not all(code+'/'+item in names for item in ('index.html','catalog.js','sources.csv')):
            raise ValueError('Incomplete public catalog')
    preserved=[]
    binary_count=0
    for name in sorted(names):
        if name.endswith(('.bin','.bin.gz','.wasm')):
            kind=hdi_formats.validate_links(name,read(name),read)
            if kind=='meeting-text-pack' and name not in listed:
                raise ValueError('Unlisted text pack')
            binary_count+=1
        code,_,leaf=name.partition('/')
        if name in listed or not (name.endswith('.bin') or
                code in catalogs and leaf in {'index.html','catalog.js','sources.csv'}):
            continue
        # These are existing public bytes, not a new permit. A new file or
        # replacement needs its own ledger entry and publication review.
        raw=read(name)
        blob=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
        if portal_files.get('gijiroku/'+name)!=blob:
            raise ValueError('Unreviewed change to an existing minutes file')
        preserved.append(hashlib.sha256(raw).hexdigest()+'  '+name+'\n')
    if hashlib.sha256(''.join(preserved).encode()).hexdigest()!=PRESERVED_SET:
        raise ValueError('Pending ledger set changed; review the public inventory')
    return dict(binaries=binary_count,listed=len(listed),preserved=len(preserved))

def check_observation(repo, role, name, source, entries):
    # The digest describes public data only. It is not a release authorization.
    data=(repo/source).read_bytes()
    marker=(repo/name).read_bytes()
    for path,raw in [(source,data),(name,marker)]:
        blob=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
        if (repo/path).is_symlink() or entries.get(path)!=blob:
            raise ValueError('Unexpected data or observation input')
    expected=dict(approval=False,schema='hdi-pages-observation/1',scope=role,
                  sha256=hashlib.sha256(data).hexdigest())
    if marker!=(json.dumps(expected,separators=(',',':'))+'\n').encode():
        raise ValueError('Public observation does not match its source')
    return marker

def check_minutes_layout(minutes, entries):
    # Inspect tracked source as data. Never execute programs from the minutes checkout.
    required = {
        'archive120/index.html': ('type="module" src="search.js',),
        'archive120/search.js': ('minutes-layout.mjs', 'body:cleanPages(body)', 'appendLayout(body,d.body)'),
        'assets/minutes-layout.mjs': ('function cleanPages(', 'function appendLayout(', 'function blocks('),
        'assets/demo-reader.mjs': ('minutes-layout.mjs','appendLayout(span,'),
        'assets/meeting-library.js': ('appendLayout(box,x.s)', 'speeches(cleanPages(b))'),
        '13204/index.html': ('appendLayout(box,x.s)', 'speeches(cleanPages(b))'),
        '13208/index.html': ('assets/meeting-library.js',),
        '13220/index.html': ('assets/meeting-library.js',)
    }
    for name in entries:
        if re.fullmatch(r'[0-9]{5}/(?:minutes|bulletins)[.]html',name):
            required[name]=required['13204/index.html']
    for name, tokens in required.items():
        if name not in entries:
            raise ValueError('Missing shared minutes reader: '+name)
        content=(minutes/name).read_text(encoding='utf-8')
        if not all(token in content for token in tokens):
            raise ValueError('Review required: minutes layout integration changed in '+name)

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
    check_minutes_layout(minutes,mfiles)
    observed=check_observation(portal,'portal','hdi-release.json','content.js',pfiles)
    check_observation(minutes,'minutes','release.json','assets/meeting-library.sha256',mfiles)
    out.mkdir()
    (out/'hdi-release.json').write_bytes(observed)
    n_portal=n_minutes=byte_count=0
    for name,sha in pfiles.items():
        root=PurePosixPath(name).parts[0]
        if name=='hdi-release.json' or root.startswith('.') or root=='scripts' or (root=='gijiroku' and name!=REVIEW):
            continue
        copy_file(portal,name,sha,out/name);n_portal+=1
    for name,sha in mfiles.items():
        if not approved_minutes(name): continue
        dest=out/'gijiroku'/name
        if dest.exists(): raise ValueError('Public minutes path collides with portal gateway: '+name)
        byte_count+=copy_file(minutes,name,sha,dest);n_minutes+=1
    if not (out/'index.html').is_file() or not (out/'gijiroku/index.html').is_file(): raise ValueError('Incomplete output')
    directory=out/'gijiroku'
    # The existing branch sync uses --delete. Require a separate review for
    # changes in scope, so a partial checkout cannot prune public content.
    before={n[9:] for n in pfiles if n.startswith('gijiroku/') and
            n not in {REVIEW,'gijiroku/release.json'}}
    after={n for n in mfiles if approved_minutes(n)}
    if before!=after:
        raise ValueError('Minutes scope changed; review additions or removals')
    summary=verify_runtime(directory,after,pfiles)
    print('Verified runtime',json.dumps(summary,sort_keys=True))
    manifest={'portal_commit':git(portal,'rev-parse','HEAD').decode().strip(),
              'minutes_commit':git(minutes,'rev-parse','HEAD').decode().strip(),
              'portal_files':n_portal,'minutes_files':n_minutes,'minutes_bytes':byte_count}
    (out/'gijiroku/release.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (out/'.nojekyll').touch()
    print(json.dumps(manifest,ensure_ascii=False))
if __name__=='__main__': main()
