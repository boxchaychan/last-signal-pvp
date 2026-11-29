# Samurai (chibi boy, black haori) for hoodfall.html: cut the Google Flow clips (Veo, green screen, locked camera,
# side view facing right, the start picture art/incoming/samurai/flow_start_16x9.png as first + last frame) into ONE packed sheet.
#   python tools/art/samurai_cut.py           -> art/sidegame/samurai.webp + samurai.json + art/incoming/samurai/flow/preview.gif
# - green keyed out with a soft edge + despill (same key as tools/art/archer_cut.py); Veo's own slash smear and dust are kept
# - the camera never moves, so ONE anchor for every frame: feet = the ground line of frame 0, x = frame 0's torso centre;
#   moves keep their own travel (the dash goes right, the hop goes up) relative to that anchor
# - every 2nd video frame (24 fps clip -> 12 frames a second of clip; the game plays them faster)
# - scaled so the standing body is BODY px tall x OUT_K (drawn at 1/OUT_K world size, like the Sky Huntress)
# - each move is a block of cells (at most COLS a row) with its own cell size: json rows[move] = {y, w, h, fx, fy, n, cols, src}
import json, os, subprocess
import numpy as np
from PIL import Image, ImageDraw
CLIPS = {'clip1': 'art/incoming/samurai/flow/clip1_combo_dash.mp4'}
# move -> (clip, first frame, last frame) in video frames (clip 1 read frame by frame, see docs/action-game.md)
MOVES = {
    'idle':  ('clip1', 0, 15),     # start pose, light breathing
    'atk1':  ('clip1', 16, 42),    # draws the katana, overhead downward slash
    'atk2':  ('clip1', 42, 56),    # horizontal slash, sword comes up
    'atk3':  ('clip1', 56, 84),    # diagonal forward slash, holds, sheathes into a crouch
    'skill': ('clip1', 100, 188),  # crouch -> dash right -> slash -> sheathe -> hop back -> start pose
}
# frames left out of a move. skill f122-146 = Veo's big white sword WAVE over the body (owner "เอาคลื่นออก"); the pose under it
# holds still from f126 to f152, so the dash cuts straight into the clean finished slash f148 (the game puts its own slash effect there)
SKIP = {'skill': range(122, 147)}
HIT = {'skill': 148}               # the impact frame: held longer in the preview (and in the game)
STEP, BODY, OUT_K, COLS = 2, 80, 3, 12
DST = 'art/sidegame'
def frames(path):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    w, h = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path],
                                   capture_output=True, text=True, check=True).stdout.strip().split(','))
    return np.frombuffer(p, np.uint8).reshape(-1, h, w, 3)
def key(rgb):
    r, g, b = [rgb[..., i].astype(float) for i in range(3)]
    m = np.maximum(r, b); gr = g - m
    a = np.clip(1 - (gr - 25) / 45, 0, 1)
    out = rgb.astype(float).copy(); out[..., 1] = np.minimum(g, m + 12)
    return out, a
V = {k: frames(p) for k, p in CLIPS.items()}
# anchor + scale from clip 1 frame 0 (the start picture)
_, a0 = key(V['clip1'][0]); ys = np.where((a0 > .5).sum(1) > 3)[0]; top, gy = ys.min(), ys.max()
band = a0[int(top + (gy - top) * .35):int(top + (gy - top) * .7)] > .5; cx = float(np.median(np.where(band)[1]))
S = BODY * OUT_K / (gy - top)
print('stand', gy - top, 'px, ground', gy, 'anchor x', cx, 'scale', round(S, 4))
def shrink(rgb, a):
    rgba = np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA'); sw, sh = round(im.width * S), round(im.height * S)
    pm = np.asarray(im).astype(float); pm[..., :3] *= pm[..., 3:4] / 255
    rs = np.asarray(Image.fromarray(pm.clip(0, 255).astype(np.uint8), 'RGBA').resize((sw, sh), Image.LANCZOS)).astype(float)
    al = rs[..., 3:4]; rs[..., :3] = np.where(al > 0, rs[..., :3] * 255 / np.maximum(al, 1), 0)
    return Image.fromarray(rs.clip(0, 255).astype(np.uint8), 'RGBA')
blocks, rows, y = [], {}, 0
for mv, (clip, f0, f1) in MOVES.items():
    src = [f for f in range(f0, f1 + 1, STEP) if f not in SKIP.get(mv, ())]; ims = []
    for f in src:
        rgb, a = key(V[clip][f]); a[a < .04] = 0; ims.append(shrink(rgb, a))
    # one cell box for the move: union of the frames' content around the anchor
    bb = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
    ax, ay = cx * S, gy * S
    L = min(b[0] for b in bb if b) - ax; R = max(b[2] for b in bb if b) - ax; T = min(b[1] for b in bb if b) - ay; B = max(b[3] for b in bb if b) - ay
    w, h = int(np.ceil(R - L)) + 4, int(np.ceil(B - T)) + 4; fx, fy = int(np.ceil(-L)) + 2, int(np.ceil(-T)) + 2
    cols = min(COLS, len(ims)); nr = (len(ims) + cols - 1) // cols
    rows[mv] = {'y': y, 'w': w, 'h': h, 'fx': fx, 'fy': fy, 'n': len(ims), 'cols': cols, 'src': src}
    if mv in HIT: rows[mv]['hit'] = src.index(HIT[mv])
    blocks.append((mv, ims, w, h, fx, fy, cols, y)); y += nr * h
W = max(b[2] * b[6] for b in blocks)
sheet = Image.new('RGBA', (W, y), (0, 0, 0, 0))
for mv, ims, w, h, fx, fy, cols, by in blocks:
    for i, im in enumerate(ims):
        cell = Image.new('RGBA', (w, h), (0, 0, 0, 0)); cell.paste(im, (round(fx - cx * S), round(fy - gy * S)), im)
        sheet.alpha_composite(cell, ((i % cols) * w, by + (i // cols) * h))
sheet.save(f'{DST}/samurai.webp', quality=90, method=6)
meta = {'k': OUT_K, 'step': STEP, 'body': BODY, 'rows': rows}
json.dump(meta, open(f'{DST}/samurai.json', 'w'))
print({k: {kk: v[kk] for kk in ('w', 'h', 'n')} for k, v in rows.items()}, sheet.size, os.path.getsize(f'{DST}/samurai.webp'))
# preview: idle -> atk1 -> atk2 -> atk3 -> idle -> skill -> idle on a plain stage at the stored size, 42 ms a frame (the archer's speed)
seq = [('idle', i) for i in range(rows['idle']['n'])] * 2
for mv in ('atk1', 'atk2', 'atk3'): seq += [(mv, i) for i in range(rows[mv]['n'])]
seq += [('idle', i) for i in range(rows['idle']['n'])] * 2
for i in range(rows['skill']['n']): seq += [('skill', i)] * (5 if i == rows['skill'].get('hit') else 1)
seq += [('idle', i) for i in range(rows['idle']['n'])] * 2
PL = max(r['fx'] for r in rows.values()) + 10; PR = max(r['w'] - r['fx'] for r in rows.values()) + 10
PT = max(r['fy'] for r in rows.values()) + 10; PB = max(r['h'] - r['fy'] for r in rows.values()) + 14
gif = []
for mv, i in seq:
    r = rows[mv]; st = Image.new('RGBA', (PL + PR, PT + PB), (58, 74, 96, 255)); d = ImageDraw.Draw(st)
    d.rectangle((0, PT, PL + PR, PT + PB), fill=(92, 78, 60, 255)); d.line((0, PT, PL + PR, PT), fill=(150, 128, 92, 255), width=2)
    c = sheet.crop(((i % r['cols']) * r['w'], r['y'] + (i // r['cols']) * r['h'], (i % r['cols'] + 1) * r['w'], r['y'] + (i // r['cols'] + 1) * r['h']))
    st.alpha_composite(c, (PL - r['fx'], PT - r['fy'])); d.text((6, 6), mv, fill=(255, 240, 200, 255))
    gif.append(st.convert('RGB').quantize(128, dither=Image.Dither.NONE))
gif[0].save('art/incoming/samurai/flow/preview.gif', save_all=True, append_images=gif[1:], duration=42, loop=0, disposal=1)
print('preview', len(gif), 'frames', os.path.getsize('art/incoming/samurai/flow/preview.gif'))
