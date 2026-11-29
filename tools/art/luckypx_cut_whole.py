# Cut the owner's 35-unit sheet again, WHOLE characters (owner 2026-11-29 "ดูรูปด้วยให้มันเต็ม"): the first cut
# (tools/art/luckypx_cut.py) cut every character at its grid box, so capes / tails / weapons that reach past the box were
# chopped off with a straight edge. Free.
#   python tools/art/luckypx_cut_whole.py            -> art/incoming/luckypx/cut_whole/<name>.png + cut_whole_check.png
# How: the cream background is found over the WHOLE sheet (near-cream regions that are big or touch the sheet edge), every
# other blob is labelled across the sheet, a unit = the biggest blob inside its box TAKEN WHOLE (it may reach into the next box)
# + any smaller coloured blob of its own box (loose weapon bits, bells); the grey swoosh marks GPT drew in the boxes are left out;
# the background is only the cream joined to the sheet edge (the rabbit's white fur is the same colour, enclosed by its outline). A blob that also holds a neighbour (two characters touching) is split at the box line and reported.
import os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
SRC = 'art/incoming/luckypx/raw/owner_35units.webp'; OUT = 'art/incoming/luckypx/cut_whole'; os.makedirs(OUT, exist_ok=True)
NAMES = ['wolf', 'whitetiger', 'lion', 'fox', 'eagle', 'croc', 'bull',
         'panda', 'rabbit', 'raccoon', 'otter', 'boar', 'deer', 'snowleopard',
         'dragonkin', 'crab', 'mantis', 'hedgehog', 'pangolin', 'bear', 'shark',
         'elephant', 'rhino', 'dragon', 'owl', 'crow', 'kitsune', 'turtle',
         'ram', 'fennec', 'monkey', 'penguin', 'naga', 'phoenix', 'gecko']
SEAL = {'whitetiger'}        # white fur that the box-edge fill would eat (the head crosses into the next box)
NOSIDE = {'whitetiger': 'l'}  # never extend past this side of the box (the wolf's cape touches it on the left)
im = np.asarray(Image.open(SRC).convert('RGB')).astype(int)
H, W = im.shape[:2]; cw, ch = W / 7, H / 5
bg = np.median(np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3)]), 0)
near = np.abs(im - bg).sum(2) < 40
lab, n = ndimage.label(near)
sizes = ndimage.sum(near, lab, range(1, n + 1))
edge_ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bgm = np.isin(lab, list(edge_ids))   # only the cream joined to the sheet edge: white fur (same colour) is enclosed by its outline
fg = ~bgm
flab, fn = ndimage.label(fg)
hsv = np.asarray(Image.fromarray(im.astype(np.uint8)).convert('HSV')).astype(int)
objs = ndimage.find_objects(flab)
report = []
for i, name in enumerate(NAMES):
    r, c = divmod(i, 7); x0, y0, x1, y1 = int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)
    box = flab[y0:y1, x0:x1]
    ids, cnt = np.unique(box[box > 0], return_counts=True)
    if not len(ids): continue
    main = ids[np.argmax(cnt)]
    # inside its own box: like the first cut (biggest blob, background = cream joined to the box edge), so the swoosh mark
    # of the box stays out; outside the box: only the parts of that blob that carry the dark outline (cape, tail, axe...)
    cell = im[y0:y1, x0:x1]; nb = np.abs(cell - bg).sum(2) < 40
    lb, _ = ndimage.label(nb); brd = set(np.unique(np.concatenate([lb[0], lb[-1], lb[:, 0], lb[:, -1]]))) - {0}
    fgb = ~np.isin(lb, list(brd)); lb2, k2 = ndimage.label(fgb)
    big = 1 + np.argmax(ndimage.sum(fgb, lb2, range(1, k2 + 1)))
    mb = lb2 == big
    keep = np.zeros_like(fg); keep[y0:y1, x0:x1] = mb
    inbox = np.zeros_like(fg); inbox[y0:y1, x0:x1] = True
    out = (flab == main) & ~inbox; ol, on = ndimage.label(out)
    dark = hsv[..., 2] < 70
    split = False
    if name in SEAL:   # its head crosses into the next box, so the box fill leaks into the white face: take the sheet-level blob
        pad = np.zeros_like(fg); pad[max(0, y0 - int(ch * 0.15)):y1 + int(ch * 0.15), x0:x1 + int(cw * 0.15)] = True
        keep = (flab == main) & pad; on = 0
    for j in range(1, on + 1):
        mj = ol == j; area = mj.sum()
        if area < 30: continue
        ys, xs = np.where(mj)
        if ys.max() - ys.min() > ch * 0.6 or xs.max() - xs.min() > cw * 0.6: split = True; continue   # a neighbour, not ours
        side = 'l' if xs.mean() < x0 else 'r' if xs.mean() >= x1 else 't' if ys.mean() < y0 else 'b'
        if side in NOSIDE.get(name, ''): continue
        if (dark & mj).sum() < area * 0.03: continue                                                    # no outline = a swoosh
        keep |= mj
    for j, k in zip(ids, cnt):   # other blobs of this box: loose parts, not the grey swoosh
        if j == main or k < 120: continue
        m2 = flab == j; ys, xs = np.where(m2)
        if not (y0 <= ys.mean() < y1 and x0 <= xs.mean() < x1): continue
        if (dark & m2).sum() < k * 0.03: continue                 # a grey swoosh mark (GPT drew one per box), no outline
        keep |= m2
    ys, xs = np.where(keep); ya, yb, xa, xb = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    a = np.dstack([im[ya:yb, xa:xb], keep[ya:yb, xa:xb] * 255]).astype(np.uint8)
    Image.fromarray(a).save('%s/%s.png' % (OUT, name))
    old = Image.open('art/incoming/luckypx/cut/%s.png' % name)
    report.append((name, (xb - xa, yb - ya), old.size, split))
for r2 in report: print('%-12s whole %s  old %s%s' % (r2[0], r2[1], r2[2], '  SPLIT (touches a neighbour)' if r2[3] else ''))
# check sheet: old cut (left) vs whole (right) for each unit on grey
cells = []
for name, *_ in report:
    o = Image.open('art/incoming/luckypx/cut/%s.png' % name).convert('RGBA'); w = Image.open('%s/%s.png' % (OUT, name)).convert('RGBA')
    t = Image.new('RGBA', (2 * 260 + 10, 270), (120, 126, 136, 255))
    for k2, p in enumerate([o, w]): p.thumbnail((250, 250)); t.alpha_composite(p, (k2 * 270 + (250 - p.width) // 2, 260 - p.height))
    ImageDraw.Draw(t).text((4, 4), name, fill=(255, 255, 255)); cells.append(t)
cols = 5; sh = Image.new('RGBA', (cols * 540, ((len(cells) + cols - 1) // cols) * 280), (40, 44, 52, 255))
for k2, t in enumerate(cells): sh.alpha_composite(t, ((k2 % cols) * 540, (k2 // cols) * 280))
sh.convert('RGB').save('art/incoming/luckypx/cut_whole_check.png')
