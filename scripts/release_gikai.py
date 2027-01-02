"""Validate and copy only a national static export. Never mirror-delete portal files."""
import concurrent.futures
from gikai_pack import pack, NAMES
import json, gzip, hashlib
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
# The pre-insights release must still be verifiable after a rollback.
if OUT != DEST or (DEST/"insights.json").is_file():
    paths.append("insights.json")

# The portal owns the branding. Keep the files here across upstream exports.
icons = ("council-sun.ico", "council-sun.svg", "council-sun-180.png")
icon_links = (
    '<link rel="icon" href="/gikai/council-sun.ico?v=823279" sizes="16x16 32x32 48x48"/>'
    '<link rel="icon" href="/gikai/council-sun.svg?v=823279" type="image/svg+xml" sizes="any"/>'
    '<link rel="apple-touch-icon" href="/gikai/council-sun-180.png?v=823279" sizes="180x180"/>'
).encode()


def apply_icons():
    for name in icons:
        if not (DEST/name).is_file() or (OUT != DEST and (OUT/name).exists()):
            raise ValueError("missing or conflicting portal icon: " + name)
    for path in OUT.rglob("*.html"):
        body = path.read_bytes()
        if body.count(b"</head>") != 1:
            raise ValueError("invalid page head: " + str(path))
        if icon_links not in body:
            path.write_bytes(body.replace(b"</head>", icon_links + b"</head>"))


def copy():
    if any(p.is_symlink() for p in OUT.rglob("*")):raise ValueError("unsafe export")
    if any(p.is_symlink() for p in DEST.rglob("*")):raise ValueError("unsafe target")
    for p in paths:
        if not (OUT/p).is_file():raise ValueError(p)
    compact = OUT/"titles.pack.json.gz"
    manifest = OUT/"search-manifest.json"
    entry = json.loads(manifest.read_bytes()).get("pack") if manifest.exists() else None
    if entry is not None or compact.exists():
        if not entry or entry.get("file") != compact.name or not compact.is_file():
            raise ValueError("unexpected compact transport")
        size = compact.stat().st_size
        if not 0 < size == entry["stored"] <= 48_000_000 or not 0 < entry["bytes"] <= 48_000_000:
            raise ValueError("invalid compact size")
        with gzip.open(compact, "rb") as f:
            data = f.read(entry["bytes"] + 1)
        if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
            raise ValueError("compact transport mismatch")
    for file in OUT.rglob("*"):
        if file == compact:
            continue
        if file.is_file() and (file.stat().st_size>48_000_000 or file.suffix not in {".js",".css",".html",".json",".xml",".woff2",".txt",".ico",".map"}):
            raise ValueError("Unexpected export file: "+str(file.relative_to(OUT)))
    apply_icons()
    pack(OUT)
    shutil.copytree(OUT,DEST,dirs_exist_ok=True)
    for name in NAMES:
        (DEST/name).unlink(missing_ok=True)
    subprocess.run(["git","add","--","gikai"],check=True,cwd=ROOT)
    tree=subprocess.check_output(["git","write-tree"],text=True,cwd=ROOT).strip()
    total=sum(int(line.split()[3]) for line in subprocess.check_output(["git","ls-tree","-rl",tree],text=True,cwd=ROOT).splitlines() if " blob " in line)
    print("Portal bytes",total)
    if total>750_000_000:raise ValueError("near Pages limit")

def check(path):
    url=site+path.removesuffix("index.html") + ("?v=823279" if path in icons else "")
    for pause in [0,5,15]:
        time.sleep(pause)
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"HanedaNews-PublicationCheck/1.0 (+https://hanedanews.com/)"}),timeout=20) as response:
                body=response.read()
                if path.endswith(".html"):
                    # Only the hosting provider's injected analytics tag may vary.
                    body=re.sub(rb"""<script (?:type="module" |defer )?src="https://static\.cloudflareinsights\.com/beacon\.min\.js/[^"]+" [^>]*data-cf-beacon=[^>]+></script>\s*(?=</body></html>)""", b"", body)
                if response.status==200 and body==((DEST if path in icons else OUT)/path).read_bytes():return True
        except OSError:pass
    return False

if sys.argv[2]=="icons":apply_icons()
elif sys.argv[2]=="copy":copy()
elif sys.argv[2]=="verify":
    if (OUT/"council-index.json").is_file():
        paths=[p+".gz" if p in NAMES else p for p in paths]
        paths.extend(["council-index.json","council-index-v1.js"])
    paths.extend(icons)
    paths.extend(f"regions/{i:02}.json" for i in range(1,48))
    if (OUT/"sitemap.xml").exists():
        paths.append("sitemap.xml")
    for i in range(30):
        if check("index.html"):break
        time.sleep(10)
    else:raise ValueError("Pages not updated")
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        bad=[p for p,ok in zip(paths,pool.map(check,paths)) if not ok]
    print("Verified",len(paths)-len(bad),"of",len(paths))
    if bad:raise ValueError(bad[:20])
else:raise ValueError("mode")
