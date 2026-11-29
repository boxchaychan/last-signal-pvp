# Packs the art of luckypx.html "ศึกสัตว์นำโชค" into art/luckypx/ (free, no generation):
#   python tools/art/luckypx_pack.py
# - units: the 26 checked sheets from art/incoming/luckypx/units.json -> art/luckypx/u_<name>.png (4 x 4 frames of 112 x 76),
#   with the foot point and body box measured on the idle frames;
# - monsters: art/action/mobs sheets (walk + death rows, 6 frames, facing right) shrunk to the units' pixel size
#   (premultiplied box filter, hard alpha), then tools/art/pixel_punch.py -> art/luckypx/m_<name>.png; normal monsters are
#   26-38 px tall (a unit is ~48), elites ~46, bosses ~80;
# - effects: the pvfx effects the skills use (art/pvfx, read in place) + the 6 ChatGPT ultimate strips copied to
#   art/luckypx/fx_<name>.png;
# - everything is listed in art/luckypx/pack.json for the page.
import json, os, subprocess, sys, shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
OUT = 'art/luckypx'
os.makedirs(OUT, exist_ok=True)
U = json.load(open('art/incoming/luckypx/units.json', encoding='utf-8'))
FW, FH = 112, 76


def frames_list(s):
    out = []
    for part in s.split(','):
        if '-' in part:
            a, b = part.split('-'); out += list(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return out


def cell(im, n):  # 1-based frame of a 4 x 4 sheet
    r, c = (n - 1) // 4, (n - 1) % 4
    return im.crop((c * FW, r * FH, c * FW + FW, r * FH + FH))


pack = {'units': {}, 'mobs': {}, 'fx': {}}
for k, v in U.items():
    if k.startswith('_'):
        continue
    src = 'art/incoming/luckypx/' + v['sheet']
    im = Image.open(src).convert('RGBA')
    dst = '%s/u_%s.png' % (OUT, k)
    im.save(dst)
    fl = frames_list(v['frames'])
    idle = [n for n in fl if n <= 3] or fl[:1]
    foot, x0, x1, top = 0, 999, 0, 999
    cols = {}
    for n in idle:
        f = cell(im, n); bb = f.getbbox()
        foot = max(foot, bb[3]); top = min(top, bb[1])
        px = f.load()
        for y in range(max(0, bb[3] - 18), bb[3]):  # legs / lower body: the body centre without the weapon
            for x in range(FW):
                if px[x, y][3] > 0:
                    cols[x] = cols.get(x, 0) + 1
    tot = sum(cols.values()) or 1
    cx = round(sum(x * c for x, c in cols.items()) / tot)
    pack['units'][k] = {'tier': v['tier'], 'weapon': v['weapon'], 'f': fl, 'fx': cx, 'fy': foot, 'top': top}

# monsters: name -> (target body height, role)
MOBS = {
    # zone 1 (waves 1-9)
    'shroom': (26, 'n'), 'scarab': (24, 'n'), 'kappa': (28, 'n'), 'paper_doll': (28, 'n'), 'kasa_obake': (28, 'n'),
    'khamot': (26, 'n'), 'monkey': (28, 'n'), 'wisp': (28, 'n'),
    # zone 2 (waves 11-19)
    'skeleton': (32, 'n'), 'wolf': (30, 'n'), 'goblin_archer': (31, 'n'), 'mummy': (32, 'n'), 'jiangshi': (33, 'n'),
    'nekomata': (31, 'n'), 'ice_wraith': (31, 'n'), 'dwarf_berserker': (31, 'n'),
    # zone 3 (waves 21-29)
    'fox_spirit': (34, 'n'), 'cobra_priest': (35, 'n'), 'jackal_warrior': (36, 'n'), 'draugr': (36, 'n'),
    'frost_wolf': (34, 'n'), 'krahang': (36, 'n'), 'tengu': (35, 'n'), 'terracotta_archer': (35, 'n'),
    # elites
    'boar_guard': (46, 'e'), 'sand_scorpion': (40, 'e'), 'toad_demon': (46, 'e'), 'oni': (48, 'e'), 'golem': (46, 'e'),
    # bosses
    'boss_treant': (80, 'b'), 'boss_nian': (78, 'b'), 'boss_jotun': (84, 'b'), 'boss_sphinx': (76, 'b'),
    # map 2 (snow valley): name -> (height, role, source sheet when it differs)
    'rokurokubi': (35, 'n'), 'troll': (50, 'e'), 'ice_golem': (48, 'e'), 'ice_golem_boss': (78, 'b', 'ice_golem'), 'boss_orochi': (84, 'b'),
}
MI = json.load(open('art/action/mobs/index.json', encoding='utf-8'))
tmp = OUT + '/_tmp_mob.png'
for k, spec in MOBS.items():
    target, role = spec[0], spec[1]; src = spec[2] if len(spec) > 2 else k
    v = MI[src]
    s = target / v['size']
    im = Image.open('art/action/mobs/%s.png' % src).convert('RGBA')
    w, h = v['w'], v['h']
    nw, nh = max(1, round(w * s)), max(1, round(h * s))
    rows = [v['rows']['walk'], v['rows']['death']]
    sheet = Image.new('RGBA', (nw * v['n'], nh * len(rows)), (0, 0, 0, 0))
    for ri, r in enumerate(rows):
        for i in range(v['n']):
            f = im.crop((i * w, r * h, i * w + w, r * h + h))
            g = f.convert('RGBa').resize((nw, nh), Image.BOX).convert('RGBA')
            px = g.load()
            for y in range(nh):
                for x in range(nw):
                    p = px[x, y]
                    px[x, y] = (p[0], p[1], p[2], 255) if p[3] >= 120 else (0, 0, 0, 0)
            sheet.alpha_composite(g, (i * nw, ri * nh))
    sheet.save(tmp)
    dst = '%s/m_%s.png' % (OUT, k)
    subprocess.run([sys.executable, 'tools/art/pixel_punch.py', tmp, dst, '0.8', '20'], check=True)
    pack['mobs'][k] = {'w': nw, 'h': nh, 'n': v['n'], 'fx': round(v['fx'] * s), 'fy': round(v['fy'] * s), 'hgt': target, 'role': role}
os.remove(tmp)

# effects
FX = json.load(open('art/incoming/luckypx/skills_fx.json', encoding='utf-8'))
# Gemini meteor (owner's landscape GIF, 30 frames): falls for 8 frames, flash on frame 8, ground ring centre at (48, 70)
NEWFX = {'meteor_gemini': {'ms': 50, 'px': 48, 'py': 70, 'hit': 8}}
used = set()
for k, sk in FX.items():
    if k.startswith('_'):
        continue
    for name, ref in sk.items():
        ref = ref.split(' ')[0]
        if ref.startswith('pvfx:'):
            used.add(ref[5:])
        elif ref.startswith('new:'):
            n = ref[4:]
            shutil.copy('art/incoming/luckypx/vfx/%s/strip.png' % n, '%s/fx_%s.png' % (OUT, n))
            nf = json.load(open('art/incoming/luckypx/vfx/%s/vfx.json' % n))['frames']
            o = NEWFX.get(n, {})   # pivot = the ground point in the 96 px frame, hit = the frame where the damage lands
            pack['fx']['new:' + n] = {'img': '%s/fx_%s.png' % (OUT, n), 'w': 96, 'h': 96, 'px': o.get('px', 48), 'py': o.get('py', 66),
                                      'r': [[i * 96, 0] for i in range(nf)], 'ms': o.get('ms', 70), 'hit': o.get('hit', 3)}
# basic hits / projectiles / statuses the game uses besides the skill table
used |= {'impacts/hit-spark', 'impacts/punch-hit', 'explosions/small-explosion', 'projectiles/ice-shard', 'projectiles/poison-dart',
         'fire/fireball-impact', 'status/stun-stars', 'status/frozen-chill', 'arcane/portal-summon', 'ui/level-up',
         'explosions/arcane-burst', 'explosions/firework-burst', 'fire/meteor-strike', 'holy/holy-smite', 'status/burning-aura',
         'nature/poison-cloud', 'lightning/lightning-strike', 'ui/coin-pickup', 'holy/shield-bubble', 'arcane/teleport-in'}
for p in sorted(used):
    m = json.load(open('art/pvfx/%s/manifest.json' % p))
    pack['fx']['pvfx:' + p] = {'img': 'art/pvfx/%s/sprite-sheet.png' % p, 'w': m['source_size'][0], 'h': m['source_size'][1],
                               'px': m['pivot'][0], 'py': m['pivot'][1],
                               'r': [[f['sheet']['x'], f['sheet']['y']] for f in m['frames']],
                               'ms': m['frames'][0]['duration']['numerator_ms'], 'loop': m['loop_mode'] == 'loop'}

json.dump(pack, open(OUT + '/pack.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('units', len(pack['units']), 'mobs', len(pack['mobs']), 'fx', len(pack['fx']))
