# GPT / Codex move sheet (4 x 4 frames on flat green) -> frames that are NOT clipped at the cell edge (owner 2026-11-29
# "อย่าให้มันตกขอบ ตัดดีๆ"). Free.
#   python tools/art/luckypx_cut2.py <sheet.png> <out_dir> [ms 90]
# How: green keyed at full size; every separate blob is found; the 16 bodies = the biggest blob in each grid cell; every
# other blob (bolt, fire, sparks) belongs to the body nearest on its LEFT (moves go to the right), or the body it overlaps.
# Each frame is pasted into a wider cell (112 x 76 at the 64 px scale, the original cell at x 16..80, y 6..70), so a bolt
# or a fire stream that GPT drew past its cell is kept whole and does not show up in the next frame. Same cell for every
# unit, so the game places them all the same way (feet near y 62).
# Writes sheet_cut.png (4 x 4 of 112 x 76), sheet_punch.png (pixel_punch), preview.gif, frames.json (overflow report).
# A frame is fine only when lost_px = 0, edge_px = 0 and no grid fallback: otherwise redraw or drop that frame.
import sys, os, json, subprocess, numpy as np
from PIL import Image
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]; MS = int(sys.argv[3]) if len(sys.argv) > 3 else 90
C, OW, OH, PX, PY = 64, 112, 76, 16, 6
os.makedirs(out, exist_ok=True)
im = np.asarray(Image.open(src).convert('RGB')).astype(int)
H, W = im.shape[:2]; cw, ch = W / 4, H / 4; f = cw / C
mx = np.maximum(im[..., 0], im[..., 2])
key = (im[..., 1] > 150) & (im[..., 1] - mx > 70)
fg = ~key
lab, n = ndimage.label(fg, structure=np.ones((3, 3)))
objs = ndimage.find_objects(lab); area = ndimage.sum(fg, lab, range(1, n + 1))
cy, cx = zip(*ndimage.center_of_mass(fg, lab, range(1, n + 1))) if n else ([], [])
body = {}
for k in range(n):
    if area[k] < 4: continue
    c, r = int(cx[k] // cw), int(cy[k] // ch)
    if 0 <= r < 4 and 0 <= c < 4 and (area[k] > body.get((r, c), (0, 0))[1]): body[(r, c)] = (k, area[k])
owner = {}; nominal = set()
for (r, c), (k, a) in body.items():
    sl = objs[k]
    if (sl[1].stop - sl[1].start) > 1.4 * cw: nominal.add((r, c))   # two frames drawn touching: fall back to the grid for that cell
    else: owner[k] = (r, c)
bodies = {v: k for k, v in owner.items()}
for k in range(n):
    if k in owner or area[k] < 3: continue
    sl = objs[k]; x0, x1 = sl[1].start, sl[1].stop; r = min(3, int(cy[k] // ch)); best = None
    for (rr, cc), bk in bodies.items():
        if rr != r: continue
        b = objs[bk]; bx0, bx1 = b[1].start, b[1].stop
        gap = 0 if (x0 < bx1 and x1 > bx0) else ((x0 - bx1) if x0 >= bx1 else 4 * (bx0 - x1))
        if best is None or gap < best[0]: best = (gap, (rr, cc))
    if best: owner[k] = best[1]
G = np.array([0, 255, 0])
frames, report = [], []
for i in range(16):
    r, c = divmod(i, 4)
    ox, oy = int(round(c * cw - PX * f)), int(round(r * ch - PY * f))
    cwR, chR = int(round(OW * f)), int(round(OH * f))
    canvas = np.tile(G, (chR, cwR, 1))
    if (r, c) in nominal:
        m = fg.copy(); m[:, :int(c * cw)] = False; m[:, int((c + 1) * cw):] = False; m[:int(r * ch)] = False; m[int((r + 1) * ch):] = False
    else:
        ks = [k + 1 for k, rc in owner.items() if rc == (r, c)]; m = np.isin(lab, ks)
    ys, xs = np.where(m); over = 0
    if len(ys):
        ty, tx = ys - oy, xs - ox; ok = (ty >= 0) & (ty < chR) & (tx >= 0) & (tx < cwR); over = int((~ok).sum())
        canvas[ty[ok], tx[ok]] = im[ys[ok], xs[ok]]
    small = np.asarray(Image.fromarray(canvas.astype(np.uint8)).resize((OW, OH), Image.BOX)).astype(int)
    frames.append(small); report.append({'frame': i + 1, 'lost_px': over, 'grid_fallback': (r, c) in nominal})
a = np.zeros((OH * 4, OW * 4, 3), int)
for i, fr in enumerate(frames): r, c = divmod(i, 4); a[r * OH:(r + 1) * OH, c * OW:(c + 1) * OW] = fr
mx = np.maximum(a[..., 0], a[..., 2]); key = (a[..., 1] > 150) & (a[..., 1] - mx > 70)
near = key | np.roll(key, 1, 0) | np.roll(key, -1, 0) | np.roll(key, 1, 1) | np.roll(key, -1, 1)
near = near | np.roll(near, 1, 0) | np.roll(near, -1, 0) | np.roll(near, 1, 1) | np.roll(near, -1, 1)
spill = ~key & ((a[..., 1] - mx > 25) | (near & (a[..., 1] - mx > 8)))
a[..., 1] = np.where(spill, mx, a[..., 1])
rgba = np.dstack([a, np.where(key, 0, 255)]).astype(np.uint8)
cut = os.path.join(out, 'sheet_cut.png'); Image.fromarray(rgba).save(cut)
pun = os.path.join(out, 'sheet_punch.png')
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'pixel_punch.py'), cut, pun, '1.0', '24'], check=True)
P = Image.open(pun); S = 4; gif = []
edge = []
for i in range(16):
    r, c = divmod(i, 4); t = P.crop((c * OW, r * OH, (c + 1) * OW, (r + 1) * OH))
    al = np.asarray(t)[..., 3] > 0; edge.append(int(al[:, 0].sum() + al[:, -1].sum() + al[0].sum() + al[-1].sum()))
    fr = Image.new('RGB', (OW * S, OH * S), (34, 40, 52)); t2 = t.resize((OW * S, OH * S), Image.NEAREST); fr.paste(t2, (0, 0), t2); gif.append(fr)
gif[0].save(os.path.join(out, 'preview.gif'), save_all=True, append_images=gif[1:], duration=MS, loop=0)
for rp, e in zip(report, edge): rp['edge_px'] = e
json.dump({'cell': [OW, OH], 'origin_in_cell': [PX, PY], 'frames': report}, open(os.path.join(out, 'frames.json'), 'w'), indent=1)
bad = [f"{r['frame']}(lost {r['lost_px']}, edge {r['edge_px']}{', grid' if r['grid_fallback'] else ''})" for r in report if r['lost_px'] or r['edge_px'] or r['grid_fallback']]
print('ok', 'clean' if not bad else 'check: ' + ' '.join(bad))
