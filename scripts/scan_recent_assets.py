"""Scan one Unity bundle for named assets in a recent game resource folder.

Usage:
  python scan_recent_assets.py <bundle.unity3d> <out.json> [name-filter-regex]

Reads Texture2D / Sprite names (and RGBA dimensions for Texture2D) from a
single bundle so background / icon candidates can be located. Runs one bundle
per process because UnityPy's native teardown can crash on some bundles.
"""
import json
import os
import re
import sys
import time
import traceback

import UnityPy


def main():
    if len(sys.argv) < 3:
        raise SystemExit("usage: scan_recent_assets.py <bundle> <out.json> [regex]")
    bundle = sys.argv[1]
    out_path = sys.argv[2]
    pattern = re.compile(sys.argv[3], re.I) if len(sys.argv) > 3 else None
    started = time.time()
    env = UnityPy.load(bundle)
    type_counts = {}
    assets = []
    errors = []
    for obj in env.objects:
        t = obj.type.name
        type_counts[t] = type_counts.get(t, 0) + 1
        if t not in ("Texture2D", "Sprite"):
            continue
        try:
            data = obj.read()
        except Exception as exc:
            errors.append({"type": t, "error": str(exc)[:160]})
            continue
        name = str(getattr(data, "m_Name", ""))
        if pattern and not pattern.search(name):
            continue
        item = {"name": name, "type": t}
        for key in ("m_Width", "m_Height"):
            if hasattr(data, key):
                item[key] = int(getattr(data, key) or 0)
        # Sprite size through m_Rect if the texture size is not on the sprite.
        rect = getattr(data, "m_Rect", None)
        if rect is not None:
            try:
                item["rectWidth"] = int(rect.width)
                item["rectHeight"] = int(rect.height)
            except Exception:
                pass
        assets.append(item)
    result = {
        "bundle": bundle,
        "typeCounts": type_counts,
        "sprites": [a for a in assets if a["type"] == "Sprite"],
        "textures": [a for a in assets if a["type"] == "Texture2D"],
        "errors": errors[:30],
        "seconds": round(time.time() - started, 1),
    }
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=1)
    print(
        os.path.basename(bundle),
        "types", type_counts,
        "sprites", len(result["sprites"]),
        "textures", len(result["textures"]),
        "errors", len(errors),
        "secs", result["seconds"],
        flush=True,
    )


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(1)
    sys.stdout.flush()
    os._exit(0)
