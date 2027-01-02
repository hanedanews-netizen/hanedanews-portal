"""Transport only a successful council export. No DB, development branch or force pushes."""
import gzip,hashlib,json,os,re,subprocess as sp,sys,tempfile,time
from pathlib import Path
import gikai_standalone as standalone

PORTAL='hanedanews-netizen/hanedanews-portal'
PROJECT='hanedanews-netizen/mirai-gikai-otaku'
URL='https://hanedanews-netizen.github.io/mirai-gikai-otaku/'
INITIAL='b4012d8187025b31a02ea04fe1f89738b32987c9'
BASE='e3d9e6c5bf4167eef958aee1bcbcc635a5fc5ba2'

def need(ok,msg):
    if not ok:raise RuntimeError(msg)
def run(*args,cwd=None,timeout=180):
    return sp.check_output(args,cwd=cwd,timeout=timeout).decode().strip()
def gh(path):
    return json.loads(run('gh','api','repos/'+path))
def digest(data):return hashlib.sha256(data).hexdigest()
def check_source(src):
    meta=json.loads((src/'council-index.json').read_bytes())
    key=meta['build']
    need(re.fullmatch('[a-zA-Z0-9_-]{21}',key),'build id')
    for name in standalone.NAMES:
        packed=(src/(name+'.gz')).read_bytes()
        raw=gzip.decompress(packed)
        need(meta[name]==dict(bytes=len(raw),packed=len(packed),sha256=digest(raw)),name)
        if name=='titles.json':titles=json.loads(raw)
    codes=set(titles['councils'])
    need(len(codes)==1788 and all(re.fullmatch('[0-9]{5}',c) for c in codes),'registry')
    for c in codes|{f'{i:02}' for i in range(1,48)}|{''}:
        html=(src/c/'index.html').read_bytes()
        need(('"buildId":"'+key+'"').encode() in html and b'council-index-v1.js' in html,'generation '+c)
        need((src/'_next/data'/key/((c or 'index')+'.json')).is_file(),'missing Next data')
    return len(titles['rows'])

def verify(root,rev):
    state=gh(PROJECT+'/pages/builds/latest')
    need(state['status']=='built' and state['commit']==rev,'Pages pending or wrong version')
    for name in ['index.html','13/index.html','13111/index.html','titles.json.gz','updates.json.gz','council-index.json','council-index-v1.js','publication.json','petitions.json','regions/13.json']:
        data=sp.check_output(['curl','--fail','-sS','--max-time','40',URL+name.removesuffix('index.html')+'?v='+rev],timeout=45)
        need(data==(root/name).read_bytes(),'live mismatch '+name)
    print('VERIFIED',rev,flush=True)

def sync(tmp,apply):
    def clone(repo,branch,name):
        out=tmp/name
        run('git','clone','-q','--depth=1','--single-branch','--branch',branch,'https://github.com/'+repo+'.git',out)
        return out
    wf=PORTAL+'/actions/workflows/gikai-daily.yml'
    need(gh(wf)['state']=='active','daily disabled')
    latest=gh(wf+'/runs?branch=main&per_page=1')['workflow_runs'][0]
    need(latest['conclusion']=='success','daily pending, stopped or failed')
    jobs=gh(PORTAL+'/actions/runs/'+str(latest['id'])+'/jobs')['jobs']
    need(any(j['name']=='national' and j['conclusion']=='success' for j in jobs),'STOP or skipped')
    main=gh(PORTAL+'/commits/main')['sha']
    trees=gh(PORTAL+'/git/trees/'+main)['tree']
    current=next(t['sha'] for t in trees if t['path']=='gikai')
    files=gh(PORTAL+'/git/trees/'+current)['tree']
    split=any(t['path']=='redirect-v1.js' for t in files)
    branch='gikai-state'
    repo=clone(PORTAL,branch,'input')
    def git(*args):return run('git',*args,cwd=repo)
    tree=git('rev-parse','HEAD:gikai')
    if not split:need(tree==current==INITIAL,'portal race')
    if tree!=INITIAL:
        need(split,'unreviewed portal generation')
        proof=json.loads((repo/'receipt.json').read_bytes())
        r=gh(PORTAL+'/actions/runs/'+str(int(proof['run'])))
        need(proof['tree']==tree and r['head_branch']=='main' and r['path']=='.github/workflows/gikai-daily.yml' and r['conclusion']=='success','unverified export')
    count=check_source(repo/'gikai')
    dest=clone(PROJECT,'gh-pages','pages')
    def target(*args):return run('git',*args,cwd=dest)
    old=target('rev-parse','HEAD')
    if old!=BASE:
        prev=json.loads((dest/'publication.json').read_bytes())
        need(target('log','-1','--format=%s')=='Publish verified council '+prev['source'],'unexpected target')
        if prev['source']==tree:
            verify(dest,old)
            print('UNCHANGED');return
        need(split and prev['source']!=tree,'unexpected previous release')
        if prev['source']!=INITIAL:
            run('git','fetch','--quiet','--deepen=50','origin',branch,cwd=repo)
            need(prev['source'] in git('log','-50','--format=%T','--','gikai').splitlines() or
                 prev['source'] in [git('rev-parse',c+':gikai') for c in git('rev-list','--max-count=50','HEAD').splitlines()],'stale source')
    out=tmp/'output'
    standalone.build(out,repo)
    (out/'version-check.js').write_text('// Independent release. Metadata: publication.json\n')
    (out/'publication.json').write_text(json.dumps(dict(source=tree,rows=count,registry=1788),sort_keys=True)+'\n')
    need(sum(p.stat().st_size for p in out.rglob('*') if p.is_file())<750000000,'size')
    for p in out.rglob('*'):
        if p.is_file():need(p.name not in {'CNAME','STOP','HOLD'} and not p.is_symlink(),'unexpected file')
    # Stage from an empty index in a disposable clone. Never delete or reset a live checkout.
    def stage(*args):return run('git','--git-dir='+str(dest/'.git'),'--work-tree='+str(out),*args,cwd=out)
    stage('read-tree','--empty')
    stage('add','-f','--','.')
    new=stage('write-tree')
    print('CANDIDATE',tree,new,count,flush=True)
    if not apply:return
    need(gh(wf)['state']=='active' and gh(wf+'/runs?branch=main&per_page=1')['workflow_runs'][0]['id']==latest['id'],'daily changed')
    need(git('ls-remote','origin','refs/heads/'+branch).split()[0]==git('rev-parse','HEAD'),'concurrent change')
    need(gh(PROJECT+'/pages/builds/latest')['commit']==old,'Pages race')
    rev=target('commit-tree',new,'-p',old,'-m','Publish verified council '+tree)
    target('push','origin',rev+':refs/heads/gh-pages')
    print('PUSHED',rev,'prior',old,flush=True)
    for _ in range(25):
        time.sleep(12)
        state=gh(PROJECT+'/pages/builds/latest')
        if state['commit']==rev and state['status']=='built':
            verify(out,rev);return
        if state['commit']==rev and state['status']=='errored':break
    raise RuntimeError('inspect Pages before further action')

if __name__=='__main__':
    need(sys.argv[1:] in (['--apply'],['--test']),'mode')
    with tempfile.TemporaryDirectory() as d:sync(Path(d),sys.argv[1]=='--apply')
