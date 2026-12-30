"""Extract 2026-12-23 StellaSora CN update assets into Heart Link.

The newest head sprites live in Patch_Store/AssetBundles/icon-*.unity3d.
Dating scene backgrounds live in Persistent_Store or InstallResource
imageavg-*.unity3d bundles. Run one bundle per process (UnityPy's native
teardown can crash after all objects were read).

Usage: python extract_recent_assets.py <bundle-name.unity3d>
"""
import json
import os
import re
import sys
import time

from PIL import Image
import UnityPy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME_ROOT = r"E:\YostarGames\StellaSora_CN"
STORE_DIRS = {
    "patch": os.path.join(GAME_ROOT, "Patch_Store", "AssetBundles"),
    "persistent": os.path.join(GAME_ROOT, "Persistent_Store", "AssetBundles"),
    "install": os.path.join(GAME_ROOT, "xtlr_Data", "StreamingAssets", "InstallResource"),
}
GAME_OUT = os.path.join(ROOT, "public")
META_OUT = os.path.join(ROOT, "scripts", "extract_meta")
SUFFIX_RE = re.compile(r"^head_(.+)_([A-Z]+)$")
HEADS_INDEX = os.path.join(ROOT, "scripts", "heads_index_20261223.json")
OLD_HEADS_INDEX = os.path.join(ROOT, "scripts", "heads_index.json")
BACKGROUND_INDEX = os.path.join(ROOT, "scripts", "background_index.json")


def load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def find_bundle(bundle):
    for store, directory in STORE_DIRS.items():
        path = os.path.join(directory, bundle)
        if os.path.isfile(path):
            return store, path
    raise FileNotFoundError(bundle)


def new_head_targets():
    """New head ids in the 2026-12-23 icon bundles, plus their Q chibi."""
    latest = load_json(HEADS_INDEX)
    old = load_json(OLD_HEADS_INDEX)
    old_ids = set()
    for sprite in old["sprites"]:
        m = SUFFIX_RE.match(sprite)
        if m:
            old_ids.add(m.group(1))
    variants = {}
    for sprite in latest["sprites"]:
        m = SUFFIX_RE.match(sprite)
        if m:
            variants.setdefault(m.group(1), {})[m.group(2)] = sprite
    targets = {}
    for head_id, options in variants.items():
        if head_id in old_ids:
            continue
        if "S" in options:
            suffix, name = "S", options["S"]
        elif head_id == "9102" and "L" in options:
            suffix, name = "L", options["L"]
        else:
            continue
        targets[name] = {"kind": "avatars", "id": head_id, "suffix": suffix}
        if "Q" in options:
            targets[options["Q"]] = {"kind": "chibis", "id": head_id, "suffix": "Q"}
    return targets


def save_head(img, target, bundle, store):
    kind = target["kind"]
    head_id = target["id"]
    if kind == "avatars":
        out_dir = os.path.join(GAME_OUT, "game", "avatars")
        url = f"/game/avatars/head_{head_id}.png"
        width, height = img.width, img.height
    else:
        img = img.convert("RGBA")
        bbox = img.getbbox()
        if bbox:
            img = img.crop(bbox)
        side = max(img.size)
        canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
        if side > 512:
            canvas = canvas.resize((512, 512), Image.LANCZOS)
        img = canvas
        out_dir = os.path.join(GAME_OUT, "game", "chibis")
        url = f"/game/chibis/chibi_{head_id}.png"
        width, height = 512, 512
    os.makedirs(out_dir, exist_ok=True)
    img.save(os.path.join(out_dir, f"{'head' if kind == 'avatars' else 'chibi'}_{head_id}.png"), optimize=True)
    return {
        "kind": kind,
        "id": head_id,
        "file": url,
        "variant": target["suffix"],
        "width": width,
        "height": height,
        "sourceBundle": bundle,
        "sourceStore": store,
    }


def save_background(img, entry, bundle, store):
    dest = os.path.join(GAME_OUT, entry["file"].lstrip("/"))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if entry["file"].lower().endswith((".jpg", ".jpeg")):
        rgb = Image.new("RGB", img.size, (0, 0, 0))
        rgba = img.convert("RGBA")
        rgb.paste(rgba, mask=rgba.getchannel("A"))
        rgb.save(dest, quality=92, subsampling=0, optimize=True, progressive=True)
    else:
        img.save(dest, optimize=True)
    return img.width, img.height


def main():
    bundle = sys.argv[1]
    store, path = find_bundle(bundle)
    started = time.time()
    latest = load_json(HEADS_INDEX)
    bundle_head_names = {
        sprite for sprite in latest["sprites"]
        if bundle in latest["sources"].get(sprite, [])
    }
    heads = {
        name: target
        for name, target in new_head_targets().items()
        if name in bundle_head_names
    }
    bg_index = load_json(BACKGROUND_INDEX)
    landmarks = {e["name"]: e for e in bg_index["landmarks"] if e["bundle"] == bundle and e["store"] == store}
    scenes = {e["id"]: e for e in bg_index["scenes"] if e["bundle"] == bundle and e["store"] == store}
    if not heads and not landmarks and not scenes:
        print(bundle, "no targets", flush=True)
        return

    env = UnityPy.load(path)
    head_items = []
    extracted_landmarks = []
    extracted_scenes = []
    for obj in env.objects:
        if obj.type.name != "Texture2D":
            continue
        data = obj.read()
        name = str(getattr(data, "m_Name", ""))
        if name in heads:
            img = data.image
            target = heads[name]
            head_items.append(save_head(img, target, bundle, store))
        elif name in landmarks or name in scenes:
            img = data.image
            if name in landmarks:
                w, h = save_background(img, landmarks[name], bundle, store)
                extracted_landmarks.append({"name": name, "file": landmarks[name]["file"], "width": w, "height": h})
            else:
                w, h = save_background(img, scenes[name], bundle, store)
                extracted_scenes.append({"id": name, "file": scenes[name]["file"], "width": w, "height": h})
    if head_items:
        os.makedirs(META_OUT, exist_ok=True)
        meta = {"bundle": bundle, "sourceStore": store, "items": head_items, "errors": []}
        with open(os.path.join(META_OUT, f"recent_heads_{os.path.splitext(bundle)[0]}.json"), "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=1)
    print(
        bundle,
        "store", store,
        "heads", len(head_items),
        "landmarks", len(extracted_landmarks),
        "scenes", len(extracted_scenes),
        "secs", round(time.time() - started, 1),
        flush=True,
    )
    for item in head_items:
        print("  head", item["kind"], item["id"], item["variant"], item["width"], item["height"], flush=True)
    for item in extracted_landmarks:
        print("  landmark", item["name"], item["width"], item["height"], flush=True)
    for item in extracted_scenes:
        print("  scene", item["id"], item["width"], item["height"], flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        import traceback
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(1)
    sys.stdout.flush()
    os._exit(0)
