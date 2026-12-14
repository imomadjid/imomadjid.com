# Per-region levels (0-255, the mean of R, G and B) of a Doohickeys card in a 3x capture.
# Usage: uv run --with pillow --with numpy python regions.py <png> <x> <y> <size> [label]
#   x, y: the card's top-left in pt (CSS px) within the image; size: its side in pt.
# Several PNGs of the same scene (the web's moving light) can be given joined by commas; their
# levels are averaged. Regions: the wall clear of the card and its shadow, the fill's middle, top
# and bottom, the rim light at the top, bottom and left edges (brightest 1 pt row or column inside
# the edge), the darkest line at the edge, the shadow just under and right of the card, and the
# caption's ink (its 98th percentile) against the wall.
import sys

import numpy as np
from PIL import Image

paths, x0, y0, s = sys.argv[1].split(','), *map(float, sys.argv[2:5])
label = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] != '-v' else ''
img = np.mean(
    [np.asarray(Image.open(p).convert('RGB')).astype(float).mean(axis=2) for p in paths], axis=0
)
K = 3


def box(x, y, w, h):
    """Card-relative pt box to pixels."""
    X, Y = round((x0 + x) * K), round((y0 + y) * K)
    return img[Y : Y + max(1, round(h * K)), X : X + max(1, round(w * K))]


m = lambda b: float(b.mean())
row = lambda y: m(box(0.4 * s, y, 0.2 * s, 1 / K))
col = lambda x: m(box(x, 0.4 * s, 1 / K, 0.2 * s))
inside = [i / K for i in range(0, 3 * K)]
out = {
    'wall': m(box(0.5 * s, s + 44, 0.4 * s, 10)),
    # Upper left, clear of the first web card's sample button and the detail's text.
    'fill': m(box(0.12 * s, 0.12 * s, 0.25 * s, 0.2 * s)),
    'fill top': m(box(0.3 * s, 6, 0.4 * s, 6)),
    'fill bottom': m(box(0.3 * s, s - 12, 0.4 * s, 6)),
    'rim top': max(row(t) for t in inside),
    'rim bottom': max(row(s - 1 / K - t) for t in inside),
    'rim left': max(col(t) for t in inside),
    'edge min': min(min(row(t) for t in [-1 / K, 0, 1 / K]), min(col(t) for t in [-1 / K, 0, 1 / K])),
    'shadow under': m(box(0.6 * s, s + 3, 0.3 * s, 6)),
    'shadow right': m(box(s + 2, 0.4 * s, 4, 0.2 * s)),
    'caption': float(np.percentile(box(0, s + 10, 100, 22), 98)),
}
if '-v' in sys.argv:
    # Profiles across each edge through its middle, from 3 pt outside to 6 pt inside, one value
    # per device pixel.
    flip = lambda f: lambda t: f(s - 1 / K - t)
    for name, f in (('top', row), ('bottom', flip(row)), ('left', col), ('right', flip(col))):
        print(f'  {name:6s}', ' '.join(f'{f(i / K):.0f}' for i in range(-9, 18)))
print(f'{label:24s}' + '  '.join(f'{k} {v:5.1f}' for k, v in out.items()))
