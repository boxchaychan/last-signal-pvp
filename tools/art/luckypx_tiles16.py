# Cut a Gemini 4 x 4 tile sheet (16 different floor slabs separated by dark grooves) into 16 cell tiles for the 2D look of
# luckypx.html (owner 2026-11-29: chunky hand-sculpted stone slabs, every cell different). Free.
#   python tools/art/luckypx_tiles16.py <sheet.png> <name>      -> art/luckypx/2d/<name>.png (4 x 4 tiles of 128 px) + a look picture
# The grooves are found as the darkest bands of the row / column brightness profile near 1/4, 2/4, 3/4 (so a sheet that is
# not split exactly in quarters still cuts on the grooves); each slab is trimmed of its groove and outer dark edge.
import sys, os, numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
src, name = sys.argv[1], sys.argv[2]; T = 128
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(np.float32); H, W = a.shape[:2]; v = a.mean(2)
def cuts(profile, n):
    out = [0]
    for k in (1, 2, 3):
        c = int(n * k / 4); w = int(n * 0.06); seg = profile[c - w:c + w]; out.append(c - w + int(np.argmin(seg)))
    out.append(n); return out
ys, xs = cuts(v.mean(1), H), cuts(v.mean(0), W)
def trim(prof):   # local profile of one slab: step inwards past the dark groove / edge on both sides
    n = len(prof); lo, hi = 0, n; thr = np.percentile(prof, 60) * 0.72; lim = n // 6
    while lo < lim and prof[lo] < thr: lo += 1
    while hi > n - lim and prof[hi - 1] < thr: hi -= 1
    return lo, hi
sheet = Image.new('RGB', (T * 4, T * 4))
for r in range(4):
    for c in range(4):
        y0, y1 = ys[r], ys[r + 1]; x0, x1 = xs[c], xs[c + 1]; blk = v[y0:y1, x0:x1]
        a0, a1 = trim(blk.mean(1)); b0, b1 = trim(blk.mean(0))
        sheet.paste(im.crop((x0 + b0, y0 + a0, x0 + b1, y0 + a1)).resize((T, T), Image.LANCZOS), (c * T, r * T))
os.makedirs('art/luckypx/2d', exist_ok=True); sheet.save('art/luckypx/2d/%s.png' % name, optimize=True)
look = Image.new('RGB', (T * 4 + 30, T * 4 + 30), (30, 26, 22))
for i in range(16): look.paste(sheet.crop(((i % 4) * T, (i // 4) * T, (i % 4 + 1) * T, (i // 4 + 1) * T)), ((i % 4) * (T + 10), (i // 4) * (T + 10)))
look.save('art/incoming/luckypx/tiles/%s_look.png' % name)
print(name, 'grooves rows', ys, 'cols', xs)
