# All finished unit sheets playing side by side in one GIF (art/incoming/luckypx/gpt/<name>/sheet_punch.png, also codex1/<name>_attack.png once keyed)
#   python tools/art/luckypx_roster_gif.py [out.gif] [scale 3] [names a,b,c (default: all)]
import sys, glob, os
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else 'art/incoming/luckypx/roster.gif'; S = int(sys.argv[2]) if len(sys.argv) > 2 else 3
sheets = sorted(glob.glob('art/incoming/luckypx/gpt/*/sheet_punch.png')) + sorted(glob.glob('art/incoming/luckypx/codex1/out/*/sheet_punch.png'))
if len(sys.argv) > 3:
    want = sys.argv[3].split(','); by = {os.path.basename(os.path.dirname(f)): f for f in sheets}; sheets = [by[n] for n in want if n in by]
n = len(sheets); cols = min(n, 6); rows = (n + cols - 1) // cols
frames = []
ims = [Image.open(f).convert('RGBA') for f in sheets]
for i in range(16):
    fr = Image.new('RGB', (cols * 64 * S, rows * 64 * S), (40, 70, 52))
    r, c = divmod(i, 4)
    for k, im in enumerate(ims):
        t = im.crop((c * 64, r * 64, c * 64 + 64, r * 64 + 64)).resize((64 * S, 64 * S), Image.NEAREST)
        y, x = divmod(k, cols); fr.paste(t, (x * 64 * S, y * 64 * S), t)
    frames.append(fr)
frames[0].save(out, save_all=True, append_images=frames[1:], duration=90, loop=0)
print(n, 'units ->', out)
