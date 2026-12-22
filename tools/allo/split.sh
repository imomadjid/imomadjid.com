#!/usr/bin/env bash
# Splits the Allo webfont into a small preloaded file and one fetched only when needed.
#
# Usage: tools/allo/split.sh
#
# The upstream variable font is large enough to arrive late on a slow connection and re-wrap the
# page. The core file holds the characters the pages use; the rest file holds every other mapped
# character and loads only when a page shows one. Both are limited to weights 400 to 900, with the
# whole optical size axis. Prints each file's unicode-range for the @font-face rules in
# src/styles.css. public/_headers caches fonts, so changed files need new names.
# Needs fonttools with WOFF2 support (brew install fonttools).
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
fonts="$root/public/fonts/allo"
source="$fonts/AlloVariableFriendly.woff2"
core="$fonts/AlloFriendly-core.woff2"
rest="$fonts/AlloFriendly-rest.woff2"

# Characters for the core file. Any the source lacks are dropped.
# No copy contains U+200B, but the styles of scritto-text (@scritto/core) generate it, and without
# it here the doohickey pages fetch the rest file.
core_unicodes='U+0020-007E,U+00A0,U+00A9,U+00B0,U+00B1,U+00B7,U+00D7,U+00E0,U+00E1,U+00E3,U+00E8,U+00E9,U+00EB,U+00ED,U+00F3,U+00F4,U+00FC,U+200B,U+2010-2015,U+2018-201D,U+2022,U+2026,U+2032,U+2033,U+2190-2193,U+2212'

# The interpreter that runs pyftsubset is the one that has fontTools.
python="$(head -n 1 "$(command -v pyftsubset)")"
python="${python#\#!}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
limited="$work/limited.ttf"

fonttools varLib.instancer "$source" wght=400:900 --no-recalc-timestamp --quiet -o "$limited"

pyftsubset "$limited" --unicodes="$core_unicodes" --layout-features='*' --flavor=woff2 \
  --output-file="$core"

others="$("$python" -I - "$limited" "$core" <<'PY'
import sys
from fontTools.ttLib import TTFont

limited, core = (set(TTFont(path).getBestCmap()) for path in sys.argv[1:])
print(','.join(f'U+{point:04X}' for point in sorted(limited - core)))
PY
)"

pyftsubset "$limited" --unicodes="$others" --layout-features='*' --flavor=woff2 \
  --output-file="$rest"

"$python" -I - "$core" "$rest" <<'PY'
import os
import sys
from fontTools.ttLib import TTFont

for path in sys.argv[1:]:
    runs = []
    for point in sorted(TTFont(path).getBestCmap()):
        if runs and point == runs[-1][1] + 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    ranges = ', '.join(f'U+{a:04X}' if a == b else f'U+{a:04X}-{b:04X}' for a, b in runs)
    print(f'{os.path.basename(path)} unicode-range: {ranges}')
PY
