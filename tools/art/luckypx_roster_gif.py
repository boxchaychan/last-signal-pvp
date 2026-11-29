# The roster in art/incoming/luckypx/units.json playing side by side in one GIF (each unit loops its own frame list).
#   python tools/art/luckypx_roster_gif.py [out.gif] [scale 2] [names a,b,c (default: the whole roster)]
import sys, json, os
from PIL import Image, ImageDraw
B = 'art/incoming/luckypx/'
out = sys.argv[1] if len(sys.argv) > 1 else B + 'roster.gif'; S = int(sys.argv[2]) if len(sys.argv) > 2 else 2
U = json.load(open(B + 'units.json', encoding='utf-8'))
names = sys.argv[3].split(',') if len(sys.argv) > 3 else [k for k in U if not k.startswith('_')]
OW, OH = 112, 76
def frames(spec):
    r = []
    for part in spec.split(','):
        a, _, b = part.partition('-'); r += list(range(int(a), int(b or a) + 1))
    return r
units = []
for n in names:
    u = U[n]; im = Image.open(B + u['sheet']).convert('RGBA')
    cells = [im.crop(((i - 1) % 4 * OW, (i - 1) // 4 * OH, (i - 1) % 4 * OW + OW, (i - 1) // 4 * OH + OH)).resize((OW * S, OH * S), Image.NEAREST) for i in frames(u['frames'])]
    units.append((n, u['tier'], cells))
cols = min(len(units), 6); rows = (len(units) + cols - 1) // cols
TC = {'common': (170, 170, 170), 'rare': (90, 160, 255), 'epic': (190, 110, 255), 'legendary': (255, 190, 60), 'mythic': (255, 80, 80)}
gif = []
for t in range(48):
    fr = Image.new('RGB', (cols * OW * S, rows * OH * S), (40, 70, 52)); d = ImageDraw.Draw(fr)
    for k, (n, tier, cells) in enumerate(units):
        y, x = divmod(k, cols); c = cells[t % len(cells)]; fr.paste(c, (x * OW * S, y * OH * S), c)
        d.text((x * OW * S + 4, y * OH * S + 2), n, fill=TC.get(tier, (255, 255, 255)))
    gif.append(fr)
gif[0].save(out, save_all=True, append_images=gif[1:], duration=90, loop=0)
print(len(units), 'units ->', out)
