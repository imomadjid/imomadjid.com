# Crops the GlassCompare captures to their stages and pulls the ink layer out with its alpha.
# Usage: uv run --with pillow --with numpy process.py <shots-dir> <out-dir>
# Writes <stage>-<scheme>-ios.webp (the iOS half), -ios-solid.webp (the iOS half over the site's
# plain wall, from glass-solid captures) and -ink.webp (symbols and title, with alpha),
# and <stage>-backdrop.webp, the photo the CSS half lays its glass and ink over, the same in
# both schemes. WebP at quality 80: a sharp photo doesn't shrink as the blurred wallpaper did.
import sys
from pathlib import Path

import numpy as np
from PIL import Image

shots, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
# Screen scale and stage size in points; the fixture puts every stage at (30, 120) pt.
stages = {'phone': (3, 362, 320), 'desktop': (2, 544, 340)}

for stage, (scale, w, h) in stages.items():
    box = (30 * scale, 120 * scale, (30 + w) * scale, (120 + h) * scale)
    for scheme in ('light', 'dark'):
        def load(layer):
            return Image.open(shots / f'{stage}-{scheme}-{layer}.png').convert('RGB').crop(box)

        if (shots / f'{stage}-{scheme}-glass.png').exists():
            load('glass').save(out / f'{stage}-{scheme}-ios.webp', quality=80, method=6)
        if (shots / f'{stage}-{scheme}-glass-solid.png').exists():
            load('glass-solid').save(out / f'{stage}-{scheme}-ios-solid.webp', quality=80, method=6)
        if not (shots / f'{stage}-{scheme}-backdrop.png').exists():
            continue
        if scheme == 'light':
            load('backdrop').save(out / f'{stage}-backdrop.webp', quality=80, method=6)
        else:
            same = np.asarray(load('backdrop'), dtype=np.int16) - np.asarray(
                Image.open(shots / f'{stage}-light-backdrop.png').convert('RGB').crop(box), dtype=np.int16
            )
            assert np.abs(same).max() <= 1, f'{stage}: the photo differs between the schemes'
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
