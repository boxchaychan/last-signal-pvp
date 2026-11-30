# Clean the owner's Gemini / Flow skill + hit sheets (owner 2026-11-30 "อันเดิมสวยก็แค่ลบอันที่มันติดกรอบก็พอ"). Free, no generation.
#   python tools/art/luckypx_fx_clean.py
# Reads the cut strips in art/incoming/luckypx/vfx/glow_<name>/strip.png + strip.jpg (left untouched) and writes
# art/luckypx/2d/fx_glow_<name>.png + _add.jpg (run it again after tools/art/luckypx_pack2d.py, which copies the raw strips):
# 1. straight cuts: a 16:9 source in a square cell left flat top / bottom (sometimes side) edges where bright art stops on a line;
#    every side whose edge is a straight line (>= 10 px of solid alpha on it) fades out over ~12 % of the cell, so no box shows;
# 2. hit sheets (from Flow clips, faded to black at the end): the last third went dark grey / brown (the cutter took the dimmed
#    colour as solid dark ink). The frames after the fade start now reuse the last clean frame and only lose alpha;
# 3. hit_bosshit: the box also caught the neighbour's purple effect; only the crimson impact is kept and centred.
import glob, os, numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
sm = lambda t: (lambda u: u * u * (3 - 2 * u))(np.clip(t, 0, 1))
n_done = 0
for d in sorted(glob.glob('art/incoming/luckypx/vfx/glow_*/strip.png')):
    name = os.path.basename(os.path.dirname(d))
    dst = 'art/luckypx/2d/fx_%s.png' % name
    if not os.path.exists(dst): continue
    rgba = np.asarray(Image.open(d).convert('RGBA')).astype(np.float32)
    add = np.asarray(Image.open(d[:-4] + '.jpg').convert('RGB')).astype(np.float32)
    S = rgba.shape[0]; NF = rgba.shape[1] // S
    fr = [rgba[:, k * S:(k + 1) * S].copy() for k in range(NF)]
    fa = [add[:, k * S:(k + 1) * S].copy() for k in range(NF)]
    hit = name.startswith('glow_hit_')
    if name == 'glow_hit_bosshit':   # keep the right (crimson) effect only, then centre it
        u = sum((f[..., 3] > 20).astype(np.float32) for f in fr); col = u.sum(0)
        lo, hi = int(S * 0.3), int(S * 0.75); cut = lo + int(np.argmin(col[lo:hi]))
        ramp = sm((np.arange(S) - cut) / 6.0)[None, :]
        for k in range(NF): fr[k][..., 3] *= ramp; fa[k] *= ramp[..., None]
        xs = np.where((sum((f[..., 3] > 20) for f in fr)).sum(0) > 0)[0]
        sh = int(round(S / 2 - (xs.min() + xs.max()) / 2))
        for k in range(NF):
            fr[k] = np.roll(fr[k], sh, 1); fa[k] = np.roll(fa[k], sh, 1)
            if sh < 0: fr[k][:, sh:] = 0; fa[k][:, sh:] = 0
            elif sh > 0: fr[k][:, :sh] = 0; fa[k][:, :sh] = 0
    if hit:   # clean fade-out instead of dark grey end frames
        k0 = int(round(0.64 * (NF - 1)))
        for k in range(k0 + 1, NF):
            r = (NF - k) / (NF - k0)
            fr[k] = fr[k0].copy(); fr[k][..., 3] *= r; fa[k] = fa[k0] * r
    # straight cuts: per side, measured on the whole sheet
    A = [f[..., 3] for f in fr]; u = sum((a > 12) for a in A) > 0
    ys, xs = np.where(u)
    if len(ys):
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        run = lambda sl: max(int((a[sl] > 80).any(axis=0 if sl[0] != slice(None) else 1).sum()) for a in A)
        sides = {'T': run((slice(y0, y0 + 3), slice(None))), 'B': run((slice(max(0, y1 - 2), y1 + 1), slice(None))),
                 'L': run((slice(None), slice(x0, x0 + 3))), 'R': run((slice(None), slice(max(0, x1 - 2), x1 + 1)))}
        fw = S * 0.12; yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); m = np.ones((S, S), np.float32)
        if sides['T'] >= 10: m *= sm((yy - y0) / fw)
        if sides['B'] >= 10: m *= sm((y1 - yy) / fw)
        if sides['L'] >= 10: m *= sm((xx - x0) / fw)
        if sides['R'] >= 10: m *= sm((x1 - xx) / fw)
        for k in range(NF): fr[k][..., 3] *= m; fa[k] *= m[..., None]
    # a single frame can still hold a hard box (ult_meteor: a dark smoke square in one frame): same fade, per frame, hard edges only
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32); fw = S * 0.1
    for k in range(NF):
        a = fr[k][..., 3]; ys, xs = np.where(a > 12)
        if len(ys) < 50: continue
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max(); m = np.ones((S, S), np.float32)
        if (a[y0:y0 + 2] > 160).any(0).sum() >= 18: m *= sm((yy - y0) / fw)
        if (a[max(0, y1 - 1):y1 + 1] > 160).any(0).sum() >= 18: m *= sm((y1 - yy) / fw)
        if (a[:, x0:x0 + 2] > 160).any(1).sum() >= 18: m *= sm((xx - x0) / fw)
        if (a[:, max(0, x1 - 1):x1 + 1] > 160).any(1).sum() >= 18: m *= sm((x1 - xx) / fw)
        fr[k][..., 3] *= m; fa[k] *= m[..., None]
    out = np.concatenate(fr, 1); outa = np.concatenate(fa, 1)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA').save(dst, optimize=True)
    Image.fromarray(np.clip(outa, 0, 255).astype(np.uint8)).save(dst[:-4] + '_add.jpg', quality=92)
    n_done += 1
print('cleaned', n_done, 'sheets')
