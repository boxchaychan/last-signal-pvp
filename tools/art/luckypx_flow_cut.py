# Cut a Google Flow clip of SIX units (start picture from tools/art/luckypx_flow_grid.py) into one attack sheet per unit. Free.
#   python tools/art/luckypx_flow_cut.py <clip.mp4> <grid letter A..E>
# Per box: magenta keyed, the frames where the unit moves found by the difference to the first frame, then resampled to our
# format: 4 x 4 frames, 1-3 idle, 4-8 wind-up, 9 = the frame of the biggest motion (the hit), 10-16 the way back.
# Checks every frame like tools/art/luckypx_cut2d.py (edge of its box, feet line, size) and writes the same outputs:
#   art/luckypx/2d/a_<name>.png (200 px cells) + art/incoming/luckypx/codex2d/cut.json entry (src = the clip) + <name>_flowcheck.png.
# A Flow sheet replaces a Codex sheet of the same unit only when it is clean (pass --force to take it anyway).
import sys, os, json, subprocess, numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
clip, grid = sys.argv[1], sys.argv[2]; force = '--force' in sys.argv
L = json.load(open('art/incoming/luckypx/flow/layout.json', encoding='utf-8'))
probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', clip], capture_output=True, text=True, check=True).stdout.strip().split(',')
VW, VH = int(probe[0]), int(probe[1])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, VH, VW, 3); nf = len(V); k = VW / 1280
print(clip, VW, 'x', VH, nf, 'frames')
OUTC = 200
cj = 'art/incoming/luckypx/codex2d/cut.json'
data = json.load(open(cj, encoding='utf-8')) if os.path.exists(cj) else {}

def key(f):
    f = f.astype(int); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    dist = np.abs(r - 255) + g + np.abs(b - 255)
    al = np.clip((dist - 70) * 3, 0, 255)
    al = np.where((r > 160) & (b > 160) & (g < 120) & (np.abs(r - b) < 80), 0, al)
    sp = (al > 0) & (al < 255); f2 = f.copy(); f2[sp] = np.minimum(f2[sp], np.stack([g[sp] + 90, g[sp] + 255, g[sp] + 90], -1))
    return np.dstack([f2, al]).astype(np.uint8)

for name, u in L.items():
    if u['grid'] != grid: continue
    bx, by, bw, bh = [round(v * k) for v in u['box']]; m = round(4 * k)
    cells = [key(V[i, by + m:by + bh - m, bx + m:bx + bw - m]) for i in range(nf)]
    A = [c[..., 3] > 100 for c in cells]
    diff = np.array([(A[i] ^ A[0]).sum() for i in range(nf)]); thr = max(40, diff.max() * 0.08)
    moving = np.where(diff > thr)[0]
    if not len(moving): print(name, 'did not move'); continue
    s0, s1 = max(1, moving[0] - 1), min(nf - 1, moving[-1] + 1); peak = s0 + int(np.argmax(diff[s0:s1 + 1]))
    pick = [0, max(0, s0 // 3), max(0, (2 * s0) // 3)]                              # 1-3 idle (before it starts moving)
    pick += [round(s0 + (peak - s0) * t / 5) for t in range(5)]                     # 4-8 wind-up
    pick += [peak]                                                                  # 9 the hit
    pick += [round(peak + (s1 - peak) * t / 7) for t in range(1, 8)]                # 10-16 back to the start pose
    fr = [cells[i] for i in pick]
    ch, cw = fr[0].shape[:2]; info = []
    for f in fr:
        a = f[..., 3] > 100; ys, xs = np.where(a)
        if not len(ys): info.append(None); continue
        e = 3; info.append({'top': ys.min(), 'bot': ys.max(), 'edge': bool(a[:e].any() or a[-e:].any() or a[:, :e].any() or a[:, -e:].any())})
    f1 = info[0]; h1 = f1['bot'] - f1['top']; bad = []
    for i, d in enumerate(info):
        if d is None: bad.append((i + 1, 'empty')); continue
        if d['edge']: bad.append((i + 1, 'touches the box edge'))
        if abs(d['bot'] - f1['bot']) > ch * 0.05: bad.append((i + 1, 'feet off the line by %d px' % (d['bot'] - f1['bot'])))
        if abs((d['bot'] - d['top']) - h1) > h1 * 0.25: bad.append((i + 1, 'height %d vs %d' % (d['bot'] - d['top'], h1)))
    # square cells around the box, feet point from frame 1
    S = max(cw, ch); a1 = fr[0][..., 3] > 100; ys, xs = np.where(a1); low = xs[ys > f1['bot'] - h1 * 0.2]
    fx, fy = float(low.mean()) + (S - cw) / 2, float(f1['bot']) + (S - ch)
    q = OUTC / S; sheet = Image.new('RGBA', (OUTC * 4, OUTC * 4), (0, 0, 0, 0))
    for i, f in enumerate(fr):
        sq = Image.new('RGBA', (S, S), (0, 0, 0, 0)); sq.paste(Image.fromarray(f), ((S - cw) // 2, S - ch))
        sheet.paste(sq.convert('RGBa').resize((OUTC, OUTC), Image.LANCZOS).convert('RGBA'), ((i % 4) * OUTC, (i // 4) * OUTC))
    had = data.get(name)
    if had and not had['bad'] and bad and not force: print(name, 'Flow sheet has problems, the clean Codex sheet stays:', bad[:3]); continue
    sheet.save('art/luckypx/2d/a_%s.png' % name, optimize=True)
    data[name] = {'cell': OUTC, 'fx': round(fx * q, 1), 'fy': round(fy * q, 1), 'body': round(h1 * q, 1), 'bad': bad, 'src': clip, 'pick': [int(p) for p in pick]}
    chk = Image.new('RGB', (4 * 155, 4 * 155), (24, 26, 34)); d = ImageDraw.Draw(chk)
    for i, f in enumerate(fr):
        bg = Image.new('RGB', (150, 150), (120, 126, 136)); t = Image.fromarray(f); t.thumbnail((150, 150)); bg.paste(t, ((150 - t.width) // 2, 150 - t.height), t)
        x, y = (i % 4) * 155, (i // 4) * 155; chk.paste(bg, (x, y))
        if any(b2[0] == i + 1 for b2 in bad): d.rectangle([x, y, x + 149, y + 149], outline=(255, 40, 40), width=3)
        d.text((x + 3, y + 2), '%d f%d' % (i + 1, pick[i]), fill=(255, 255, 255))
    chk.save('art/incoming/luckypx/codex2d/%s_flowcheck.png' % name)
    print(name, 'moves f%d-%d peak f%d |' % (s0, s1, peak), 'CLEAN' if not bad else 'PROBLEMS: ' + '; '.join('%d %s' % b2 for b2 in bad[:6]))
json.dump(data, open(cj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
