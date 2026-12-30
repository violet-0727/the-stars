import json
import os
import re
import sys
import time
import traceback

import UnityPy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IR = os.environ.get(
    "STELLASORA_INSTALL_RESOURCE",
    r"E:\YostarGames\StellaSora_CN\xtlr_Data\StreamingAssets\InstallResource",
)
OUT = os.path.join(ROOT, "scripts", "heads_scan.json")
HEAD_RE = re.compile(r"^head_", re.I)


def scan(name):
    path = os.path.join(IR, name)
    started = time.time()
    env = UnityPy.load(path)
    heads = []
    type_counts = {}
    for obj in env.objects:
        t = obj.type.name
        type_counts[t] = type_counts.get(t, 0) + 1
        if t not in ("Sprite", "Texture2D"):
            continue
        try:
            data = obj.read()
        except Exception as exc:
            print("READERR", name, t, str(exc)[:120], flush=True)
            continue
        n = str(getattr(data, "m_Name", ""))
        if not HEAD_RE.search(n):
            continue
        w = getattr(data, "m_Width", None)
        h = getattr(data, "m_Height", None)
        heads.append({"name": n, "type": t, "width": w, "height": h})
    print(name, "objects", type_counts, "heads", len(heads), "secs", round(time.time() - started, 1), flush=True)
    return heads


if __name__ == "__main__":
    names = sys.argv[1:] or [f"icon-{c}.unity3d" for c in "0123456789abcdef"]
    result = {}
    for name in names:
        try:
            result[name] = scan(name)
        except Exception as exc:
            print("BUNDLEERR", name, type(exc).__name__, str(exc)[:200], flush=True)
            traceback.print_exc()
    stem = names[0].replace(".unity3d", "") if len(names) == 1 else "all"
    out = os.path.join(os.path.dirname(OUT), f"head_scan_{stem}.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    print("WROTE", out, flush=True)
    sys.stdout.flush()
    # UnityPy can crash in its native cleanup on some bundles after all data was read.
    os._exit(0)
