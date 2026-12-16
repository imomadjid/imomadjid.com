# Score static glass against iOS simulator captures of untinted .regular glass.
# Capture first: capture.sh <dir> plain 1 <backdrop> for white, grey, dark and black, which writes
# <dir>/effect-<backdrop>-1-plain.png. Then:
#   uv run --with pillow --with numpy python plainfit.py <dir> [-v] [--css <tokens.json>]
# It renders --glass-fill-* and --glass-shadow-* from src/styles.css (or a JSON of fill_light,
# shadow_light, fill_dark and shadow_dark) on each backdrop at the capture geometry, 393 x 108 pt
# with the glass at 352.033 x 63.1 pt at (20.483, 23.85), in headless Chrome at 3x, and reports
# the mean absolute error per region in 8-bit levels. Dark is also scored on the site's #171717
# wall, interpolated per channel between the black and #1c1c1e captures, and weighted double.
import json, os, re, subprocess, sys, tempfile, time
import numpy as np
from PIL import Image

CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
BACKDROPS = [('white', 'rgb(255 255 255)', 'light'), ('grey', 'rgb(242 241 246)', 'light'),
             ('dark', 'rgb(28 28 30)', 'dark'), ('black', 'rgb(0 0 0)', 'dark'),
             ('wall', 'rgb(23 23 23)', 'dark')]
WEIGHT = {'white': 1, 'grey': 1, 'dark': 1, 'black': 1, 'wall': 2}
H, W = 324, 1179  # one frame at 3x
T, B, L = 71, 260, 61  # pill top, bottom and left in frame px
# The simulator's frames start below the status bar's safe area.
REF_TOP = int(os.environ.get('REF_TOP', 186))

REGIONS = {
    'rim top': (slice(T - 3, T + 8), slice(L + 200, L + 850)),
    'upper': (slice(T + 8, T + 70), slice(L + 200, L + 850)),
    'body': (slice(T + 70, B - 12), slice(L + 200, L + 850)),
    'rim bot': (slice(B - 12, B + 4), slice(L + 200, L + 850)),
    'cap': (slice(T - 3, B + 4), slice(L - 4, L + 95)),
    'shadow': (slice(B + 4, B + 45), slice(L, L + 1056)),
}
ALL = (slice(T - 4, B + 45), slice(L - 6, L + 1062))


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(float)


def tokens():
    css = open(os.path.join(os.path.dirname(__file__), '../../src/styles.css')).read()
    out = {}
    for key, name in [('fill_light', 'glass-fill-light'), ('shadow_light', 'glass-shadow-light'),
                      ('fill_dark', 'glass-fill-dark'), ('shadow_dark', 'glass-shadow-dark')]:
        m = re.search(r'--' + name + r':\s*(.*?);\n', css, re.S)
        out[key] = ' '.join(m.group(1).split())
    return out


def render(t, work):
    frames = []
    for _, bg, scheme in BACKDROPS:
        fill, shadow = t[f'fill_{scheme}'], t[f'shadow_{scheme}']
        frames.append(f'<div class="f" style="background:{bg}"><div class="g" '
                      f'style="background-image:{fill};box-shadow:{shadow}"></div></div>')
    html = os.path.join(work, 'plain.html')
    shot = os.path.join(work, 'plain.png')
    open(html, 'w').write(
        '<!doctype html><html><head><style>html,body{margin:0;background:#888}'
        '.f{position:relative;width:393px;height:108px;overflow:hidden}'
        '.g{position:absolute;top:23.85px;left:20.483px;width:352.033px;height:63.1px;'
        'border-radius:9999px;background-repeat:no-repeat}</style></head><body>'
        + ''.join(frames) + '</body></html>')
    # Chrome can linger after writing the screenshot, so wait for the file and kill it.
    proc = subprocess.Popen([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                             '--force-device-scale-factor=3', f'--window-size=393,{108 * len(BACKDROPS)}',
                             f'--user-data-dir={work}/profile', f'--screenshot={shot}', 'file://' + html],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(300):
        if os.path.exists(shot) and os.path.getsize(shot) > 0:
            time.sleep(0.4)
            break
        time.sleep(0.1)
    proc.kill()
    im = load(shot)
    return {name: im[k * H:(k + 1) * H, :W] for k, (name, _, _) in enumerate(BACKDROPS)}


def main():
    ref_dir = sys.argv[1]
    if '--css' in sys.argv:
        t = json.load(open(sys.argv[sys.argv.index('--css') + 1]))
    else:
        t = tokens()
    ref = {n: load(f'{ref_dir}/effect-{n}-1-plain.png')[REF_TOP:REF_TOP + H, :W]
           for n in ('white', 'grey', 'dark', 'black')}
    ref['wall'] = ref['black'] + (ref['dark'] - ref['black']) * (23 / np.array([28, 28, 30]))
    with tempfile.TemporaryDirectory() as work:
        web = render(t, work)
    for scheme, names in (('light', ['white', 'grey']), ('dark', ['dark', 'black', 'wall'])):
        errs = {n: np.abs(web[n][ALL] - ref[n][ALL]).mean() for n in names}
        total = sum(errs[n] * WEIGHT[n] for n in names) / sum(WEIGHT[n] for n in names)
        print(f'{scheme}: {total:.2f}')
        for n in names:
            parts = []
            for k, (ys, xs) in REGIONS.items():
                d = web[n][ys, xs] - ref[n][ys, xs]
                parts.append(f'{k} {np.abs(d).mean():4.2f} ({d.mean():+.2f})')
            print(f'  {n:5s} {errs[n]:5.2f} | ' + ' | '.join(parts))
            if '-v' in sys.argv:
                rows = list(range(-3, 16)) + [24, 40, 90] + list(range(180, 196))
                print('    column web/ref ' + ' '.join(
                    f'{r}:{web[n][T + r, 600].mean():.0f}/{ref[n][T + r, 600].mean():.0f}' for r in rows))
                print('    side web/ref ' + ' '.join(
                    f'{c}:{web[n][T + 95, L + c].mean():.0f}/{ref[n][T + 95, L + c].mean():.0f}'
                    for c in (-4, -3, -2, -1, 0, 1, 2, 3, 5, 10, 20, 30, 40)))


main()
