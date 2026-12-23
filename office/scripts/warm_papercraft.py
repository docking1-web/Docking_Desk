#!/usr/bin/env python3
"""Warm the papercraft WebP pack in place.

A small saturation lift and a gentle shift toward red, with alpha left as it
is. On the left foreground hill, the pale fringe is darkened and made solid
so the wall does not show through that edge. Fully clear pixels stay clear.

Run once, from the repo root:

    python3 office/scripts/warm_papercraft.py

Running it again stacks the same grade on the files it just wrote.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "public" / "papercraft"
HILL = "bg-5-foreground-hills-frame.webp"
# Lossy WebP, alpha kept at full quality. The pack stays under 1.5 MB.
QUALITY = 90
SATURATION = 1.15
# A small pull off yellow toward cream: hue near 31°, saturation near 0.24
# on the wall. No white wash.
WARM_SCALE = np.array([1.0, 0.98, 0.96], dtype=np.float32)
WARM_BIAS = np.array([-18.0, -20.0, -22.0], dtype=np.float32)
HILL_INK = np.array([118.0, 96.0, 104.0], dtype=np.float32)


def grade(rgb: np.ndarray) -> np.ndarray:
    luma = rgb @ np.array([0.213, 0.715, 0.072], dtype=np.float32)
    saturated = luma[..., None] + (rgb - luma[..., None]) * SATURATION
    return np.clip(saturated * WARM_SCALE + WARM_BIAS, 0, 255)


def firm_left_hill(image: np.ndarray) -> None:
    """Darken the left hill's pale fringe and close its alpha."""
    height, width = image.shape[:2]
    alpha = image[..., 3]
    y0 = int(height * 0.72)
    x1 = int(width * 0.34)
    region = alpha[y0:, :x1]
    fringe = (region >= 1) & (region < 250)
    if not np.any(fringe):
        return
    view = image[y0:, :x1]
    rgb = view[..., :3]
    # Pull the fringe toward the hill body, then close the hole.
    rgb[fringe] = np.clip(rgb[fringe] * 0.45 + HILL_INK * 0.55, 0, 255)
    view[..., 3][fringe] = 255


def save_webp(image: Image.Image, path: Path) -> None:
    image.save(
        path,
        format="WEBP",
        quality=QUALITY,
        method=6,
        alpha_quality=100,
        lossless=False,
    )


def process(path: Path) -> None:
    image = Image.open(path).convert("RGBA")
    pixels = np.asarray(image).astype(np.float32)
    alpha = pixels[..., 3]
    visible = alpha > 0
    graded = pixels.copy()
    graded[..., :3][visible] = grade(pixels[..., :3][visible])
    graded = graded.astype(np.uint8)
    graded[..., 3] = pixels[..., 3].astype(np.uint8)
    if path.name == HILL:
        firm_left_hill(graded)
    save_webp(Image.fromarray(graded, "RGBA"), path)


def main() -> int:
    files = sorted(PACK.glob("*.webp"))
    if not files:
        print(f"No WebP files in {PACK}", file=sys.stderr)
        return 1
    for path in files:
        process(path)
    total = sum(path.stat().st_size for path in files)
    print(f"{len(files)} files, {total} bytes")
    if total > 1_500_000:
        print("Pack is over 1.5 MB", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
