# GPT move sheet (4 x 4 cells of 64 px on flat green) -> transparent sheet, punched sheet, preview GIF.
#   python tools/art/luckypx_sheet.py <sheet.png> <out_dir> [cell 64] [ms 90] [cells per side 4]
# A big raw GPT picture (e.g. 1254 x 1254) is shrunk to cells x 64 first.
# Free. Green off by colour key, green spill on the edges pulled back to grey, then pixel_punch (original kept).
import sys, os, subprocess, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; C = int(sys.argv[3]) if len(sys.argv) > 3 else 64; MS = int(sys.argv[4]) if len(sys.argv) > 4 else 90
os.makedirs(out, exist_ok=True)
im = Image.open(src).convert('RGB')
GR = int(sys.argv[5]) if len(sys.argv) > 5 else 4   # cells per side
if im.width != GR * C: im = im.resize((GR * C, GR * C), Image.BOX)   # raw image-gen picture (e.g. 1254 px) -> true 64 px cells
a = np.asarray(im).astype(int)
mx = np.maximum(a[..., 0], a[..., 2])
key = (a[..., 1] > 150) & (a[..., 1] - mx > 70)
near = key | np.roll(key, 1, 0) | np.roll(key, -1, 0) | np.roll(key, 1, 1) | np.roll(key, -1, 1)
near = near | np.roll(near, 1, 0) | np.roll(near, -1, 0) | np.roll(near, 1, 1) | np.roll(near, -1, 1)   # 2 px from the background
spill = ~key & ((a[..., 1] - mx > 25) | (near & (a[..., 1] - mx > 8)))
a[..., 1] = np.where(spill, mx, a[..., 1])
rgba = np.dstack([a, np.where(key, 0, 255)]).astype(np.uint8)
cut = os.path.join(out, 'sheet_cut.png'); Image.fromarray(rgba).save(cut)
pun = os.path.join(out, 'sheet_punch.png')
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'pixel_punch.py'), cut, pun, '1.0', '24'], check=True)
P = np.asarray(Image.open(pun)); R, K = rgba.shape[0] // C, rgba.shape[1] // C
S = 4; frames = []
for i in range(R * K):
    r, c = divmod(i, K); fr = Image.new('RGB', (C * S, C * S), (34, 40, 52))
    t = Image.fromarray(P[r * C:(r + 1) * C, c * C:(c + 1) * C]).resize((C * S, C * S), Image.NEAREST); fr.paste(t, (0, 0), t)
    frames.append(fr)
frames[0].save(os.path.join(out, 'preview.gif'), save_all=True, append_images=frames[1:], duration=MS, loop=0)
feet = [int(np.where(rgba[r*C:(r+1)*C, c*C:(c+1)*C, 3].any(1))[0].max()) for r in range(R) for c in range(K)]
print('ok', R * K, 'frames, feet y', feet)
