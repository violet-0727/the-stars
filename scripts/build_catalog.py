"""Build the game asset catalog and recover character names.

- Matches Heart Link's existing 48 round avatars against extracted game heads.
- Adds Chinese names from the CN character table (by base character id).
- Emits public/game/catalog.json.
"""
import glob
import json
import os
import re
from collections import defaultdict

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME_OUT = os.path.join(ROOT, "public", "game")
META = os.path.join(ROOT, "scripts", "extract_meta")
DATA = os.path.join(ROOT, "scripts", "data")


def load_json(path):
    with open(path, "r", encoding="utf-8-sig") as f:
        return json.load(f)


def compare(a, b, size=104):
    """Compare only the inside of the round avatar, ignoring its outside colour."""
    a = crop_to_round(a).resize((size, size), Image.LANCZOS)
    b = crop_to_round(b).resize((size, size), Image.LANCZOS)
    aa = np.asarray(a, dtype=np.float32)
    bb = np.asarray(b, dtype=np.float32)
    yy, xx = np.mgrid[0:size, 0:size]
    radius = 0.43 * size
    mask = (xx + 0.5 - size / 2) ** 2 + (yy + 0.5 - size / 2) ** 2 <= radius ** 2
    ar = aa[..., :3][mask]
    br = bb[..., :3][mask]
    return float(np.mean(np.abs(ar - br)))


def crop_to_round(img):
    """Trim transparent padding around a round avatar, then pad back to a square."""
    img = img.convert("RGBA")
    alpha = img.getchannel("A").point(lambda a: 255 if a > 8 else 0)
    bbox = alpha.getbbox()
    if bbox:
        img = img.crop(bbox)
    side = max(img.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((side - img.width) // 2, (side - img.height) // 2))
    return canvas


def main():
    # Normalize freshly extracted avatars to the app's full-bleed round format.
    avatar_dir = os.path.join(GAME_OUT, "avatars")
    for filename in os.listdir(avatar_dir):
        if not filename.endswith(".png"):
            continue
        path = os.path.join(avatar_dir, filename)
        with Image.open(path) as im:
            normalized = crop_to_round(im).resize((256, 256), Image.LANCZOS)
        normalized.save(path, optimize=True)

    items = []
    for path in sorted(glob.glob(os.path.join(META, "*.json"))):
        meta = load_json(path)
        items.extend(meta["items"])
    avatars = {i["id"]: i for i in items if i["kind"] == "avatars"}
    chibis = {i["id"]: i for i in items if i["kind"] == "chibis"}
    emojis = sorted([i for i in items if i["kind"] == "emojis"], key=lambda i: i["id"])

    # 1) Match old named avatars to extracted IDs (used only for unmatched system/NPC heads).
    candidates = {hid: Image.open(os.path.join(ROOT, "public", "game", "avatars", f"head_{hid}.png")) for hid in avatars}
    name_by_id = {}
    match_report = []
    for old in sorted(glob.glob(os.path.join(ROOT, "public", "avatars", "*.png"))):
        old_name = os.path.splitext(os.path.basename(old))[0]
        img = Image.open(old)
        scores = sorted((compare(img, cand), hid) for hid, cand in candidates.items())
        best_score, best_id = scores[0]
        second_score, second_id = scores[1]
        match_report.append({
            "name": old_name, "id": best_id, "score": round(best_score, 3),
            "secondId": second_id, "secondScore": round(second_score, 3),
            "margin": round(second_score - best_score, 3),
        })
        if best_score <= 30 and second_score - best_score >= 5:
            name_by_id.setdefault(best_id, old_name)
        print(f"{old_name:>6} -> {best_id:<8} mae={best_score:6.3f} second={second_id}:{second_score:6.3f}")

    # 2) Chinese names from the public CN data table.
    lang = load_json(os.path.join(DATA, "language_zh_CN_Character.json"))
    base_names = {}
    for key, name in lang.items():
        m = re.match(r"Character\.(\d+)\.1$", key)
        if m:
            base_names[m.group(1)] = name
    for hid in avatars:
        m = re.match(r"^(\d{3})\d{2}", hid)
        if m and m.group(1) in base_names:
            name_by_id[hid] = base_names[m.group(1)]

    # 3) Assemble catalog.
    special_names = {
        "group": "群聊",
        "anonymity": "匿名旅人",
        "9100": "旅人 A",
        "9101": "旅人 B",
        "9102": "旅人 C",
    }
    avatar_out = []
    for hid in sorted(avatars, key=lambda x: (not x.isdigit(), x)):
        a = avatars[hid]
        name = special_names.get(hid) or name_by_id.get(hid)
        if not name and hid.startswith("npc"):
            name = f"NPC {hid[3:]}"
        avatar_out.append({
            "id": hid,
            "name": name or f"旅人 {hid}",
            "named": bool(name),
            "file": a["file"],
            "variant": a["variant"],
            "width": a["width"],
            "height": a["height"],
            "chibi": chibis[hid]["file"] if hid in chibis else None,
        })
    chibi_out = [{"id": k, "name": name_by_id.get(k, f"旅人 {k}"), "file": v["file"]} for k, v in sorted(chibis.items())]

    landmarks_lang = load_json(os.path.join(DATA, "language_zh_CN_DatingLandmark.json"))
    landmarks_bin = load_json(os.path.join(DATA, "bin_DatingLandmark.json"))
    background_index = load_json(os.path.join(ROOT, "scripts", "background_index.json"))
    scene_by_landmark = {e["landmarkId"]: e for e in background_index["scenes"]}
    art_by_name = {e["name"]: e for e in background_index["landmarks"]}
    landmark_name_by_art = {}
    landmarks = []
    for lid, entry in sorted(landmarks_bin.items(), key=lambda kv: int(kv[0])):
        name = landmarks_lang.get(entry.get("Name", ""), "")
        desc = landmarks_lang.get(entry.get("Desc", ""), "")
        if name:
            art_name = entry.get("Icon", "").rsplit("/", 1)[-1]
            landmark_name_by_art[art_name] = name
            landmarks.append({
                "id": entry["Id"],
                "name": name,
                "desc": desc,
                "bg": entry.get("Bg", ""),
                "icon": entry.get("Icon", ""),
                "image": art_by_name.get(art_name, {}).get("file", ""),
                "sceneImage": scene_by_landmark.get(entry["Id"], {}).get("file", ""),
            })

    # Background library: 9 wide dating scenes plus all 20 landmark key art tiles.
    backgrounds = []
    for entry in background_index["scenes"]:
        backgrounds.append({
            "id": f"scene:{entry['bg']}",
            "name": entry["name"],
            "type": "scene",
            "file": entry["file"],
            "width": entry["width"],
            "height": entry["height"],
            "bg": entry["bg"],
            "landmarkId": entry["landmarkId"],
        })
    for entry in background_index["landmarks"]:
        number = entry["name"].rsplit("_", 1)[-1]
        backgrounds.append({
            "id": entry["name"],
            "name": landmark_name_by_art.get(entry["name"], f"地标图 {number}"),
            "type": "landmark",
            "file": entry["file"],
            "width": entry["width"],
            "height": entry["height"],
        })

    emoji_labels = {
        "angry_1": "生气", "angry_2": "恼火", "angry_3": "怒", "angry_4": "暴躁",
        "bored_1": "无聊", "bored_2": "叹气", "bored_3": "发呆",
        "cheer_1": "加油", "cheer_2": "欢呼", "cheer_3": "应援",
        "cry_1": "哭", "cry_2": "泪目", "cry_3": "大哭",
        "exclamation": "感叹", "flurry_1": "慌张", "flurry_2": "惊慌", "flurry_3": "手忙脚乱",
        "flower1": "花", "flower2": "花束", "flower3": "小花",
        "happy_1": "开心", "happy_2": "高兴", "happy_3": "大笑",
        "idea_1": "灵感", "idea_2": "想到", "idea_3": "主意",
        "music": "音乐", "nervous_1": "紧张", "nervous_2": "不安", "nervous_3": "忐忑",
        "question": "疑问", "resentful": "幽怨", "sad_1": "难过", "sad_2": "失落", "sad_3": "悲伤",
        "shock": "震惊", "shy_1": "害羞", "shy_2": "脸红", "shy_3": "羞涩",
        "sigh_1": "叹气", "sigh_2": "无奈", "sleepy": "困", "speechless_1": "无语", "speechless_2": "沉默",
        "speechless_3": "汗", "speechless_bubble": "省略号", "star_1": "星星", "star_2": "闪耀",
        "symbol_1": "符号", "symbol_2": "符号", "think_1": "思考", "think_2": "琢磨", "think_3": "沉思",
        "vexation_1": "烦躁", "vexation_2": "抓狂",
        "attention_4": "注意", "awkward_1": "尴尬", "love_1": "爱心",
        "shy_bubble": "害羞", "sweaty_1": "流汗",
    }
    emoji_out = []
    for e in emojis:
        eid = e["emojiId"]
        emoji_out.append({
            "id": eid, "name": emoji_labels.get(eid, eid), "file": e["file"],
            "width": e["width"], "height": e["height"],
        })

    catalog = {
        "source": "StellaSora CN (StreamingAssets + Patch_Store/Persistent_Store 2026-12-23; icon-*.unity3d / ui_avg.unity3d / imageavg-*.unity3d)",
        "avatars": avatar_out,
        "chibis": chibi_out,
        "emojis": emoji_out,
        "landmarks": landmarks,
        "backgrounds": backgrounds,
    }
    with open(os.path.join(GAME_OUT, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=1)
    with open(os.path.join(ROOT, "scripts", "match_report.json"), "w", encoding="utf-8") as f:
        json.dump(match_report, f, ensure_ascii=False, indent=1)
    named = sum(1 for a in avatar_out if a["named"])
    print(
        f"catalog: {len(avatar_out)} avatars ({named} named), {len(chibi_out)} chibis, "
        f"{len(emoji_out)} emojis, {len(landmarks)} landmarks, {len(backgrounds)} backgrounds"
    )


if __name__ == "__main__":
    main()
