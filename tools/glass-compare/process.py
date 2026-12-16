# Crops the GlassCompare captures to their stages and pulls the ink layer out with its alpha.
# Usage: uv run --with pillow --with numpy process.py <shots-dir> <out-dir>
# Writes <stage>-<scheme>-ios.webp (the iOS half), -backdrop.webp (the wallpaper the CSS half
# lays its glass over) and -ink.webp (symbols, label and fills, with alpha, laid over that).
import sys
from pathlib import Path

import numpy as np
from PIL import Image

shots, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
# Screen scale and stage size in points; the fixture puts every stage at (30, 120) pt.
stages = {'phone': (3, 342, 300), 'desktop': (2, 544, 340)}

for stage, (scale, w, h) in stages.items():
    box = (30 * scale, 120 * scale, (30 + w) * scale, (120 + h) * scale)
    for scheme in ('light', 'dark'):
        def load(layer):
            return Image.open(shots / f'{stage}-{scheme}-{layer}.png').convert('RGB').crop(box)

        load('glass').save(out / f'{stage}-{scheme}-ios.webp', quality=90, method=6)
        load('backdrop').save(out / f'{stage}-{scheme}-backdrop.webp', quality=90, method=6)
        # Over black the ink is its colour times its alpha; over white that plus 1 - alpha.
        black = np.asarray(load('ink-black'), dtype=np.float64) / 255
        white = np.asarray(load('ink-white'), dtype=np.float64) / 255
        alpha = np.clip(1 - (white - black).mean(axis=2), 0, 1)
        colour = np.clip(black / np.maximum(alpha, 1e-3)[..., None], 0, 1)
        colour[alpha < 1 / 255] = 0
        rgba = np.dstack([colour, alpha])
        Image.fromarray(np.round(rgba * 255).astype(np.uint8), 'RGBA').save(
            out / f'{stage}-{scheme}-ink.webp', lossless=True, method=6
        )
        print(stage, scheme, 'ink coverage', round(float(alpha.mean()), 4))
