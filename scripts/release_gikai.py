"""Validate and copy only a national static export. Never mirror-delete portal files."""
import concurrent.futures
import json
import re
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/"gikai"
OUT=Path(sys.argv[1]).resolve()
site="https://hanedanews.com/gikai/"
paths=["index.html"]+[p.name+"/index.html" for p in OUT.iterdir() if p.is_dir() and re.fullmatch(r"(?:\d{2}|\d{5})",p.name)]
if len(paths)!=1836:raise ValueError("incomplete export")
paths+=["titles.json","updates.json"]

def copy():
    if any(p.is_symlink() for p in OUT.rglob("*")):raise ValueError("unsafe export")
    if any(p.is_symlink() for p in DEST.rglob("*")):raise ValueError("unsafe target")
    for p in paths:
        if not (OUT/p).is_file():raise ValueError(p)
    for file in OUT.rglob("*"):
        if file.is_file() and (file.stat().st_size>48_000_000 or file.suffix not in {".js",".css",".html",".json",".xml",".woff2",".txt",".ico",".map"}):
            raise ValueError("Unexpected export file: "+str(file.relative_to(OUT)))
    shutil.copytree(OUT,DEST,dirs_exist_ok=True)
    subprocess.run(["git","add","--","gikai"],check=True,cwd=ROOT)
    tree=subprocess.check_output(["git","write-tree"],text=True,cwd=ROOT).strip()
    total=sum(int(line.split()[3]) for line in subprocess.check_output(["git","ls-tree","-rl",tree],text=True,cwd=ROOT).splitlines() if " blob " in line)
    print("Portal bytes",total)
    if total>750_000_000:raise ValueError("near Pages limit")

def check(path):
    url=site+path.removesuffix("index.html")
    for pause in [0,5,15]:
        time.sleep(pause)
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"HanedaNews-PublicationCheck/1.0 (+https://hanedanews.com/)"}),timeout=20) as response:
                body=response.read()
                if path.endswith(".html"):
                    # Only the hosting provider's injected analytics tag may vary.
                    body=re.sub(rb"""<script (?:type="module" |defer )?src="https://static\.cloudflareinsights\.com/beacon\.min\.js/[^"]+" [^>]*data-cf-beacon=[^>]+></script>\s*(?=</body></html>)""", b"", body)
                if response.status==200 and body==(OUT/path).read_bytes():return True
        except OSError:pass
    return False

if sys.argv[2]=="copy":copy()
elif sys.argv[2]=="verify":
    for i in range(30):
        if check("index.html"):break
        time.sleep(10)
    else:raise ValueError("Pages not updated")
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        bad=[p for p,ok in zip(paths,pool.map(check,paths)) if not ok]
    print("Verified",len(paths)-len(bad),"of",len(paths))
    if bad:raise ValueError(bad[:20])
else:raise ValueError("mode")
