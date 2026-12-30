"""Extract selected game assets into Heart Link's public/game directory.

Runs one bundle per process because UnityPy's native teardown can crash on
some bundles after every object has already been read successfully.

Usage: python extract_game_assets.py <mode> <bundle.unity3d>
       mode = heads | emojis
"""
import json
import os
import re
import sys

from PIL import Image
import UnityPy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IR = os.environ.get(
    "STELLASORA_INSTALL_RESOURCE",
    r"E:\YostarGames\StellaSora_CN\xtlr_Data\StreamingAssets\InstallResource",
)
GAME_OUT = os.path.join(ROOT, "public", "game")
META_OUT = os.path.join(ROOT, "scripts", "extract_meta")
os.makedirs(META_OUT, exist_ok=True)

SUFFIX_RE = re.compile(r"^head_(.+)_([A-Z]+)$")
Q_SUFFIXES = {"S", "L"}


def build_head_targets():
    idx = json.load(open(os.path.join(ROOT, "scripts", "heads_index.json"), encoding="utf-8"))
    variants = {}
    for sprite in idx["sprites"]:
        m = SUFFIX_RE.match(sprite)
        if m:
            variants.setdefault(m.group(1), {})[m.group(2)] = sprite
    targets = {}
    for head_id, options in variants.items():
        if "S" in options:
            suffix, name = "S", options["S"]
        elif head_id == "9102" and "L" in options:
            suffix, name = "L", options["L"]
        else:
            continue
        targets[name] = {"kind": "avatars", "id": head_id, "suffix": suffix, "variant": "standard"}
        if "Q" in options:
            targets[options["Q"]] = {"kind": "chibis", "id": head_id, "suffix": "Q", "variant": "chibi"}
    return targets


def save_avatar(img, head_id):
    out_dir = os.path.join(GAME_OUT, "avatars")
    os.makedirs(out_dir, exist_ok=True)
    # The supplied _S / _L textures are already the game's round chat head.
    path = os.path.join(out_dir, f"head_{head_id}.png")
    img.save(path, optimize=True)
    return f"/game/avatars/head_{head_id}.png"


def save_chibi(img, head_id):
    out_dir = os.path.join(GAME_OUT, "chibis")
    os.makedirs(out_dir, exist_ok=True)
    img = img.convert("RGBA")
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    side = max(img.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
    if side > 512:
        canvas = canvas.resize((512, 512), Image.LANCZOS)
    path = os.path.join(out_dir, f"chibi_{head_id}.png")
    canvas.save(path, optimize=True)
    return f"/game/chibis/chibi_{head_id}.png"


def run_heads(bundle):
    targets = build_head_targets()
    env = UnityPy.load(os.path.join(IR, bundle))
    items = []
    errors = []
    for obj in env.objects:
        if obj.type.name != "Texture2D":
            continue
        data = obj.read()
        name = str(getattr(data, "m_Name", ""))
        target = targets.get(name)
        if not target:
            continue
        try:
            img = data.image
        except Exception as exc:
            errors.append({"name": name, "error": str(exc)[:200]})
            continue
        if target["kind"] == "avatars":
            url = save_avatar(img, target["id"])
            items.append({
                "kind": "avatars", "id": target["id"], "file": url, "variant": target["suffix"],
                "width": img.width, "height": img.height, "sourceBundle": bundle,
            })
        else:
            url = save_chibi(img, target["id"])
            items.append({
                "kind": "chibis", "id": target["id"], "file": url, "variant": "Q",
                "width": 512, "height": 512, "sourceBundle": bundle,
            })
    meta = {"bundle": bundle, "items": items, "errors": errors}
    with open(os.path.join(META_OUT, f"heads_{os.path.splitext(bundle)[0]}.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(bundle, "items", len(items), "errors", len(errors), flush=True)


def run_emojis(bundle):
    env = UnityPy.load(os.path.join(IR, bundle))
    out_dir = os.path.join(GAME_OUT, "emojis")
    os.makedirs(out_dir, exist_ok=True)
    items = []
    errors = []
    seen = set()
    for obj in env.objects:
        if obj.type.name != "Texture2D":
            continue
        data = obj.read()
        name = str(getattr(data, "m_Name", ""))
        if not name.startswith("avg_emoji_") or name in seen:
            continue
        seen.add(name)
        try:
            img = data.image.convert("RGBA")
        except Exception as exc:
            errors.append({"name": name, "error": str(exc)[:200]})
            continue
        path = os.path.join(out_dir, name + ".png")
        img.save(path, optimize=True)
        items.append({
            "kind": "emojis", "id": name, "emojiId": name.removeprefix("avg_emoji_"),
            "file": f"/game/emojis/{name}.png", "width": img.width, "height": img.height,
            "sourceBundle": bundle,
        })
    meta = {"bundle": bundle, "items": items, "errors": errors}
    with open(os.path.join(META_OUT, f"emojis_{os.path.splitext(bundle)[0]}.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(bundle, "items", len(items), "errors", len(errors), flush=True)


if __name__ == "__main__":
    mode, bundle = sys.argv[1], sys.argv[2]
    if mode == "heads":
        run_heads(bundle)
    elif mode == "emojis":
        run_emojis(bundle)
    else:
        raise SystemExit("unknown mode")
    sys.stdout.flush()
    os._exit(0)
