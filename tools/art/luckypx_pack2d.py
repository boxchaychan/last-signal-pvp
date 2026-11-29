# 2D look of luckypx.html (owner 2026-11-29: "เปลี่ยนเป็น 2D ... เหมือน lucky defense", rules our own). Free, no generation:
#   python tools/art/luckypx_pack2d.py
# - units = the owner's OWN 26 smooth chibi pictures (art/incoming/luckypx/cut/, cut from the owner's 35-unit sheet), trimmed,
#   foot point measured, one scale for all so the sizes stay as the owner drew them (a typical unit ~54 design px tall);
#   all face left in the pictures (FACE would list any that do not);
# - monsters = the painted cute monsters of art/horde/mobs (read in place: walk row, 4 frames, all face left), body height
#   measured on the walk frames, scaled to a height by role: zone 1 / 2 / 3 = 30 / 34 / 38, elites 52, bosses 90;
# - writes art/luckypx/2d/u_<name>.png + art/luckypx/pack2d.json (the zones / elites / bosses per map live in luckypx/data.js).
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
OUT = 'art/luckypx/2d'; os.makedirs(OUT, exist_ok=True)
U = json.load(open('art/incoming/luckypx/units.json', encoding='utf-8'))
FACE = {}   # all 26 face LEFT in the owner's pictures (the shark too: an earlier note said right, that was wrong)
UNIT_H = 46   # owner 2026-11-29 "ตัวกลับมาใหญ่อีกแล้ว": was 54, the pixel look is 48
pack = {'units': {}, 'mobs': {}}
hs = {}
for k in U:
    if k.startswith('_'): continue
    im = Image.open('art/incoming/luckypx/cut_whole/%s.png' % k).convert('RGBA')   
    bb = im.getbbox(); im = im.crop((max(0, bb[0] - 2), max(0, bb[1] - 2), min(im.width, bb[2] + 2), min(im.height, bb[3] + 2)))
    a = im.split()[3].load(); w, h = im.size
    bot = max(y for y in range(h) for x in range(w) if a[x, y] > 128)
    cols = [x for y in range(int(bot - h * 0.22), bot + 1) for x in range(w) if a[x, y] > 128]
    fx = round(sum(cols) / len(cols))
    im.save('%s/u_%s.png' % (OUT, k), optimize=True)
    hs[k] = h
    pack['units'][k] = {'w': w, 'h': h, 'fx': fx, 'fy': bot, 'face': FACE.get(k, 'L')}
med = sorted(hs.values())[len(hs) // 2]
for k in pack['units']: pack['units'][k]['sc'] = round(UNIT_H / med, 4)
# 2D attack sheets cut by tools/art/luckypx_cut2d.py (Codex, owner "ทำท่าโจมตีแบบพิคเซล", "ให้ codex ทำให้"); frames.json
# may list the frames to play per unit ("1-16" by default); a sheet with unresolved problems is left out (the picture is used)
CJ, FJ = 'art/incoming/luckypx/codex2d/cut.json', 'art/incoming/luckypx/codex2d/frames.json'
cut = json.load(open(CJ, encoding='utf-8')) if os.path.exists(CJ) else {}
fr = json.load(open(FJ, encoding='utf-8')) if os.path.exists(FJ) else {}
def frames_list(s):
    out = []
    for part in s.split(','):
        a, _, b = part.partition('-'); out += list(range(int(a), int(b or a) + 1))
    return out
for k, c in cut.items():
    if k not in pack['units'] or not os.path.exists('%s/a_%s.png' % (OUT, k)): continue
    if c['bad'] and k not in fr: print('skip', k, '(problems, no frames.json entry):', c['bad']); continue
    U2 = pack['units'][k]
    pack['units'][k]['atk'] = {'img': '%s/a_%s.png' % (OUT, k), 'cell': c['cell'], 'fx': c['fx'], 'fy': c['fy'],
                               'sc': round(U2['h'] * U2['sc'] / c['body'], 4), 'f': frames_list(fr.get(k, '1-16'))}

# 2D SKILL moves (GPT desktop chat, owner 2026-11-29 "อยากให้มีสกิลออกจากตัวละคร"): sheets cut by luckypx_cut2d.py as skill_<unit>;
# a jump may lift the feet (that check is ignored here), a frame touching the cell edge keeps the sheet out unless frames.json lists it
for k, c in cut.items():
    if not k.startswith('skill_'): continue
    u = k[6:]
    if u not in pack['units'] or not os.path.exists('%s/a_%s.png' % (OUT, k)): continue
    edge = [b for b in c['bad'] if 'edge' in b[1]]
    if edge and k not in fr: print('skip', k, '(touches the cell edge):', edge); continue
    U2 = pack['units'][u]
    U2['skl'] = {'img': '%s/a_%s.png' % (OUT, k), 'cell': c['cell'], 'fx': c['fx'], 'fy': c['fy'],
                 'sc': round(U2['h'] * U2['sc'] / c['body'], 4), 'f': frames_list(fr.get(k, '1-16'))}

MOBS = {  # name -> display height
    # map 1 (meadow / forest)
    'mob_meadow_larva': 30, 'mob_meadow_beetle': 30, 'mob_meadow_hopper': 30, 'mob_meadow_fuzzfly': 30, 'mob_vale_bee': 30, 'mob_vale_frog': 30,
    'mob_vale_cap': 30, 'mob_forest_bristleback_hedgehog': 30,
    'mob_forest_acorn_squirrel': 34, 'mob_forest_coilfang': 34, 'mob_forest_tusker_boar': 34, 'mob_forest_ringtail': 34, 'mob_forest_gapebloom': 34,
    'mob_forest_tusklet': 34, 'mob_forest_mask_goblin': 34, 'mob_forest_mistail_fox': 34,
    'mob_forest_spotted_stalker': 38, 'mob_forest_thornpaw_cat': 38, 'mob_forest_greymane_wolf': 38, 'mob_forest_hornshell_beetle': 38,
    'mob_graveyard_shadehound': 38, 'mob_ruins_chestmaw': 38, 'mob_ruins_horned_imp': 38, 'mob_ruins_smogwraith': 38,
    'mob_forest_tusk_warrior': 52, 'mob_forest_logbound_giant': 54, 'mob_forest_barkmaiden': 54,
    'boss_vale_tiger': 86, 'boss_forest_tusk_champion': 92, 'boss_forest_blazing_serpent': 92,
    # map 2 (snow valley)
    'mob_snow_goldbristle_boar': 30, 'mob_snow_icicle_imp': 30, 'mob_snow_puff': 30, 'mob_snow_frost_pup': 30, 'mob_sky_pebble_puff': 30,
    'mob_snow_snowseal': 34, 'mob_snow_rime_stalker': 34, 'mob_sky_bigbeak': 34, 'mob_sky_needlewing_lancer': 34, 'mob_sky_puffseed': 34, 'mob_graveyard_sheetghost': 34,
    'mob_sky_crag_goat': 38, 'mob_graveyard_bone_guard': 38, 'mob_graveyard_rattlebones': 38, 'mob_ruins_lanternhead': 38, 'mob_graveyard_gravegnaw': 38,
    'mob_snow_snowhulk': 52, 'mob_snow_frost_bear': 54, 'mob_snow_glacier_titan': 56,
    'boss_snow_frostfang_alpha': 88, 'boss_sky_winged_arbiter': 92, 'boss_snow_tri_crown_wyrm': 96,
}
HI = json.load(open('art/horde/mobs/index.json', encoding='utf-8'))['mobs']
MOB_K = UNIT_H / 54   # the heights above were set against 54 px units: keep the same proportion to the units
for k, target in MOBS.items():
    target = round(target * MOB_K)
    v = HI[k]; im = Image.open(v['f']).convert('RGBA'); top, bot = 10 ** 6, 0
    for i in range(v['n']):
        bb = im.crop((i * v['w'], 0, (i + 1) * v['w'], v['h'])).getbbox()
        if bb: top = min(top, bb[1]); bot = max(bot, bb[3])
    body = max(1, min(bot, v['fy']) - top)
    pack['mobs'][k] = {'img': v['f'], 'w': v['w'], 'h': v['h'], 'fx': v['fx'], 'fy': v['fy'], 'n': v['n'], 'sc': round(target / body, 4), 'hgt': target,
                       'fly': v['fly'], 'th': v['name']}
# skill effects drawn by Google Flow (tools/art/luckypx_flow_fx.py): a 128 px strip each, played over 1.2 s in the 2D look
import glob, shutil
pack['fx'] = {}
for d in sorted(glob.glob('art/incoming/luckypx/vfx/flow_*/strip.png')):
    n = os.path.basename(os.path.dirname(d))[5:]; im = Image.open(d)
    shutil.copy(d, '%s/fx_%s.png' % (OUT, n)); pack['fx'][n] = {'img': '%s/fx_%s.png' % (OUT, n), 'sz': im.height, 'n': im.width // im.height}
# 3D glow effects (Gemini GIFs on black, tools/art/luckypx_glowfx.py): colour layer + added-light layer
for d in sorted(glob.glob('art/incoming/luckypx/vfx/glow_*/strip.png')):
    n = os.path.basename(os.path.dirname(d)); im = Image.open(d)
    shutil.copy(d, '%s/fx_%s.png' % (OUT, n)); shutil.copy(d[:-4] + '.jpg', '%s/fx_%s_add.jpg' % (OUT, n))
    pack['fx'][n] = {'img': '%s/fx_%s.png' % (OUT, n), 'add': '%s/fx_%s_add.jpg' % (OUT, n), 'sz': im.height, 'n': im.width // im.height}
# which skills use a 3D glow effect instead of the Flow one (owner 2026-11-29 "เอาสกิล 3D")
# owner 2026-11-29 picked the brutal cartoon style ("แบบการ์ตูนโหด"): every skill with a glow_<skill> folder plays it
pack['fxswap'] = {'whitetiger_moon': 'glow_moon_brutal'}
for n in list(pack['fx']):
    if n.startswith('glow_') and n[5:] in pack['fx']: pack['fxswap'][n[5:]] = n
pack['fxswap']['crow_murder'] = 'glow_crow_murder_v2'
for n in list(pack['fx']):
    # the 6 ultimates (brutal Gemini, redone with the frame-lock rules; rhino v2 was muddier: v1 kept) and the normal-attack hits
    # hit_<unit> / hit_crit / hit_kill / hit_bosshit / hit_gold (Google Flow, owner 2026-11-29)
    if n.startswith('glow_ult_') or n.startswith('glow_hit_'): pack['fxswap'][n[5:]] = n
pack['tiles'] = [n for n in ['tile_stone', 'tile_snowwood', 'tiles16_stone', 'tiles16_snow'] if os.path.exists('%s/%s.png' % (OUT, n))]   # cell tiles that exist
json.dump(pack, open('art/luckypx/pack2d.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('units', len(pack['units']), 'median h', med, 'mobs', len(pack['mobs']))
