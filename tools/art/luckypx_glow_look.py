# Look sheet of the glow skill effects (tools/art/luckypx_glowfx.py) drawn the way the 2D game draws them on its grass:
# colour layer over the ground + the added-light layer at 45 %. Free.
#   python tools/art/luckypx_glow_look.py [name ...]     -> art/incoming/luckypx/vfx/glow_look.png (all when no names)
import sys, os, glob, numpy as np
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
names = sys.argv[1:] or sorted(os.path.basename(d)[5:] for d in glob.glob('art/incoming/luckypx/vfx/glow_*') if os.path.isdir(d))
SZ, picks, S = 192, [2, 5, 8, 10, 13, 16, 20], 128
rows = []
for n in names:
    d = 'art/incoming/luckypx/vfx/glow_%s' % n
    if not os.path.exists(d + '/strip.png'): continue
    st = np.asarray(Image.open(d + '/strip.png').convert('RGBA')).astype(np.float32); add = np.asarray(Image.open(d + '/strip.jpg')).astype(np.float32)
    g = np.zeros((SZ, SZ * len(picks), 3), np.float32) + np.array([70, 140, 60], np.float32)
    for k, j in enumerate(picks):
        c = st[:, j * SZ:(j + 1) * SZ]; a = c[..., 3:] / 255
        g[:, k * SZ:(k + 1) * SZ] = np.clip(g[:, k * SZ:(k + 1) * SZ] * (1 - a) + c[..., :3] * a + add[:, j * SZ:(j + 1) * SZ] * 0.45, 0, 255)
    im = Image.fromarray(g.astype(np.uint8)).resize((S * len(picks), S)); ImageDraw.Draw(im).text((4, 4), n, fill=(255, 255, 255)); rows.append(im)
out = Image.new('RGB', (S * len(picks), S * len(rows)))
for i, r in enumerate(rows): out.paste(r, (0, i * S))
out.save('art/incoming/luckypx/vfx/glow_look.png'); print(len(rows), 'effects')
