#!/usr/bin/env python3
"""Extract transparent studio bot sprites and optimized room images.

Reads the approved source stills from office/art/studio-src/.
Does not read or ship the calibration target stills.
"""

from __future__ import annotations

import colorsys
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "art" / "studio-src"
OUT = ROOT / "public" / "assets" / "studio"

POSES = [
    ("work", (170, 8, 440, 350)),
    ("walk-right", (510, 8, 790, 350)),
    ("walk-left", (840, 8, 1130, 350)),
    ("point", (170, 340, 440, 690)),
    ("wait", (510, 340, 790, 690)),
    ("sleep", (850, 345, 1120, 690)),
]

ROLES = {
    "coral": (232, 161, 139),
    "mint": (142, 184, 168),
    "plum": (176, 120, 132),
    "steel": (164, 181, 197),
    "rose": (214, 156, 145),
    "sage": (156, 168, 122),
    "apricot": (214, 164, 122),
    "ochre": (196, 147, 89),
    "lavender": (188, 178, 186),
}


def is_background(rgb: tuple[int, int, int]) -> bool:
    r, g, b = rgb
    return min(r, g, b) >= 246 and max(r, g, b) - min(r, g, b) <= 12


def extract_pose(sheet: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    crop = sheet.crop(box).convert("RGBA")
    w, h = crop.size
    px = crop.load()
    bg = [[False] * w for _ in range(h)]
    stack: list[tuple[int, int]] = []
    for x in range(w):
        stack.append((x, 0))
        stack.append((x, h - 1))
    for y in range(h):
        stack.append((0, y))
        stack.append((w - 1, y))
    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= w or y >= h or bg[y][x]:
            continue
        if not is_background(px[x, y][:3]):
            continue
        bg[y][x] = True
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    # Soft alpha from distance to the flooded background, then defringe white.
    alpha = Image.new("L", (w, h), 0)
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                ap[x, y] = 0
            else:
                ap[x, y] = 255
    alpha = alpha.filter(ImageFilter.GaussianBlur(radius=0.7))
    ap = alpha.load()
    out = Image.new("RGBA", (w, h))
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            a = ap[x, y]
            if a <= 2:
                op[x, y] = (0, 0, 0, 0)
                continue
            op[x, y] = (r, g, b, a)
    # Replace fringe RGB with the nearest solid interior color so edges do not keep a white halo.
    solid = out.copy()
    sp = solid.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = op[x, y]
            if a >= 250:
                continue
            if a <= 2:
                continue
            best = None
            for rad in range(1, 5):
                for ny in range(max(0, y - rad), min(h, y + rad + 1)):
                    for nx in range(max(0, x - rad), min(w, x + rad + 1)):
                        rr, gg, bb, aa = sp[nx, ny]
                        if aa >= 250:
                            best = (rr, gg, bb)
                            break
                    if best:
                        break
                if best:
                    break
            if best:
                # Drop pixels that are still mostly white after the interior sample.
                if min(r, g, b) > 242 and a < 180:
                    op[x, y] = (0, 0, 0, 0)
                else:
                    op[x, y] = (best[0], best[1], best[2], a)
    return trim(out)


def trim(im: Image.Image, pad: int = 4) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    l = max(0, l - pad)
    t = max(0, t - pad)
    r = min(im.width, r + pad)
    b = min(im.height, b + pad)
    return im.crop((l, t, r, b))


def is_dark(r: int, g: int, b: int) -> bool:
    return max(r, g, b) < 78


def is_eye_or_paper(r: int, g: int, b: int) -> bool:
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    # Bright cream eyes, smile, and the paper scroll. Cool pastel highlights stay tintable.
    if s < 0.22 and v > 0.88 and b <= r + 8:
        return True
    # Kraft envelope: yellow-tan paper, greener than rose or coral suit panels.
    if 0.07 <= h <= 0.13 and 0.18 <= s <= 0.40 and 0.68 <= v <= 0.90 and g > r * 0.78 and r > b + 18:
        return True
    # Pale scroll paper: warm, light, and closer to cream than the suit.
    if s < 0.28 and v > 0.78 and r > b + 12 and g > b + 4 and abs(r - g) < 36:
        return True
    return False


def is_protected(r: int, g: int, b: int, a: int) -> bool:
    if a < 8:
        return True
    if is_dark(r, g, b):
        return True
    return is_eye_or_paper(r, g, b)


def body_stats(im: Image.Image) -> tuple[float, float, tuple[int, int, int]]:
    px = im.load()
    hues: list[float] = []
    sats: list[float] = []
    samples: list[tuple[int, int, int]] = []
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 220 or is_protected(r, g, b, a):
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if 0.32 < v < 0.88:
                samples.append((r, g, b))
                sats.append(s)
                if s >= 0.10:
                    hues.append(h)
    if not samples:
        return 0.05, 0.35, (196, 150, 140)
    samples.sort(key=lambda c: c[0] + c[1] + c[2])
    sats.sort()
    hue = 0.05
    if hues:
        hues.sort()
        hue = hues[len(hues) // 2]
    return hue, sats[len(sats) // 2], samples[len(samples) // 2]


def tint(im: Image.Image, target: tuple[int, int, int]) -> Image.Image:
    src_h, src_s, (br, bg, bb) = body_stats(im)
    _bh, _bs, bv = colorsys.rgb_to_hsv(br / 255, bg / 255, bb / 255)
    th, ts, tv = colorsys.rgb_to_hsv(target[0] / 255, target[1] / 255, target[2] / 255)
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 12 or is_protected(r, g, b, a):
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            dist = abs(r - br) + abs(g - bg) + abs(b - bb)
            if src_s >= 0.12:
                dh = min(abs(h - src_h), 1 - abs(h - src_h))
                if (dh > 0.14 and dist > 86) or s < 0.07:
                    continue
            elif dist > 78 or v > 0.90:
                continue
            shade = v / max(bv, 0.05)
            ns = min(0.58, max(0.20, ts))
            nv = min(0.94, max(0.30, tv * shade))
            nr, ng, nb = colorsys.hsv_to_rgb(th, ns, nv)
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    # Pull tinted body color into the soft edge so the old source hue cannot fringe.
    src = out.copy()
    sp = src.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = sp[x, y]
            if a < 8 or a >= 250:
                continue
            if is_dark(r, g, b):
                continue
            best = None
            for rad in range(1, 4):
                for ny in range(max(0, y - rad), min(out.height, y + rad + 1)):
                    for nx in range(max(0, x - rad), min(out.width, x + rad + 1)):
                        rr, gg, bb, aa = sp[nx, ny]
                        if aa >= 250 and not is_protected(rr, gg, bb, aa):
                            best = (rr, gg, bb)
                            break
                    if best:
                        break
                if best:
                    break
            if best:
                px[x, y] = (best[0], best[1], best[2], a)
    return out


def save_webp(im: Image.Image, path: Path, quality: int = 82) -> None:
    im.save(path, "WEBP", quality=quality, method=6)


def desk_overlay(room: Image.Image, polygons: list[list[tuple[int, int]]]) -> Image.Image:
    overlay = Image.new("RGBA", room.size, (0, 0, 0, 0))
    mask = Image.new("L", room.size, 0)
    from PIL import ImageDraw

    draw = ImageDraw.Draw(mask)
    for poly in polygons:
        draw.polygon(poly, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=0.6))
    overlay.paste(room.convert("RGBA"), (0, 0))
    overlay.putalpha(mask)
    return overlay


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    compact = Image.open(SRC / "empty-room-compact-5bots.jpg").convert("RGB")
    expanded = Image.open(SRC / "empty-room-expanded-9bots.jpg").convert("RGB")
    save_webp(compact, OUT / "room-compact.webp", 84)
    save_webp(expanded, OUT / "room-expanded.webp", 84)

    # Foreground desk tops, fronts, monitors, lamps, and pencil cups.
    # Chairs and bookshelves stay in the background so bots can sit and browse behind them.
    desk_overlay(
        compact,
        [
            [
                (292, 292),
                (318, 258),
                (372, 242),
                (430, 240),
                (492, 250),
                (536, 268),
                (550, 312),
                (542, 372),
                (468, 382),
                (318, 378),
                (286, 348),
                (284, 312),
            ],
            [(408, 246), (416, 196), (446, 172), (480, 188), (476, 246)],
            [(496, 248), (500, 210), (528, 200), (546, 216), (540, 250)],
        ],
    ).save(OUT / "desk-compact.webp", "WEBP", quality=90, method=6)
    desk_overlay(
        expanded,
        [
            [
                (86, 318),
                (108, 278),
                (156, 258),
                (214, 256),
                (262, 270),
                (292, 300),
                (286, 358),
                (214, 382),
                (118, 376),
                (82, 346),
            ],
            [(248, 268), (256, 214), (278, 196), (304, 214), (298, 268)],
            [(292, 250), (300, 214), (328, 208), (342, 228), (332, 258)],
            [
                (332, 286),
                (358, 246),
                (404, 226),
                (456, 224),
                (508, 244),
                (532, 278),
                (526, 348),
                (448, 360),
                (354, 354),
                (326, 322),
            ],
            [(392, 228), (408, 196), (468, 192), (486, 228), (470, 248), (410, 246)],
        ],
    ).save(OUT / "desk-expanded.webp", "WEBP", quality=90, method=6)

    sheet = Image.open(SRC / "bot-poses-studio-sheet.jpg").convert("RGB")
    for pose, box in POSES:
        sprite = extract_pose(sheet, box)
        for role, color in ROLES.items():
            tinted = tint(sprite, color)
            tinted.save(OUT / f"{role}-{pose}.webp", "WEBP", quality=90, method=6)
        print(f"extracted {pose} {sprite.size}")


if __name__ == "__main__":
    main()
