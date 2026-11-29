# Contact sheet of several units' cut frames (sheet_punch.png, 4 x 4 of 112 x 76) on a dark backdrop with cell lines, for checking by eye.
#   python tools/art/luckypx_contact.py <out.png> <name> [<name> ...]
import sys, os
from PIL import Image, ImageDraw
D = {}
for base in ['art/incoming/luckypx/gpt', 'art/incoming/luckypx/codex1/out']:
    for n in os.listdir(base): D.setdefault(n, os.path.join(base, n, 'sheet_punch.png'))
out, names = sys.argv[1], sys.argv[2:]; S = 1.5
tiles = []
for n in names:
    im = Image.open(D[n]).convert('RGBA'); bg = Image.new('RGBA', im.size, (34, 40, 52, 255)); bg.alpha_composite(im)
    d = ImageDraw.Draw(bg)
    for i in range(1, 4): d.line([(i * 112, 0), (i * 112, 304)], fill=(90, 90, 110)); d.line([(0, i * 76), (448, i * 76)], fill=(90, 90, 110))
    d.text((3, 2), n, fill=(255, 255, 0)); tiles.append(bg.resize((int(448 * S), int(304 * S)), Image.NEAREST))
cols = 2; rows = (len(tiles) + 1) // 2
sheet = Image.new('RGB', (cols * tiles[0].width + 8, rows * tiles[0].height + 8 * rows), (0, 0, 0))
for i, t in enumerate(tiles): r, c = divmod(i, cols); sheet.paste(t, (c * (t.width + 8), r * (t.height + 8)))
sheet.save(out); print(out)
