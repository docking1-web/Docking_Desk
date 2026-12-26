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


def is_visor(r: int, g: int, b: int) -> bool:
    # Charcoal visor interior, including JPEG-softened edges around #2b3036.
    # Source visor pixels reach a max channel near 108; body shading stays outside the filled screen.
    return max(r, g, b) < 112 and max(r, g, b) - min(r, g, b) < 40


def is_cream(r: int, g: int, b: int) -> bool:
    _h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return s < 0.30 and v > 0.76 and r + 4 >= g and r > b + 4


def is_kraft(r: int, g: int, b: int) -> bool:
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 0.05 <= h <= 0.15 and 0.12 <= s <= 0.52 and 0.55 <= v <= 0.96 and r > b + 12 and g > b + 4


def is_scroll(r: int, g: int, b: int) -> bool:
    _h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return s < 0.24 and v > 0.78 and r > b + 6 and g + 2 >= b


def components_above(flags: list[list[bool]], min_size: int) -> list[list[bool]]:
    h = len(flags)
    w = len(flags[0]) if h else 0
    seen = [[False] * w for _ in range(h)]
    out = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if not flags[y][x] or seen[y][x]:
                continue
            stack = [(x, y)]
            seen[y][x] = True
            pts: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                pts.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and flags[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if len(pts) >= min_size:
                for px, py in pts:
                    out[py][px] = True
    return out


def largest_component(flags: list[list[bool]]) -> list[list[bool]]:
    h = len(flags)
    w = len(flags[0]) if h else 0
    seen = [[False] * w for _ in range(h)]
    best: list[tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            if not flags[y][x] or seen[y][x]:
                continue
            stack = [(x, y)]
            seen[y][x] = True
            pts: list[tuple[int, int]] = []
            while stack:
                cx, cy = stack.pop()
                pts.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and flags[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        stack.append((nx, ny))
            if len(pts) > len(best):
                best = pts
    out = [[False] * w for _ in range(h)]
    for x, y in best:
        out[y][x] = True
    return out


def dilate(flags: list[list[bool]], radius: int) -> list[list[bool]]:
    h = len(flags)
    w = len(flags[0]) if h else 0
    out = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if not flags[y][x]:
                continue
            for ny in range(max(0, y - radius), min(h, y + radius + 1)):
                for nx in range(max(0, x - radius), min(w, x + radius + 1)):
                    out[ny][nx] = True
    return out


def fill_holes(flags: list[list[bool]]) -> list[list[bool]]:
    """Fill interior holes so eyes and the smile stay inside the visor screen."""
    h = len(flags)
    w = len(flags[0]) if h else 0
    if not h or not w:
        return flags
    outside = [[False] * w for _ in range(h)]
    stack: list[tuple[int, int]] = []
    for x in range(w):
        stack.append((x, 0))
        stack.append((x, h - 1))
    for y in range(h):
        stack.append((0, y))
        stack.append((w - 1, y))
    while stack:
        x, y = stack.pop()
        if x < 0 or y < 0 or x >= w or y >= h or outside[y][x] or flags[y][x]:
            continue
        outside[y][x] = True
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    filled = [row[:] for row in flags]
    for y in range(h):
        for x in range(w):
            if not outside[y][x]:
                filled[y][x] = True
    return filled


def visor_mask(im: Image.Image) -> list[list[bool]]:
    """Protect the charcoal screen plus the eyes and smile enclosed by it."""
    px = im.load()
    w, h = im.size
    flags = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= 8 and is_visor(r, g, b):
                flags[y][x] = True
    # The screen is the dark region in the head. Drop isolated body-shadow specks.
    head = [[False] * w for _ in range(h)]
    head_limit = int(h * 0.62)
    for y in range(head_limit):
        for x in range(w):
            head[y][x] = flags[y][x]
    screen = largest_component(head)
    if not any(any(row) for row in screen):
        screen = largest_component(flags)
    # Fill the screen so the eyes and smile stay protected. Leave the body-colored rim free to tint.
    return fill_holes(screen)


def paper_mask(im: Image.Image, pose: str) -> list[list[bool]]:
    """Keep the kraft envelope or rolled scroll, including shaded folds, and leave the body free to tint."""
    px = im.load()
    w, h = im.size
    flags = [[False] * w for _ in range(h)]
    if pose not in ("walk-right", "walk-left"):
        return flags

    if pose == "walk-right":
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                # Envelope sits in the right hand. Keep the blue arms out of the kraft test.
                if a >= 8 and x >= int(w * 0.52) and y >= int(h * 0.40) and is_kraft(r, g, b):
                    flags[y][x] = True
        # Bridge the dark flap crease, then keep the envelope body and flap together.
        bridged = components_above(dilate(flags, 4), 180)
        envelope = [[False] * w for _ in range(h)]
        for y in range(h):
            for x in range(w):
                if not bridged[y][x]:
                    continue
                r, g, b, a = px[x, y]
                if a >= 8 and (is_kraft(r, g, b) or flags[y][x]):
                    envelope[y][x] = True
        filled = fill_holes(envelope)
        for y in range(h):
            for x in range(w):
                if not filled[y][x]:
                    continue
                r, g, b, a = px[x, y]
                if a < 8 or x < int(w * 0.50) or y < int(h * 0.38):
                    filled[y][x] = False
                    continue
                # Interior folds can be darker than the kraft test; keep them if they stay warm paper.
                if not is_kraft(r, g, b) and not (r > b + 8 and g > b and r > 90 and b < 190):
                    filled[y][x] = False
        return filled

    # Scroll is the cream roll in the left hand. Grow only through low-saturation
    # paper so the tinted arm and hand stay free of the original body hue.
    seeds = [[False] * w for _ in range(h)]
    x_limit = int(w * 0.32)
    y0, y1 = int(h * 0.48), int(h * 0.66)
    for y in range(y0, min(h, y1)):
        for x in range(min(w, x_limit)):
            r, g, b, a = px[x, y]
            if a >= 8 and is_scroll(r, g, b):
                seeds[y][x] = True
    scroll = dilate(seeds, 1)
    changed = True
    while changed:
        changed = False
        for y in range(y0, min(h, y1)):
            for x in range(min(w, x_limit)):
                if scroll[y][x]:
                    continue
                r, g, b, a = px[x, y]
                if a < 8:
                    continue
                if not any(
                    0 <= nx < w and 0 <= ny < h and scroll[ny][nx]
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
                ):
                    continue
                _hh, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                paper = is_scroll(r, g, b) or is_cream(r, g, b) or (s < 0.26 and v > 0.64 and r > b + 4)
                if paper:
                    scroll[y][x] = True
                    changed = True
    # Drop any body-colored pixels the seed dilation may have touched.
    for y in range(h):
        for x in range(w):
            if not scroll[y][x]:
                continue
            r, g, b, a = px[x, y]
            hh, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            body = s > 0.28 and v < 0.92 and not (0.06 <= hh <= 0.16)
            if a < 8 or s > 0.30 or v < 0.55 or body or x > int(w * 0.30):
                scroll[y][x] = False
    return scroll


def protection_mask(im: Image.Image, pose: str) -> list[list[bool]]:
    px = im.load()
    w, h = im.size
    visor = visor_mask(im)
    paper = paper_mask(im, pose)
    mask = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8 or visor[y][x] or paper[y][x]:
                mask[y][x] = True
    return mask


def tint(im: Image.Image, target: tuple[int, int, int], pose: str) -> Image.Image:
    th, ts, _tv = colorsys.rgb_to_hsv(target[0] / 255, target[1] / 255, target[2] / 255)
    sat = min(0.56, max(0.18, ts))
    protected = protection_mask(im, pose)
    out = im.copy()
    px = out.load()
    src = im.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = src[x, y]
            if a < 8 or protected[y][x]:
                continue
            # Neutral luminance first, then one pastel hue and saturation for the whole body.
            lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
            nv = min(0.96, max(0.18, lum))
            nr, ng, nb = colorsys.hsv_to_rgb(th, sat, nv)
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    # Recolor every silhouette edge from the tinted interior so light fringe cannot halo.
    painted = out.copy()
    sp = painted.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 8 or protected[y][x]:
                continue
            edge = a < 250
            if not edge:
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if not (0 <= nx < w and 0 <= ny < h) or sp[nx, ny][3] < 8:
                        edge = True
                        break
            if not edge:
                continue
            best = None
            for rad in range(1, 5):
                for ny in range(max(0, y - rad), min(h, y + rad + 1)):
                    for nx in range(max(0, x - rad), min(w, x + rad + 1)):
                        rr, gg, bb, aa = sp[nx, ny]
                        if aa >= 250 and not protected[ny][nx]:
                            best = (rr, gg, bb)
                            break
                    if best:
                        break
                if best:
                    break
            if best:
                px[x, y] = (best[0], best[1], best[2], a)
            elif a < 180:
                px[x, y] = (0, 0, 0, 0)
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
    # Foreground cutouts hug the wooden tops and the props that must cover a seated bot.
    # Legs, floor, and the dark cavity under each desk stay out of the mask.
    expanded_desk = desk_overlay(
        expanded,
        [
            [
                (150, 334), (148, 326), (160, 320), (180, 316), (202, 310),
                (224, 304), (246, 296), (266, 288), (286, 284), (306, 284),
                (320, 288), (328, 296), (326, 306), (314, 316), (296, 326),
                (270, 336), (242, 344), (212, 348), (182, 346), (162, 344),
                (152, 340),
            ],
            [
                (134, 318), (132, 292), (134, 276), (142, 268), (154, 268),
                (164, 278), (168, 294), (166, 314), (158, 324), (146, 326),
                (136, 322),
            ],
            [
                (274, 294), (272, 270), (276, 250), (284, 236), (296, 228),
                (310, 230), (318, 244), (318, 258), (310, 272), (304, 284),
                (308, 294), (286, 296), (278, 292),
            ],
            [
                (322, 282), (320, 250), (326, 236), (336, 230), (348, 234),
                (352, 248), (348, 278), (338, 286), (326, 284),
            ],
            [
                (376, 274), (374, 266), (388, 258), (414, 250), (444, 242),
                (476, 236), (496, 238), (500, 246), (496, 256), (480, 264),
                (452, 272), (418, 280), (390, 282), (378, 276),
            ],
            [
                (408, 252), (414, 238), (434, 226), (450, 214), (470, 208),
                (488, 212), (494, 222), (488, 236), (470, 246), (446, 254),
                (422, 258), (410, 254),
            ],
            [(378, 264), (394, 256), (420, 258), (416, 272), (386, 274)],
        ],
    )
    ep = expanded_desk.load()
    rp = expanded.load()

    def lip_y(x: int, points: list[tuple[int, int]]) -> float:
        if x <= points[0][0]:
            return float(points[0][1])
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            if x0 <= x <= x1:
                t = (x - x0) / max(1, x1 - x0)
                return y0 + (y1 - y0) * t
        return float(points[-1][1])

    desk1_lip = [(150, 340), (170, 348), (184, 344), (192, 338), (202, 345), (214, 350), (242, 344), (270, 336), (296, 326), (318, 318), (328, 308)]
    desk2_lip = [(376, 276), (390, 282), (418, 282), (452, 274), (486, 266), (500, 258)]

    def is_wood(r: int, g: int, b: int) -> bool:
        return r > 148 and r > b + 16 and g > b + 2

    def is_paper(r: int, g: int, b: int) -> bool:
        return r > 200 and g > 180 and b > 145

    def keep_prop(x: int, y: int, r: int, g: int, b: int) -> bool:
        mx = max(r, g, b)
        # Monitor: dark bezel and pale stand only.
        if 132 <= x <= 168 and 266 <= y <= 326:
            return mx < 120 or is_paper(r, g, b) or (r > 170 and g > 160 and b > 145)
        # Desk lamp: warm shade, stem, and base.
        if 276 <= x <= 316 and 228 <= y <= 296:
            return r > 150 and g > 110 and r > b + 8
        # Pencil cup and pencils, without the wall behind them.
        if 322 <= x <= 350 and 232 <= y <= 284:
            return is_wood(r, g, b) or (mx < 170 and r > 70 and r > b)
        # Laptop lid, keyboard, and pale base only. Olive wall and under-desk shadow stay out.
        if 408 <= x <= 502 and 208 <= y <= 266:
            pale = r > 155 and g > 115 and r > b + 10
            return is_wood(r, g, b) or is_paper(r, g, b) or pale
        # Paper on desk 2.
        if 378 <= x <= 420 and 256 <= y <= 274:
            return is_paper(r, g, b) or is_wood(r, g, b)
        return False

    for y in range(expanded_desk.height):
        for x in range(expanded_desk.width):
            r, g, b, a = ep[x, y]
            if a < 8:
                continue
            sr, sg, sb = rp[x, y]
            mx = max(sr, sg, sb)
            if x <= 332 and y > lip_y(x, desk1_lip):
                ep[x, y] = (0, 0, 0, 0)
                continue
            if 370 <= x <= 510 and y > lip_y(x, desk2_lip):
                ep[x, y] = (0, 0, 0, 0)
                continue
            if keep_prop(x, y, sr, sg, sb):
                continue
            # Wooden tops only. Dark wall, plant shadow, and floor stay out.
            if is_wood(sr, sg, sb) or is_paper(sr, sg, sb):
                if x <= 332 or 370 <= x <= 502:
                    continue
            ep[x, y] = (0, 0, 0, 0)
    expanded_desk.save(OUT / "desk-expanded.webp", "WEBP", quality=90, method=6)

    sheet = Image.open(SRC / "bot-poses-studio-sheet.jpg").convert("RGB")
    for pose, box in POSES:
        sprite = extract_pose(sheet, box)
        for role, color in ROLES.items():
            tinted = tint(sprite, color, pose)
            tinted.save(OUT / f"{role}-{pose}.webp", "WEBP", quality=90, method=6)
        print(f"extracted {pose} {sprite.size}")


if __name__ == "__main__":
    main()
