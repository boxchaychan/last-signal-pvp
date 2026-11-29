# 3D-looking GLOW effects (owner 2026-11-29 "เอาสกิล 3D ... มันเหมือนภาพ ไม่เหมือนสกิลเลย"): a GIF / video of an effect on black
# (Gemini, Flow) -> one strip for the 2D look of luckypx.html, kept ON BLACK: the game draws it with additive blending
# ('lighter'), so black adds nothing and soft glow, embers and light trails stay soft. Free.
#   python tools/art/luckypx_glowfx.py <clip.gif|mp4> <name> [frames 24] [size 192] [soft]
# SOLID BODIES (owner 2026-11-29 "ตอนเจนใน gemini ก็ดูสวยดี มาในนี้ทำไมกลับไปดูเด็กน้อยอีก"): strip.png keeps the DARK parts of the
# effect (rock fists, black smoke, crows, ink outlines) solid: the Gemini background is pure black (0-1) while the dark art is
# 25-60, so alpha = smoothstep(brightness, 8, 46) (or the glow alpha where that is higher). The old 'alpha from brightness' made
# every dark part see-through and left only soft glow = the childish look. 'soft' as the 5th argument = the old cut.
# Crops to the box that holds the bright part in ALL frames (square, centred, so it does not jump), lifts the black floor
# (compression noise), samples N frames over the part where something shows, writes
# art/incoming/luckypx/vfx/glow_<name>/strip.jpg + look.png; tools/art/luckypx_pack2d.py takes it into the game as name 'glow_<name>'.
import sys, os, subprocess, numpy as np
from PIL import Image, ImageSequence, ImageFile, ImageDraw
ImageFile.LOAD_TRUNCATED_IMAGES = True
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
src, name = sys.argv[1], sys.argv[2]; NF = int(sys.argv[3]) if len(sys.argv) > 3 else 24; SZ = int(sys.argv[4]) if len(sys.argv) > 4 else 192
SOFT = len(sys.argv) > 5 and sys.argv[5] == 'soft'
if src.lower().endswith('.gif'):
    fr = [np.asarray(f.convert('RGB')).astype(np.float32) for f in ImageSequence.Iterator(Image.open(src))]
else:
    pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src], capture_output=True, text=True, check=True).stdout.strip().split(',')
    W, H = int(pr[0]), int(pr[1]); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    fr = [f.astype(np.float32) for f in np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)]
FLOOR = 14   # the black floor (compression noise) is lifted for the added-light layer and for finding the effect, not for the solid body
lift = lambda f: np.clip((f - FLOOR) * (255 / (255 - FLOOR)), 0, 255)
lit = [lift(f).max(2) > 40 for f in fr]
on = [i for i, m in enumerate(lit) if m.sum() > 30]
if not on: sys.exit('nothing bright in ' + src)
a, b = max(0, on[0] - 1), min(len(fr) - 1, on[-1] + 1)
# a mark that never moves near the frame edge (a corner logo / watermark, lit in 85 % of the frames) is taken out of every frame
static = np.mean([l for l in lit], 0) >= 0.85
Hh, Ww = static.shape; edge_zone = np.zeros_like(static); bz = max(20, int(min(Hh, Ww) * 0.12))
edge_zone[:bz] = edge_zone[-bz:] = True; edge_zone[:, :bz] = edge_zone[:, -bz:] = True
static &= edge_zone   # only near the frame edge: the effect itself may glow in the centre all the time
if static.any():
    sm = np.repeat(static[..., None], 3, 2); fr = [np.where(sm, 0, f) for f in fr]; lit = [l & ~static for l in lit]
    print('   static mark removed:', int(static.sum()), 'px')
# crop on where the effect mostly is: pixels lit in 2+ frames, 1st-99th percentile (stray sparks at the edge do not count)
# owner "สกิลดูสวยแต่ไม่เต็ม": the crop holds the WHOLE effect (every pixel lit in 2+ frames), so nothing is cut off
cnt = np.sum([lit[i] for i in range(a, b + 1)], 0); ys, xs = np.where(cnt >= 2)
if len(ys) < 50: ys, xs = np.where(cnt >= 1)
m = cnt >= 1
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
s = int(max(y1 - y0, x1 - x0) * 1.06)
cy, cx = (y0 + y1) // 2, (x0 + x1) // 2; H, W = fr[0].shape[:2]
edge = bool(m[:2].any() or m[-2:].any() or m[:, :2].any() or m[:, -2:].any())
idx = np.linspace(a, b, NF).round().astype(int)
# lines that run off the source frame end in a straight cut: fade every source frame out over its outer 15 %
yy0, xx0 = np.mgrid[0:H, 0:W]; dd = np.minimum(np.minimum(xx0, W - 1 - xx0), np.minimum(yy0, H - 1 - yy0)) / (min(H, W) * 0.15)
efade = np.clip(dd, 0, 1); efade = (efade * efade * (3 - 2 * efade))[..., None]
fr = [f * efade for f in fr]
strip = Image.new('RGB', (SZ * NF, SZ), (0, 0, 0))
for k, i in enumerate(idx):
    c = np.zeros((s, s, 3), np.float32); sy, sx = cy - s // 2, cx - s // 2
    ya, xa = max(0, sy), max(0, sx); yb, xb = min(H, sy + s), min(W, sx + s)
    c[ya - sy:yb - sy, xa - sx:xb - sx] = fr[i][ya:yb, xa:xb]
    strip.paste(Image.fromarray(c.astype(np.uint8)).resize((SZ, SZ), Image.LANCZOS), (k * SZ, 0))
out = 'art/incoming/luckypx/vfx/glow_%s' % name; os.makedirs(out, exist_ok=True)
# soft rim (owner 2026-11-29 "อย่าให้มันดูเหลี่ยม"): the outer 14 % of the square fades (corners a little more), the effect inside stays whole
yy, xx = np.mgrid[0:SZ, 0:SZ]; rr = np.hypot((xx - SZ / 2 + 0.5) / (SZ / 2), (yy - SZ / 2 + 0.5) / (SZ / 2))
rr = np.maximum(np.abs(xx - SZ / 2 + 0.5), np.abs(yy - SZ / 2 + 0.5)) / (SZ / 2) * 0.6 + rr * 0.4   # a rounded square: only the rim and corners fade
fade = np.clip((1.0 - rr) / (1.0 - 0.86), 0, 1); fade = fade * fade * (3 - 2 * fade)
st0 = np.asarray(strip).astype(np.float32)
for k in range(NF): st0[:, k * SZ:(k + 1) * SZ] *= fade[..., None]
raw = np.clip(st0, 0, 255)                                  # un-lifted: the dark parts are still there
# owner 2026-11-29 "กรอบควันออกเลย เอาแต่ตรงกลางไว้ มันดูไม่สวยเป็นกรอบ": Gemini draws manga speed lines / smoke over the whole frame,
# which shows as a grey box round the effect. GREY parts (low colour) are kept only in the middle (full inside 0.36 of the
# radius, gone by 0.6); everything fades on a circle from 0.72 to 0.97, so no square edge is ever left
if not SOFT:
    rn = np.hypot(xx - SZ / 2 + 0.5, yy - SZ / 2 + 0.5) / (SZ / 2)
    sm = lambda v, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((v - lo) / (hi - lo), 0, 1))
    mxc, mnc = raw.max(2), raw.min(2); sat = (mxc - mnc) / np.maximum(mxc, 1)
    grey = sm(-sat, -0.22, -0.10)                                  # 1 for grey / white, 0 for coloured
    keep = np.tile(sm(-rn, -0.60, -0.36), (1, NF)); circ = np.tile(sm(-rn, -0.97, -0.72), (1, NF))
    raw = raw * ((1 - grey * (1 - keep)) * circ)[..., None]
strip = Image.fromarray(lift(raw).astype(np.uint8))
strip.save(out + '/strip.jpg', quality=92)
# the game draws strip.png (colour at full strength, alpha from brightness: keeps deep colours on bright grass) and then
# strip.jpg again as added light at 35 % (the glow)
st = np.asarray(strip).astype(np.float32); mx = st.max(2, keepdims=True) / 255.0
al = np.clip(mx * 1.6, 0, 1); col = np.where(al > 0.01, st / np.maximum(al, 1e-3), 0)   # glow: lifted colour, alpha from brightness
if not SOFT:   # solid body: dark-but-not-black art stays opaque; its colour is the raw colour un-mixed from the black background
    from PIL import ImageFilter
    lum = np.asarray(Image.fromarray(raw.mean(2).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)   # GIF dither specks do not flicker
    t = np.clip((lum - 8) / (46 - 8), 0, 1); sol = (t * t * (3 - 2 * t))[..., None]
    rc = np.clip((0.97 - np.hypot(xx - SZ / 2 + 0.5, yy - SZ / 2 + 0.5) / (SZ / 2)) / 0.25, 0, 1); rc = rc * rc * (3 - 2 * rc)   # the solid part fades on a CIRCLE: dark smoke / speed lines never show the square
    sol = sol * np.tile(rc, (1, NF))[..., None]
    body = sol > al; al = np.maximum(al, sol); col = np.where(body, raw / np.maximum(al, 1e-3), col)
Image.fromarray(np.dstack([np.clip(col, 0, 255), al * 255]).astype(np.uint8)).save(out + '/strip.png', optimize=True)
# look: 8 frames over the game's grass, added as light (what the game does)
bg = np.zeros((SZ, SZ * 8, 3), np.float32) + np.array([70, 140, 60], np.float32)
st = np.asarray(strip).astype(np.float32)
for k in range(8):
    j = round(k * (NF - 1) / 7); bg[:, k * SZ:(k + 1) * SZ] = np.clip(bg[:, k * SZ:(k + 1) * SZ] + st[:, j * SZ:(j + 1) * SZ], 0, 255)
Image.fromarray(bg.astype(np.uint8)).save(out + '/look.png')
touch = [int(k) for k, i in enumerate(idx) if (lambda q: q[:2].any() or q[-2:].any() or q[:, :2].any() or q[:, -2:].any())(lit[i])]
spill = np.mean([(lit[i][:max(2, H // 10)].sum() + lit[i][-max(2, H // 10):].sum() + lit[i][:, :max(2, W // 10)].sum() + lit[i][:, -max(2, W // 10):].sum()) / max(1, lit[i].sum()) for i in idx if lit[i].sum() > 50] or [0])
print(name, 'frames %d-%d of %d' % (a, b, len(fr)), '->', NF, 'x', SZ, '| frames touching the source edge: %d of %d, effect in the outer 10 %%: %.1f %%' % (len(touch), NF, spill * 100),
      '(faded by the cutter; above ~15 %% redo it with the FRAME LOCK prompt)' if spill > 0.15 else '')
