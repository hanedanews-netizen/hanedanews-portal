"""Check search retention against the previously published export."""
from collections import Counter
from pathlib import Path
import json
import sys


def sizes(folder):
    index = json.loads((folder/"titles.json").read_bytes())
    return set(index["councils"]), Counter(row[1] for row in index["rows"])


def check(old, new):
    registry, before = sizes(old)
    current, after = sizes(new)
    if registry != current or len(registry) != 1788:
        raise ValueError("registry changed")
    bad = sorted(c for c,n in before.items() if 100*after[c] < 95*n)
    if bad or 100*sum(after.values()) < 99*sum(before.values()):
        raise ValueError(f"search coverage decreased unexpectedly: {bad[:30]}")
    print("Indexed rows before/after",sum(before.values()),sum(after.values()))


if __name__ == "__main__":
    check(Path(sys.argv[1]),Path(sys.argv[2]))
