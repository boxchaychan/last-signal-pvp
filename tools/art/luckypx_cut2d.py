# Cut a Codex / GPT 2D attack sheet (4 x 4 frames on flat magenta) for the 2D look of luckypx.html. Free.
#   python tools/art/luckypx_cut2d.py <name> [<sheet.png>]     (default sheet: art/incoming/luckypx/codex2d/<name>_attack.png)
# - keys the magenta (and the pink fringe), one frame per cell;
# - CHECKS every frame: anything within 3 px of the cell edge = cut / leaking (owner "ให้มันเต็ม", "อย่าให้มันตกขอบ"),
#   body height against frame 1 (size jumps), feet line against frame 1;
# - writes art/luckypx/2d/a_<name>.png (4 x 4 frames of 200 px, transparent) and the frame data in
#   art/incoming/luckypx/codex2d/cut.json (tools/art/luckypx_pack2d.py puts it in pack2d.json);
# - writes art/incoming/luckypx/codex2d/<name>_check.png: the 16 frames on grey, the foot line, red = touches the edge.
import sys, os, json, numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
name = sys.argv[1]
src = sys.argv[2] if len(sys.argv) > 2 else 'art/incoming/luckypx/codex2d/%s_attack.png' % name
OUTC = 200
im = np.asarray(Image.open(src).convert('RGB')).astype(int)
H, W = im.shape[:2]; cw, ch = W / 4, H / 4
r, g, b = im[..., 0], im[..., 1], im[..., 2]
dist = np.abs(r - 255) + g + np.abs(b - 255)
al = np.clip((dist - 60) * 3, 0, 255)                                   # soft edge right at the key
al = np.where((r > 170) & (b > 170) & (g < 110) & (np.abs(r - b) < 70), 0, al)   # pink fringe of the key
# pull the magenta spill out of the kept edge pixels
spill = (al > 0) & (al < 255)
rgb = im.copy(); rgb[spill] = np.minimum(rgb[spill], np.stack([g[spill] + 90, g[spill] + 255, g[spill] + 90], -1))
if name.startswith('skill_'):   # Gemini leaves a magenta cast on the outline: in a 3 px band along the cut-out, take the magenta out
    hole = al < 100; band = np.zeros_like(hole)
    for dy in range(-3, 4):
        for dx in range(-3, 4): band |= np.roll(np.roll(hole, dy, 0), dx, 1)
    band &= ~hole; m = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] - 12, 0, 255)
    for c_ in (0, 2): rgb[..., c_] = np.where(band, rgb[..., c_] - m * 0.9, rgb[..., c_])
rgba = np.dstack([rgb, al]).astype(np.uint8)
frames, info = [], []
for i in range(16):
    rr, cc = divmod(i, 4); x0, y0 = int(cc * cw), int(rr * ch); x1, y1 = int((cc + 1) * cw), int((rr + 1) * ch)
    f = rgba[y0:y1, x0:x1]; a = f[..., 3] > 100
    ys, xs = np.where(a)
    if not len(ys): info.append({'empty': True}); frames.append(f); continue
    m = 3; edge = bool(a[:m].any() or a[-m:].any() or a[:, :m].any() or a[:, -m:].any())
    info.append({'top': int(ys.min()), 'bot': int(ys.max()), 'l': int(xs.min()), 'r': int(xs.max()), 'edge': edge})
    frames.append(f)
# SKILL sheets (skill_<unit>, GPT): an effect that reaches the cell edge fades out over the outer 10 px instead of ending in a
# straight cut, and frames GPT drew off the ground line can be put back on it: 3rd argument e.g. "9-12" (a jump stays a jump)
if name.startswith('skill_'):
    ALN = []
    for part in (sys.argv[3] if len(sys.argv) > 3 else '').split(','):
        if part: lo_, _, hi_ = part.partition('-'); ALN += list(range(int(lo_), int(hi_ or lo_) + 1))
    FLIP = []   # 4th argument: frames the AI drew facing the wrong way (e.g. Gemini's boar 7-8,11-13): mirrored, the drawing itself kept
    for part in (sys.argv[4] if len(sys.argv) > 4 else '').split(','):
        if part: lo_, _, hi_ = part.partition('-'); FLIP += list(range(int(lo_), int(hi_ or lo_) + 1))
    for n in FLIP:
        d = info[n - 1]; frames[n - 1] = frames[n - 1][:, ::-1].copy()
        if not d.get('empty'): ww_ = frames[n - 1].shape[1]; d['l'], d['r'] = ww_ - 1 - d['r'], ww_ - 1 - d['l']
    for n in ALN:
        d = info[n - 1]
        if d.get('empty'): continue
        dy = info[0]['bot'] - d['bot']
        if dy: frames[n - 1] = np.roll(frames[n - 1], dy, axis=0); (frames[n - 1][:dy] if dy > 0 else frames[n - 1][dy:])[...] = 0; d['top'] += dy; d['bot'] += dy
    for i, f in enumerate(frames):
        hh_, ww_ = f.shape[:2]; yy_, xx_ = np.mgrid[0:hh_, 0:ww_]
        ramp = np.clip(np.minimum(np.minimum(xx_, ww_ - 1 - xx_), np.minimum(yy_, hh_ - 1 - yy_)) / 10.0, 0, 1)
        f = f.copy(); f[..., 3] = (f[..., 3] * ramp).astype(np.uint8); frames[i] = f
        if info[i].get('edge'): info[i]['edge'] = False; info[i]['faded'] = True
f1 = info[0]; h1 = f1['bot'] - f1['top']
bad = []
for i, d in enumerate(info):
    if d.get('empty'): bad.append((i + 1, 'empty')); continue
    hh = d['bot'] - d['top']
    if d['edge']: bad.append((i + 1, 'touches the cell edge'))
    if abs(d['bot'] - f1['bot']) > ch * 0.04: bad.append((i + 1, 'feet off the line by %d px' % (d['bot'] - f1['bot'])))
    if abs(hh - h1) > h1 * 0.22: bad.append((i + 1, 'height %d vs %d' % (hh, h1)))
# foot point from frame 1: bottom of the body, x = centre of the lowest fifth
a1 = frames[0][..., 3] > 100; ys, xs = np.where(a1); low = xs[ys > f1['bot'] - (f1['bot'] - f1['top']) * 0.2]
fx, fy = float(low.mean()), float(f1['bot'])
k = OUTC / cw
sheet = Image.new('RGBA', (OUTC * 4, OUTC * 4), (0, 0, 0, 0))
for i, f in enumerate(frames):
    t = Image.fromarray(f).convert('RGBa').resize((OUTC, OUTC), Image.LANCZOS).convert('RGBA')
    sheet.paste(t, ((i % 4) * OUTC, (i // 4) * OUTC))
os.makedirs('art/luckypx/2d', exist_ok=True)
sheet.save('art/luckypx/2d/a_%s.png' % name, optimize=True)
cj = 'art/incoming/luckypx/codex2d/cut.json'
data = json.load(open(cj, encoding='utf-8')) if os.path.exists(cj) else {}
data[name] = {'cell': OUTC, 'fx': round(fx * k, 1), 'fy': round(fy * k, 1), 'body': round(h1 * k, 1), 'bad': bad, 'src': src}
json.dump(data, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
# check picture
S = 150; chk = Image.new('RGB', (S * 4 + 5 * 4, S * 4 + 5 * 4), (24, 26, 34)); d = ImageDraw.Draw(chk)
for i, f in enumerate(frames):
    x, y = (i % 4) * (S + 5) + 2, (i // 4) * (S + 5) + 2
    bg = Image.new('RGB', (S, S), (120, 126, 136)); t = Image.fromarray(f).resize((S, S), Image.LANCZOS); bg.paste(t, (0, 0), t)
    chk.paste(bg, (x, y)); fl = y + int(fy / ch * S); d.line([(x, fl), (x + S, fl)], fill=(60, 220, 90))
    if any(b2[0] == i + 1 for b2 in bad): d.rectangle([x, y, x + S - 1, y + S - 1], outline=(255, 40, 40), width=3)
    d.text((x + 3, y + 2), str(i + 1), fill=(255, 255, 255))
chk.save('art/incoming/luckypx/codex2d/%s_check.png' % name)
print(name, 'frames 16, body', round(h1 * k), 'px of', OUTC, '|', 'CLEAN' if not bad else 'PROBLEMS: ' + '; '.join('%d %s' % b2 for b2 in bad))
