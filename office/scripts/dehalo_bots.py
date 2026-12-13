#!/usr/bin/env python3
"""Remove the baked-in paper colour from bot-part edges.

The parts are already a hard cut, so a closed-form foreground solve does not
unmix them. The equivalent used here copies the nearest solid pixel onto the
fringe, erodes the matte by one pixel, and bleeds that colour into the clear
pixels so later sampling does not pick the old background back up.

Run from the repo root:

    python3 office/scripts/dehalo_bots.py

Running it again eats another pixel of matte.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, minimum_filter

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "public" / "papercraft"
QUALITY = 90


def clean(rgba: np.ndarray) -> np.ndarray:
    alpha = rgba[..., 3]
    solid = alpha >= 250
    if not solid.any():
        return rgba
    _, nearest = distance_transform_edt(~solid, return_indices=True)
    bled = rgba[..., :3][nearest[0], nearest[1]]
    eroded = minimum_filter(alpha, size=3)
    out = np.zeros_like(rgba)
    out[..., :3] = bled
    out[..., 3] = eroded
    return out


def on_red(rgba: np.ndarray) -> Image.Image:
    red = np.zeros_like(rgba)
    red[..., 0] = 255
    red[..., 3] = 255
    cover = rgba.astype(np.float32)
    a = cover[..., 3:4] / 255.0
    red[..., :3] = np.clip(cover[..., :3] * a + red[..., :3] * (1 - a), 0, 255)
    return Image.fromarray(red.astype(np.uint8), "RGBA").convert("RGB")


def main() -> int:
    files = sorted(PACK.glob("bot-*.webp"))
    if not files:
        print(f"No bot WebP files in {PACK}", file=sys.stderr)
        return 1
    sample = PACK / "bot-coral-head.webp"
    before = np.asarray(Image.open(sample).convert("RGBA"))
    for path in files:
        image = np.asarray(Image.open(path).convert("RGBA"))
        cleaned = clean(image)
        Image.fromarray(cleaned, "RGBA").save(path, format="WEBP", quality=QUALITY, method=6, alpha_quality=100)
    after = np.asarray(Image.open(sample).convert("RGBA"))
    pair = Image.new("RGB", (before.shape[1] * 2 + 8, before.shape[0]), (255, 0, 0))
    pair.paste(on_red(before), (0, 0))
    pair.paste(on_red(after), (before.shape[1] + 8, 0))
    pair_path = Path("/opt/cursor/artifacts/halo-coral-head.png")
    pair_path.parent.mkdir(parents=True, exist_ok=True)
    pair.save(pair_path)
    lossless = Path("/tmp/bot-coral-head-lossless.webp")
    Image.fromarray(after, "RGBA").save(lossless, format="WEBP", lossless=True, quality=100, method=6)
    total = sum(path.stat().st_size for path in PACK.glob("*.webp"))
    print(f"{len(files)} bot files")
    print(f"pack {total} bytes")
    print(f"sample lossy {sample.stat().st_size} lossless {lossless.stat().st_size}")
    print(f"red pair {pair_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
