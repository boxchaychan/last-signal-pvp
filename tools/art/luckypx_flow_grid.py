# Start pictures for Google Flow clips of the 2D attack moves (owner 2026-11-29 "google flow ... เอาไปใช้ให้หมด ทำไงก็ได้ให้มันได้
# หลายๆอัน"): SIX characters in one 16:9 picture (3 x 2 boxes on flat magenta), so one 8 s clip animates six attack moves. Free.
#   python tools/art/luckypx_flow_grid.py
# Writes art/incoming/luckypx/flow/grid_<A..E>.png (1280 x 720, used as Flow's start AND end frame) and layout.json (box, foot
# point and scale of every character, for the cutter). Characters face the way the owner drew them (left; the shark right) and
# stand at the far side of their box so the strike has room.
import json, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
OUT = 'art/incoming/luckypx/flow'; os.makedirs(OUT, exist_ok=True)
P2 = json.load(open('art/luckypx/pack2d.json', encoding='utf-8'))['units']
GROUPS = {
    'A': ['rabbit', 'fox', 'otter', 'hedgehog', 'raccoon', 'deer'],
    'B': ['boar', 'owl', 'gecko', 'crow', 'snowleopard', 'crab'],
    'C': ['eagle', 'mantis', 'panda', 'shark', 'bear', 'rhino'],
    'D': ['whitetiger', 'fennec', 'dragon', 'phoenix', 'monkey', 'elephant'],
    'E': ['kitsune', 'turtle'],
}
W, H, CW, CH = 1280, 720, 1280 / 3, 360
UNIT_H = 238            # the median unit is this tall in the clip (feet to head top, weapon included)
med = sorted(u['h'] for u in P2.values())[len(P2) // 2]
layout = {}
for gk, names in GROUPS.items():
    im = Image.new('RGB', (W, H), (255, 0, 255)); d = ImageDraw.Draw(im)
    for i in (1, 2): d.line([(round(CW * i), 0), (round(CW * i), H)], fill=(255, 255, 255), width=3)
    d.line([(0, CH), (W, CH)], fill=(255, 255, 255), width=3)
    for j, k in enumerate(names):
        cx0, cy0 = (j % 3) * CW, (j // 3) * CH
        u = P2[k]; pic = Image.open('art/luckypx/2d/u_%s.png' % k).convert('RGBA')
        s = UNIT_H / med; pw, ph = round(pic.width * s), round(pic.height * s); pic = pic.resize((pw, ph), Image.LANCZOS)
        footx = cx0 + (CW * 0.66 if u['face'] == 'L' else CW * 0.34); footy = cy0 + CH - 22
        x, y = round(footx - u['fx'] * s), round(footy - u['fy'] * s)
        im.paste(pic, (x, y), pic)
        layout[k] = {'grid': gk, 'box': [round(cx0), round(cy0), round(CW), CH], 'foot': [round(footx), round(footy)], 'scale': round(s, 4), 'face': u['face']}
    im.save('%s/grid_%s.png' % (OUT, gk))
json.dump(layout, open('%s/layout.json' % OUT, 'w', encoding='utf-8'), indent=1)
print('grids', list(GROUPS), 'unit height', UNIT_H)
