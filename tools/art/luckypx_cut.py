# Cut the owner's 35-unit animal sheet (7 x 5, cream background) into one PNG per unit, then make pixel versions.
#   python tools/art/luckypx_cut.py [sheet] [out_dir] [heights 48,64]
# Free. Background off = flood fill of near-cream from the cell border; only the biggest blob is kept
# (the grey swoosh marks GPT drew top-left of each cell are dropped from the cut; the raw sheet is kept untouched).
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art/incoming/luckypx/raw/owner_35units.webp'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'art/incoming/luckypx'
HS = [int(h) for h in (sys.argv[3] if len(sys.argv) > 3 else '48,64').split(',')]
NAMES = ['wolf', 'whitetiger', 'lion', 'fox', 'eagle', 'croc', 'bull',
         'panda', 'rabbit', 'raccoon', 'otter', 'boar', 'deer', 'snowleopard',
         'dragonkin', 'crab', 'mantis', 'hedgehog', 'pangolin', 'bear', 'shark',
         'elephant', 'rhino', 'dragon', 'owl', 'crow', 'kitsune', 'turtle',
         'ram', 'fennec', 'monkey', 'penguin', 'naga', 'phoenix', 'gecko']
im = np.asarray(Image.open(SRC).convert('RGB')).astype(int)
H, W = im.shape[:2]; cw, ch = W / 7, H / 5
bg = np.median(np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3)]), 0)
for d in ['cut'] + ['px%d' % h for h in HS]: os.makedirs(os.path.join(OUT, d), exist_ok=True)
sheet = []
for i, n in enumerate(NAMES):
    r, c = divmod(i, 7)
    x0, y0, x1, y1 = int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)
    cell = im[y0:y1, x0:x1]
    near = np.abs(cell - bg).sum(2) < 40
    lab, _ = ndimage.label(near)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(border))
    lab2, k = ndimage.label(fg)
    if k == 0: continue
    big = 1 + np.argmax(ndimage.sum(fg, lab2, range(1, k + 1)))
    m = ndimage.binary_fill_holes(lab2 == big)
    ys, xs = np.where(m)
    a = np.dstack([cell, m * 255]).astype(np.uint8)[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    img = Image.fromarray(a); img.save(os.path.join(OUT, 'cut', n + '.png'))
    for h in HS:
        w = max(1, round(img.width * h / img.height))
        sm = img.resize((w, h), Image.LANCZOS); s = np.asarray(sm).copy()
        s[..., 3] = np.where(s[..., 3] > 110, 255, 0)
        Image.fromarray(s).save(os.path.join(OUT, 'px%d' % h, n + '.png'))
    sheet.append(n)
print(len(sheet), 'units cut')
