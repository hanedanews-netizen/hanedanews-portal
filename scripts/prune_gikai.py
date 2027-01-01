"""Remove obsolete Next.js data and build manifests. Dry run unless --apply."""
import argparse
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = "gikai/index.html"
NEXT = "gikai/_next"
ID = r"[A-Za-z0-9_-]{21}"
BUILD = re.compile(r'"buildId":"(' + ID + r')"')
GENERATED = re.compile(
    NEXT + r"/(?:data/(" + ID + r")/(?:index|[0-9]{2}|[0-9]{5})\.json"
    + r"|static/(" + ID + r")/_(?:build|ssg)Manifest\.js)"
)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True)


def build_id(html):
    ids = BUILD.findall(html)
    if len(ids) != 1:
        raise ValueError("Missing or ambiguous Next.js build ID")
    return ids[0]


def inventory():
    sizes = {}
    groups = defaultdict(list)
    for line in git("ls-tree", "-rl", "HEAD", "--", "gikai").splitlines():
        meta, path = line.split("\t", 1)
        mode, kind, _, size = meta.split()
        if mode != "100644" or kind != "blob":
            continue
        sizes[path] = int(size)
        match = GENERATED.fullmatch(path)
        if match:
            groups[match[1] or match[2]].append(path)
    return sizes, groups


def plan(before_release=False):
    if git("status", "--porcelain", "--", "gikai").strip():
        raise ValueError("Commit or isolate pending gikai changes first")
    sizes, groups = inventory()
    current = build_id((ROOT / INDEX).read_text())
    for name in sizes:
        if not name.endswith(".html"):
            continue
        html = (ROOT / name).read_text()
        # Static petition archives are independent of the Next.js generation.
        if re.fullmatch(r"gikai/petitions/[0-9]{5}/(?:index|[0-9]{4})[.]html", name):
            if name[:-5]+".json" not in sizes or "__NEXT_DATA__" in html:
                raise ValueError(f"Invalid static archive: {name}")
            continue
        if build_id(html) != current:
            raise ValueError(f"Mixed builds in {name}")
        if name in ("gikai/404.html", "gikai/404/index.html"):
            continue
        slug = Path(name).parent.name if name != INDEX else "index"
        if f"{NEXT}/data/{current}/{slug}.json" not in sizes:
            raise ValueError(f"Missing data for {name}")
    # Discover generations from committed HTML, never timestamps, names or order on disk.
    history = {}
    for rev in git("log", "--first-parent", "--format=%H", "--", INDEX).splitlines():
        html = git("show", rev + ":" + INDEX)
        if not BUILD.search(html):
            break
        key = build_id(html)
        history.setdefault(key, rev)
        if set(groups) <= history.keys() and len(history) >= 2:
            break
    # The incoming build becomes current in the same commit. Retain the live one for rollback.
    keep = list(history)[:1 if before_release else 2]
    if not keep or keep[0] != current:
        raise ValueError("Cannot establish current version")
    for key in keep:
        for path in (f"data/{key}/index.json", f"static/{key}/_buildManifest.js",
                     f"static/{key}/_ssgManifest.js"):
            if f"{NEXT}/{path}" not in sizes:
                raise ValueError(f"Incomplete retained build: {path}")
    print("Keeping:", *keep)
    stale = []
    for key, paths in sorted(groups.items()):
        if key in keep or key not in history:
            continue
        # Preserve a generation if its files have since been edited or supplemented.
        dirs = [f"{NEXT}/{k}/{key}" for k in ("data", "static")]
        if git("diff", "--name-only", history[key], "HEAD", "--", *dirs):
            print("Skipping modified generation:", key)
            continue
        stale.extend(paths)
        print(key, len(paths), "files", sum(sizes[p] for p in paths), "bytes")
    print(len(stale), "files,", sum(sizes[p] for p in stale), "bytes removable")
    return stale


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--apply", action="store_true")
    cli.add_argument("--before-release", action="store_true")
    args = cli.parse_args()
    files = plan(args.before_release)
    if args.apply and files:
        subprocess.run(["git", "--literal-pathspecs", "rm", "-q", "--pathspec-from-file=-",
                        "--pathspec-file-nul"], cwd=ROOT, check=True,
                       input=b"".join(p.encode() + b"\0" for p in files))
