"""Generate Heart Link Android launcher icons and splash screens.

Source artwork: public/icon.png (transparent Q-version character).
The script keeps the source icon untouched and writes the Android density
variants plus a branded launch screen using the same blue/teal palette.
"""
import os
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
SOURCE = os.path.join(ROOT, "public", "icon.png")

BG_START = (75, 115, 211)   # #4B73D3
BG_MID = (62, 159, 224)     # #3E9FE0
BG_END = (62, 205, 198)     # #3ECDC6
TILE = (253, 250, 245, 255)
TEXT = (255, 255, 255, 255)
MUTED = (255, 255, 255, 215)


def gradient(width, height):
    """Diagonal three-stop brand gradient with a soft central glow."""
    yy, xx = np.mgrid[0:height, 0:width]
    denom = max(1, width + height - 2)
    t = (xx + yy) / denom
    arr = np.empty((height, width, 3), dtype=np.uint8)
    for i in range(3):
        arr[..., i] = np.where(
            t < 0.5,
            BG_START[i] + (BG_MID[i] - BG_START[i]) * (t / 0.5),
            BG_MID[i] + (BG_END[i] - BG_MID[i]) * ((t - 0.5) / 0.5),
        ).astype(np.uint8)
    small = Image.fromarray(arr, "RGB")
    # Subtle vignette so the centered artwork pops without changing the palette.
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    radius = max(width, height) * 0.62
    cx, cy = width / 2, height / 2
    for step in range(18):
        r = radius * (1 - step / 18)
        alpha = 6 + step * 2
        d.ellipse((cx - r, cy - r * 0.92, cx + r, cy + r * 0.92), fill=(255, 255, 255, max(0, 34 - alpha)))
    return Image.alpha_composite(small.convert("RGBA"), overlay)


def art_crop():
    im = Image.open(SOURCE).convert("RGBA")
    bbox = im.getchannel("A").getbbox()
    return im.crop(bbox) if bbox else im


ART = art_crop()


def rounded_mask(size, radius, circle=False):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    if circle:
        d.ellipse((0, 0, size - 1, size - 1), fill=255)
    else:
        d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def paste_art(canvas, box_size, center_xy, width_ratio=0.88):
    """Paste the cropped character into a square box, centered."""
    box = int(box_size)
    target_w = int(box * width_ratio)
    target_h = max(1, round(target_w * ART.height / ART.width))
    art = ART.resize((target_w, target_h), Image.LANCZOS)
    cx, cy = center_xy
    canvas.alpha_composite(art, (round(cx - target_w / 2), round(cy - target_h / 2)))


def legacy_icon(size, circle=False):
    base_size = 1024
    layer = gradient(base_size, base_size)
    layer.putalpha(rounded_mask(base_size, 228, circle=circle))
    # soft drop shadow behind the white tile
    shadow = Image.new("RGBA", (base_size, base_size), (0, 0, 0, 0))
    ds = ImageDraw.Draw(shadow)
    tile_size = 800
    x0 = (base_size - tile_size) // 2
    ds.rounded_rectangle((x0 + 6, x0 + 18, x0 + tile_size - 6, x0 + tile_size + 18), radius=182, fill=(0, 0, 0, 70))
    layer = Image.alpha_composite(layer, shadow.filter(ImageFilter.GaussianBlur(28)))
    tile = Image.new("RGBA", (base_size, base_size), (0, 0, 0, 0))
    dt = ImageDraw.Draw(tile)
    dt.rounded_rectangle((x0, x0, x0 + tile_size, x0 + tile_size), radius=176, fill=TILE, outline=(255, 255, 255, 170), width=10)
    layer = Image.alpha_composite(layer, tile)
    paste_art(layer, tile_size, (base_size / 2, base_size / 2), 0.87)
    if circle:
        mask = rounded_mask(base_size, 0, circle=True)
        a = layer.getchannel("A")
        layer.putalpha(ImageChops.multiply(a, mask))
    return layer.resize((size, size), Image.LANCZOS)


def adaptive_foreground(size):
    # 108dp canvas; keep the tile inside the 66dp adaptive safe zone.
    base = 432
    layer = Image.new("RGBA", (base, base), (0, 0, 0, 0))
    tile_size = 264
    x0 = (base - tile_size) // 2
    shadow = Image.new("RGBA", (base, base), (0, 0, 0, 0))
    ds = ImageDraw.Draw(shadow)
    ds.rounded_rectangle((x0 + 3, x0 + 8, x0 + tile_size - 3, x0 + tile_size + 8), radius=62, fill=(0, 0, 0, 70))
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    layer = Image.alpha_composite(layer, shadow)
    tile = Image.new("RGBA", (base, base), (0, 0, 0, 0))
    dt = ImageDraw.Draw(tile)
    dt.rounded_rectangle((x0, x0, x0 + tile_size, x0 + tile_size), radius=60, fill=TILE, outline=(255, 255, 255, 170), width=4)
    layer = Image.alpha_composite(layer, tile)
    paste_art(layer, tile_size, (base / 2, base / 2), 0.88)
    return layer.resize((size, size), Image.LANCZOS)


def font(size, bold=True):
    candidates = [
        r"C:\Windows\Fonts\msyhbd.ttc" if bold else r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def splash(width, height):
    min_side = min(width, height)
    layer = gradient(width, height)
    # Tile + character centered a little above the middle.
    tile_size = int(min_side * 0.28)
    cx, cy = width // 2, int(height * 0.44)
    shadow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    ds = ImageDraw.Draw(shadow)
    x0 = cx - tile_size // 2
    y0 = cy - tile_size // 2
    ds.rounded_rectangle((x0 + 2, y0 + 6, x0 + tile_size - 2, y0 + tile_size + 6), radius=tile_size // 5, fill=(0, 0, 0, 80))
    layer = Image.alpha_composite(layer, shadow.filter(ImageFilter.GaussianBlur(max(4, min_side // 70))))
    tile = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    dt = ImageDraw.Draw(tile)
    dt.rounded_rectangle((x0, y0, x0 + tile_size, y0 + tile_size), radius=tile_size // 5, fill=TILE, outline=(255, 255, 255, 180), width=max(2, min_side // 240))
    layer = Image.alpha_composite(layer, tile)
    paste_art(layer, tile_size, (cx, cy), 0.88)
    d = ImageDraw.Draw(layer)
    title_font = font(int(min_side * 0.072), bold=True)
    title = "Heart Link"
    tb = d.textbbox((0, 0), title, font=title_font)
    d.text((cx - (tb[2] - tb[0]) / 2, height * 0.63), title, font=title_font, fill=TEXT)
    sub_font = font(int(min_side * 0.026), bold=False)
    sub = "心链 · 星塔旅人同人创作工具"
    sb = d.textbbox((0, 0), sub, font=sub_font)
    d.text((cx - (sb[2] - sb[0]) / 2, height * 0.63 + (tb[3] - tb[1]) + min_side * 0.035), sub, font=sub_font, fill=MUTED)
    return layer.convert("RGB")


def main():
    densities = {
        "mdpi": 48,
        "hdpi": 72,
        "xhdpi": 96,
        "xxhdpi": 144,
        "xxxhdpi": 192,
    }
    for density, size in densities.items():
        folder = os.path.join(RES, f"mipmap-{density}")
        legacy_icon(size).save(os.path.join(folder, "ic_launcher.png"), optimize=True)
        legacy_icon(size, circle=True).save(os.path.join(folder, "ic_launcher_round.png"), optimize=True)
        fg_size = int(round(size * 108 / 48))
        adaptive_foreground(fg_size).save(os.path.join(folder, "ic_launcher_foreground.png"), optimize=True)
        print("icon", density, size, "foreground", fg_size)

    splash_specs = {
        "drawable-port-mdpi": (320, 480),
        "drawable-port-hdpi": (480, 800),
        "drawable-port-xhdpi": (720, 1280),
        "drawable-port-xxhdpi": (960, 1600),
        "drawable-port-xxxhdpi": (1280, 1920),
        "drawable-land-mdpi": (480, 320),
        "drawable-land-hdpi": (800, 480),
        "drawable-land-xhdpi": (1280, 720),
        "drawable-land-xxhdpi": (1600, 960),
        "drawable-land-xxxhdpi": (1920, 1280),
        "drawable": (480, 320),
    }
    for folder, (w, h) in splash_specs.items():
        path = os.path.join(RES, folder, "splash.png")
        splash(w, h).save(path, optimize=True)
        print("splash", folder, w, h)

    # previews for review
    preview = os.path.join(ROOT, "docs", "screenshots")
    os.makedirs(preview, exist_ok=True)
    legacy_icon(512).save(os.path.join(preview, "mobile-icon.png"), optimize=True)
    adaptive_foreground(432).save(os.path.join(preview, "mobile-icon-foreground.png"), optimize=True)
    splash(720, 1280).save(os.path.join(preview, "mobile-splash-preview.png"), optimize=True)


if __name__ == "__main__":
    main()
