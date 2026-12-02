# Packs every finished PixelLab picture of the dino tribe game into atlas pages for dino.html (free, rerun any time).
#   python3 tools/art/dino_pack.py
# In : art/incoming/dino/jobs.json + raw/ (untouched originals) + chosen PVFX effect sheets (art/pvfx, CC0)
# Out: art/dino/atlas_<n>.png (2048 pages) + art/dino/sprites.json + art/dino/ground.png (8 Wang sets x 16 tiles, row = biome)
# Each sprite gets the pixel colour recipe (tools/art/pixel_punch.py, owner 2026-11-14) on ALL its frames at once (one palette, no flicker).
# Frame = [page, x, y, w, h, ox, oy]: the frame's pixels in the page and the foot point (pivot) measured from the frame's top-left.
import json, os, glob, hashlib, sys
import numpy as np
from PIL import Image
R = 'art/incoming/dino'; RAW = R + '/raw'; OUT = 'art/dino'; os.makedirs(OUT, exist_ok=True)
spec = json.load(open(R + '/jobs.json', encoding='utf-8'))
DIR8 = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
SHORT = {d: s for d, s in zip(DIR8, ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'])}
BASE = {'tower': .08, 'fe_tower': .08, 'sk_tower': .08, 'fr_tower': .08, 'totem': .05, 'fe_totem': .05, 'sk_totem': .05, 'fr_totem': .05, 'wall': .2, 'flowers_b': .5, 'fernpatch': .5, 'pebbles': .5, 'tracks': .5, 'flowers': .45, 'tarpit': .35, 'driftwood': .3, 'lily': .5}

def punch(a, S=1.0, NC=40):
    """pixel_punch.py on an RGBA array (all frames of a sprite side by side)"""
    a = a.astype(float); al = a[..., 3] > 127; rgb = a[..., :3] / 255
    mx, mn = rgb.max(2), rgb.min(2); v = mx; s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    s2 = np.clip(s * (1 + .35 * S), 0, 1); v2 = np.clip(v + S * (.18 * np.sin((v - .5) * np.pi) * (1 - v) * 1.2 - .06 * (v < .35)), 0, 1)
    v2 = np.where(v < .35, v * (1 - .22 * S), v2)
    k = np.where(s > 1e-6, s2 / np.maximum(s, 1e-6), 1)[..., None]
    out = (v[..., None] - (v[..., None] - rgb) * k); out = out * (v2 / np.maximum(v, 1e-6))[..., None]; out = np.clip(out, 0, 1)
    b = a.copy(); b[..., :3] = out * 255
    if al.sum() > 0:
        q = Image.fromarray(b.astype(np.uint8)).convert('RGB').quantize(colors=NC, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
        b[..., :3] = np.where(al[..., None], np.asarray(q).astype(float), b[..., :3])
    edge = al & ~(np.roll(al, 1, 0) & np.roll(al, -1, 0) & np.roll(al, 1, 1) & np.roll(al, -1, 1))
    glow = (rgb.max(2) > .7) & (((rgb[..., 0] > .8) & (rgb[..., 2] < .6)) | (rgb.min(2) > .68)); edge &= ~glow
    dark = b[..., :3] * .28 + np.array([12, 8, 22]) * .72
    b[..., :3] = np.where(edge[..., None], np.minimum(b[..., :3], dark), b[..., :3])
    b[..., :3] = np.where(glow[..., None], np.maximum(b[..., :3], a[..., :3]), b[..., :3])
    b[..., 3] = np.where(al, 255, 0)
    return np.clip(b, 0, 255).astype(np.uint8)

def load(p): return np.asarray(Image.open(p).convert('RGBA'))
def bbox(a):
    ys, xs = np.where(a[..., 3] > 127)
    return (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if len(xs) else None

SPR, FR, PIECES = {}, [], []   # PIECES: (array, frame index) to place
SEEN = {}
def add_frames(name, frames, pivot, do_punch=True):
    """frames: list of RGBA arrays on one canvas; returns frame indices (punch all together)"""
    if not frames: return []
    hgt = max(f.shape[0] for f in frames); strip = np.zeros((hgt, sum(f.shape[1] for f in frames), 4), np.uint8); x = 0
    for f in frames: strip[:f.shape[0], x:x + f.shape[1]] = f; x += f.shape[1]
    if do_punch: strip = punch(strip)
    out, x = [], 0
    for f in frames:
        g = strip[:f.shape[0], x:x + f.shape[1]]; x += f.shape[1]; bb = bbox(g)
        if not bb: out.append(-1); continue
        c = np.ascontiguousarray(g[bb[1]:bb[3], bb[0]:bb[2]]); key = hashlib.md5(c.tobytes()).hexdigest() + f'{pivot[0] - bb[0]},{pivot[1] - bb[1]}'
        if key in SEEN: out.append(SEEN[key]); continue
        idx = len(FR); FR.append([0, 0, 0, c.shape[1], c.shape[0], int(pivot[0] - bb[0]), int(pivot[1] - bb[1])]); PIECES.append((c, idx)); SEEN[key] = idx; out.append(idx)
    return out

def char(a):
    base = glob.glob(f"{RAW}/{a['key']}/*/rotations")
    if not base: return
    st = os.path.dirname(base[0]); rot = {d: load(f'{st}/rotations/{d}.png') for d in DIR8 if os.path.exists(f'{st}/rotations/{d}.png')}
    s = rot['south']; bb = bbox(s); piv = (s.shape[1] / 2, bb[3] - 1)
    names, frames = [], []
    for d, im in rot.items(): names.append(('stand', d, 0)); frames.append(im)
    for ad in sorted(glob.glob(f'{st}/animations/*')):
        an = os.path.basename(ad)
        for dd in sorted(glob.glob(ad + '/*')):
            d = os.path.basename(dd)
            for i, fp in enumerate(sorted(glob.glob(dd + '/*.png'))): names.append((an, d, i)); frames.append(load(fp))
    idx = add_frames(a['key'], frames, piv)
    an = {}
    for (n, d, i), k in zip(names, idx): an.setdefault(n, {}).setdefault(SHORT[d], []).append(k)
    SPR[a['key']] = {'kind': 'char', 'w': s.shape[1], 'h': s.shape[0], 'tall': int(bb[3] - bb[1]), 'anims': an}

def img(a):
    p = f"{RAW}/{a['key']}.png"
    if not os.path.exists(p): return
    im = load(p); bb = bbox(im)
    if not bb: return
    icon = a['key'].startswith('i_')
    piv = ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2) if icon else ((bb[0] + bb[2]) / 2, bb[3] - 2)
    names, frames = [('stand', 'se', 0)], [im]
    for sp in a.get('anims', []):
        fs = sorted(glob.glob(f"{RAW}/{a['key']}/{sp['name']}_*.png"))
        for i, fp in enumerate(fs[1:] if len(fs) > 1 else fs): names.append((sp['name'], 'se', i)); frames.append(load(fp))
    idx = add_frames(a['key'], frames, piv, do_punch=not icon)
    an = {}
    for (n, d, i), k in zip(names, idx): an.setdefault(n, {}).setdefault(d, []).append(k)
    SPR[a['key']] = {'kind': 'icon' if icon else 'beast', 'w': im.shape[1], 'h': im.shape[0], 'tall': int(bb[3] - bb[1]), 'long': int(bb[2] - bb[0]), 'anims': an}

def obj(a):
    p = f"{RAW}/{a['key']}.png"
    if not os.path.exists(p): return
    im = load(p); bb = bbox(im)
    if not bb: return
    hgt = bb[3] - bb[1]; base = BASE.get(a['key'], .05 if hgt > im.shape[1] * 1.1 else .2)
    piv = ((bb[0] + bb[2]) / 2, bb[3] - base * hgt)
    names, frames = [('stand', 'se', 0)], [im]
    for sp in a.get('anims', []):
        fs = sorted(glob.glob(f"{RAW}/{a['key']}/**/*.png", recursive=True))
        fs = [f for f in fs if '/animations/' in f or 'frame' in os.path.basename(f)]
        for i, fp in enumerate(fs):
            f = load(fp)
            if f.shape == im.shape: names.append(('loop', 'se', i)); frames.append(f)
    idx = add_frames(a['key'], frames, piv)
    an = {}
    for (n, d, i), k in zip(names, idx): an.setdefault(n, {}).setdefault(d, []).append(k)
    SPR[a['key']] = {'kind': 'obj', 'w': im.shape[1], 'h': im.shape[0], 'tall': int(hgt), 'long': int(bb[2] - bb[0]), 'base': round(base * hgt, 1), 'anims': an}

FX = ['impacts/hit-spark', 'impacts/ground-slam', 'impacts/rock-shatter', 'impacts/shockwave-ring', 'explosions/small-explosion', 'explosions/fire-nova',
      'fire/fireball-impact', 'fire/ground-flames', 'nature/poison-cloud', 'smoke/dust-puff', 'ui/level-up', 'holy/holy-heal', 'wind/whirlwind', 'ice/frost-nova', 'impacts/blood-splat']
def fx(nm):
    d = f'art/pvfx/{nm}'
    if not os.path.exists(d + '/manifest.json'): return
    m = json.load(open(d + '/manifest.json')); sh = load(d + '/sprite-sheet.png'); w, hh = m['source_size']; cols = sh.shape[1] // w; n = len(m['frames'])
    frames = [sh[(i // cols) * hh:(i // cols + 1) * hh, (i % cols) * w:(i % cols + 1) * w] for i in range(n)]
    dur = sum(f['duration']['numerator_ms'] / f['duration'].get('denominator', 1) for f in m['frames']) / 1000
    idx = add_frames('fx', frames, tuple(m['pivot']), do_punch=False)
    SPR['fx_' + nm.split('/')[1]] = {'kind': 'fx', 'w': w, 'h': hh, 'dur': round(dur, 3), 'anims': {'play': {'se': idx}}}

for a in spec:
    {'char': char, 'img': img, 'obj': obj}.get(a['type'], lambda a: None)(a)
for nm in FX: fx(nm)

# ---------- shelf packing into 2048 pages (tallest first)
PW = 2048; order = sorted(PIECES, key=lambda p: -p[0].shape[0]); pages = [np.zeros((PW, PW, 4), np.uint8)]; x = y = rowh = 0
for c, idx in order:
    h, w = c.shape[:2]
    if x + w + 1 > PW: x = 0; y += rowh + 1; rowh = 0
    if y + h + 1 > PW: pages.append(np.zeros((PW, PW, 4), np.uint8)); x = y = rowh = 0
    pages[-1][y:y + h, x:x + w] = c; FR[idx][0:3] = [len(pages) - 1, x, y]; x += w + 1; rowh = max(rowh, h)
for i, p in enumerate(pages):
    used = p[..., 3].any(1).nonzero()[0]; hh = int(used.max() + 1) if len(used) else 1; hh = 1 << (hh - 1).bit_length()   # crop unused rows (power of two)
    Image.fromarray(p[:hh]).save(f'{OUT}/atlas_{i}.png', optimize=True)
json.dump({'pages': len(pages), 'frames': FR, 'sprites': SPR}, open(f'{OUT}/sprites.json', 'w'), separators=(',', ':'))

# ---------- ground: 8 tilesets in biome order, each re-laid as wang index = col + 4 row
SETS = ['t_meadow', 't_jungle', 't_swamp', 't_volcano', 't_snow', 't_savanna', 't_cliff', 't_beach']
G = np.zeros((1024, 128, 4), np.uint8); G[..., 3] = 255
for si, k in enumerate(SETS):
    p, mp = f'{RAW}/{k}.png', f'{RAW}/{k}.json'
    if not (os.path.exists(p) and os.path.exists(mp)):
        G[si * 128:(si + 1) * 128, :, :3] = [[110, 150, 70], [70, 120, 60], [70, 90, 55], [60, 56, 60], [230, 236, 242], [190, 160, 80], [120, 112, 104], [220, 200, 140]][si]; continue
    sh = load(p); m = json.load(open(mp, encoding='utf-8'))
    for t in m['tileset_data']['tiles']:
        c = t['corners']; w = (c['SE'] == 'upper') + 2 * (c['SW'] == 'upper') + 4 * (c['NE'] == 'upper') + 8 * (c['NW'] == 'upper'); b = t['bounding_box']
        tile = sh[b['y']:b['y'] + 32, b['x']:b['x'] + 32]; G[si * 128 + (w // 4) * 32: si * 128 + (w // 4) * 32 + 32, (w % 4) * 32:(w % 4) * 32 + 32] = tile
Image.fromarray(G).save(f'{OUT}/ground.png')
print('sprites', len(SPR), 'frames', len(FR), 'pages', len(pages), 'ground sets', sum(os.path.exists(f'{RAW}/{k}.png') for k in SETS))
