#!/usr/bin/env python3
"""Split the desk and the envelope into back and front pieces.

Crops are alpha masks of the existing files, so the pieces stay registered.
Run from the repo root:

    python3 office/scripts/slice_overlaps.py
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / "public" / "papercraft"
DESK = "bg-4-desk-rug.webp"
ENVELOPE = "prop-envelope.webp"
# The near lip of the desk, in source pixels. The floor below stays on the back piece.
DESK_FRONT = (818, 866)


def save(image: np.ndarray, name: str) -> None:
    Image.fromarray(image, "RGBA").save(PACK / name, format="WEBP", quality=90, method=6, alpha_quality=100)


def split_desk() -> None:
    image = np.asarray(Image.open(PACK / DESK).convert("RGBA"))
    y0, y1 = DESK_FRONT
    back = image.copy()
    back[y0:y1, :, 3] = 0
    band = image[y0:y1]
    cols = np.where(band[..., 3] > 20)[1]
    x0, x1 = int(cols.min()), int(cols.max()) + 1
    save(back, "bg-4-desk-back.webp")
    save(image[y0:y1, x0:x1].copy(), "bg-4-desk-front.webp")
    print(f"desk front crop x {x0}-{x1} y {y0}-{y1}")


def split_envelope() -> None:
    image = np.asarray(Image.open(PACK / ENVELOPE).convert("RGBA"))
    rows = np.where(image[..., 3] > 20)[0]
    mid = int((int(rows.min()) + int(rows.max())) / 2)
    back = image.copy()
    front = image.copy()
    back[mid:, :, 3] = 0
    front[:mid, :, 3] = 0
    save(back, "prop-envelope-back.webp")
    save(front, "prop-envelope-front.webp")


def main() -> int:
    if not (PACK / DESK).exists() or not (PACK / ENVELOPE).exists():
        print("Missing desk or envelope", file=sys.stderr)
        return 1
    split_desk()
    split_envelope()
    total = sum(path.stat().st_size for path in PACK.glob("*.webp"))
    print(f"pack {total} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
