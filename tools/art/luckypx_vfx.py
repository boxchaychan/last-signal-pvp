# Skill effect (VFX) -> transparent pixel frames + preview GIF, for the lucky pixel game. Free.
#   python tools/art/luckypx_vfx.py <sheet.png | clip.gif> <out_dir> [size 96] [ms 70] [deep]
# deep (owner 2026-11-29 "สีไม่เข้มเลย"): saturation x1.5, mid tones darker (gamma 1.45), a dark cartoon edge; use it for Gemini GIFs.
# A PNG = a GPT sheet of 4 x 4 frames on flat magenta / green / black (the corner colour is the key).
# A GIF = an animated clip (e.g. Gemini, black background): every frame is used, cropped to the box that holds the
# effect in ALL frames (so it does not jump), black turned to transparency by brightness (glow stays soft-edged
# only at full size; at game size alpha is snapped to whole pixels).
# Out: frames as one strip `strip.png` (N frames of size x size), `preview.gif` on a dark backdrop, `vfx.json`
# (frame count, whether anything touched the frame edge = clipped by the source).
import sys, os, json, subprocess, numpy as np
from PIL import Image, ImageSequence
src, out = sys.argv[1], sys.argv[2]; SZ = int(sys.argv[3]) if len(sys.argv) > 3 else 96; MS = int(sys.argv[4]) if len(sys.argv) > 4 else 70; DEEP = len(sys.argv) > 5 and sys.argv[5] == 'deep'
os.makedirs(out, exist_ok=True)
def key_rgba(a, kc):
    a = a.astype(int)
    if kc.max() < 40:   # black key: alpha from brightness (additive look)
        v = a.max(2); al = np.clip((v - 18) * 3, 0, 255)
        return np.dstack([np.clip(a * 1.25, 0, 255), al]).astype(np.uint8)
    d = np.abs(a - kc).sum(2); al = np.where(d < 90, 0, 255)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if kc[0] > 200 and kc[2] > 200 and kc[1] < 60:   # magenta key: GPT fades smoke INTO the background -> pink pixels; drop them
        al = np.where((r > g + 50) & (b > g + 50) & (b > 100), 0, al)
    if kc[1] > 200 and kc[0] < 60 and kc[2] < 60:    # green key: same for green-tinted fades
        al = np.where((g > r + 50) & (g > b + 50) & (g > 120), 0, al)
    return np.dstack([a, al]).astype(np.uint8)
frames = []
if src.lower().endswith('.gif'):
    g = Image.open(src); raw = [np.asarray(f.convert('RGB')) for f in ImageSequence.Iterator(g)]
    kc = np.median(np.concatenate([raw[0][:4].reshape(-1, 3), raw[0][-4:].reshape(-1, 3)]), 0)
    fr = [key_rgba(r, kc) for r in raw]
    m = np.any([f[..., 3] > 40 for f in fr], 0); ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; s = max(y1 - y0, x1 - x0)
    cy, cx = (y0 + y1) // 2, (x0 + x1) // 2
    for f in fr:
        c = np.zeros((s, s, 4), np.uint8); sy, sx = cy - s // 2, cx - s // 2
        ya, xa = max(0, sy), max(0, sx); yb, xb = min(f.shape[0], sy + s), min(f.shape[1], sx + s)
        c[ya - sy:yb - sy, xa - sx:xb - sx] = f[ya:yb, xa:xb]; frames.append(c)
    edge_src = bool(m[0].any() or m[-1].any() or m[:, 0].any() or m[:, -1].any())
else:
    a = np.asarray(Image.open(src).convert('RGB')); H, W = a.shape[:2]
    kc = np.median(np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3)]), 0)
    k = key_rgba(a, kc); cw, ch = W / 4, H / 4; edge_src = False
    for i in range(16):
        r, c = divmod(i, 4); f = k[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
        al = f[..., 3] > 40
        if al[0].any() or al[-1].any() or al[:, 0].any() or al[:, -1].any(): edge_src = True
        frames.append(f)
small = []
for f in frames:
    im = Image.fromarray(f).resize((SZ, SZ), Image.BOX); s = np.asarray(im).copy()
    s[..., 3] = np.where(s[..., 3] > 60, 255, 0); small.append(s)
strip = np.concatenate(small, 1); sp = os.path.join(out, 'strip_raw.png'); Image.fromarray(strip).save(sp)
pp = os.path.join(out, 'strip.png')
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'pixel_punch.py'), sp, pp, '0.7', '20'], check=True)
if DEEP:
    a = np.asarray(Image.open(sp).convert('RGBA')).astype(float); al = a[..., 3] > 0; rgb = a[..., :3] / 255
    mx, mn = rgb.max(2), rgb.min(2); v = mx; sa = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    k = np.where(sa > 1e-6, np.clip(sa * 1.5, 0, 1) / np.maximum(sa, 1e-6), 1)[..., None]
    v2 = np.where(v < 0.92, v ** 1.45, v)
    o = np.clip((v[..., None] - (v[..., None] - rgb) * k) * (v2 / np.maximum(v, 1e-6))[..., None], 0, 1) * 255
    edge = al & ~(np.roll(al, 1, 0) & np.roll(al, -1, 0) & np.roll(al, 1, 1) & np.roll(al, -1, 1))
    o = np.where(edge[..., None], o * 0.35 + np.array([30, 6, 10]) * 0.65, o)
    a[..., :3] = o; Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(pp)
P = Image.open(pp); S = 3; gif = []
for i in range(len(small)):
    t = P.crop((i * SZ, 0, (i + 1) * SZ, SZ)).resize((SZ * S, SZ * S), Image.NEAREST)
    b = Image.new('RGB', t.size, (34, 40, 52)); b.paste(t, (0, 0), t); gif.append(b)
gif[0].save(os.path.join(out, 'preview.gif'), save_all=True, append_images=gif[1:], duration=MS, loop=0)
json.dump({'frames': len(small), 'size': SZ, 'source_edge_touch': edge_src}, open(os.path.join(out, 'vfx.json'), 'w'))
print('ok', len(small), 'frames', 'EDGE-TOUCH in source' if edge_src else 'clean')
