# 3D-looking GLOW effects (owner 2026-11-29 "เอาสกิล 3D ... มันเหมือนภาพ ไม่เหมือนสกิลเลย"): a GIF / video of an effect on black
# (Gemini, Flow) -> one strip for the 2D look of luckypx.html, kept ON BLACK: the game draws it with additive blending
# ('lighter'), so black adds nothing and soft glow, embers and light trails stay soft. Free.
#   python tools/art/luckypx_glowfx.py <clip.gif|mp4> <name> [frames 24] [size 192]
# Crops to the box that holds the bright part in ALL frames (square, centred, so it does not jump), lifts the black floor
# (compression noise), samples N frames over the part where something shows, writes
# art/incoming/luckypx/vfx/glow_<name>/strip.jpg + look.png; tools/art/luckypx_pack2d.py takes it into the game as name 'glow_<name>'.
import sys, os, subprocess, numpy as np
from PIL import Image, ImageSequence, ImageFile, ImageDraw
ImageFile.LOAD_TRUNCATED_IMAGES = True
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
src, name = sys.argv[1], sys.argv[2]; NF = int(sys.argv[3]) if len(sys.argv) > 3 else 24; SZ = int(sys.argv[4]) if len(sys.argv) > 4 else 192
if src.lower().endswith('.gif'):
    fr = [np.asarray(f.convert('RGB')).astype(np.float32) for f in ImageSequence.Iterator(Image.open(src))]
else:
    pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], capture_output=True, text=True, check=True).stdout.strip().split(',')
    W, H = int(pr[0]), int(pr[1]); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    fr = [f.astype(np.float32) for f in np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)]
FLOOR = 14
fr = [np.clip((f - FLOOR) * (255 / (255 - FLOOR)), 0, 255) for f in fr]
lit = [f.max(2) > 40 for f in fr]
on = [i for i, m in enumerate(lit) if m.sum() > 30]
if not on: sys.exit('nothing bright in ' + src)
a, b = max(0, on[0] - 1), min(len(fr) - 1, on[-1] + 1)
m = np.any([lit[i] for i in range(a, b + 1)], 0); ys, xs = np.where(m)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; s = int(max(y1 - y0, x1 - x0) * 1.06)
cy, cx = (y0 + y1) // 2, (x0 + x1) // 2; H, W = fr[0].shape[:2]
edge = bool(m[:2].any() or m[-2:].any() or m[:, :2].any() or m[:, -2:].any())
idx = np.linspace(a, b, NF).round().astype(int)
strip = Image.new('RGB', (SZ * NF, SZ), (0, 0, 0))
for k, i in enumerate(idx):
    c = np.zeros((s, s, 3), np.float32); sy, sx = cy - s // 2, cx - s // 2
    ya, xa = max(0, sy), max(0, sx); yb, xb = min(H, sy + s), min(W, sx + s)
    c[ya - sy:yb - sy, xa - sx:xb - sx] = fr[i][ya:yb, xa:xb]
    strip.paste(Image.fromarray(c.astype(np.uint8)).resize((SZ, SZ), Image.LANCZOS), (k * SZ, 0))
out = 'art/incoming/luckypx/vfx/glow_%s' % name; os.makedirs(out, exist_ok=True)
strip.save(out + '/strip.jpg', quality=92)
# the game draws strip.png (colour at full strength, alpha from brightness: keeps deep colours on bright grass) and then
# strip.jpg again as added light at 35 % (the glow)
st = np.asarray(strip).astype(np.float32); mx = st.max(2, keepdims=True) / 255.0
col = np.where(mx > 0.01, st / np.maximum(mx, 1e-3), 0); al = np.clip(mx * 1.6, 0, 1)
Image.fromarray(np.dstack([np.clip(col, 0, 255), al * 255]).astype(np.uint8)).save(out + '/strip.png', optimize=True)
# look: 8 frames over the game's grass, added as light (what the game does)
bg = np.zeros((SZ, SZ * 8, 3), np.float32) + np.array([70, 140, 60], np.float32)
st = np.asarray(strip).astype(np.float32)
for k in range(8):
    j = round(k * (NF - 1) / 7); bg[:, k * SZ:(k + 1) * SZ] = np.clip(bg[:, k * SZ:(k + 1) * SZ] + st[:, j * SZ:(j + 1) * SZ], 0, 255)
Image.fromarray(bg.astype(np.uint8)).save(out + '/look.png')
print(name, 'frames %d-%d of %d' % (a, b, len(fr)), '->', NF, 'x', SZ, '| EDGE-TOUCH in source' if edge else '| clean')
