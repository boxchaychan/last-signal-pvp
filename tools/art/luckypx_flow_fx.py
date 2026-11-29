# Cut a Google Flow clip of SIX skill effects (3 x 2 boxes on black, owner 2026-11-29 "google flow ... ให้มันได้หลายๆอัน") into
# one effect strip per box. Free.
#   python tools/art/luckypx_flow_fx.py <clip.mp4> <E1|E2|E3|E4> [frames 24] [size 128]
# Per box: the frames where something shows are found, sampled to N frames, written as a GIF and cut by tools/art/luckypx_vfx.py
# with the deep colour option (black keyed by brightness, saturation up, a dark cartoon edge) into
# art/incoming/luckypx/vfx/flow_<name>/strip.png + preview.gif + vfx.json; look sheet art/incoming/luckypx/vfx/flow_<clip>_look.png.
import sys, os, subprocess, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
NAMES = {   # which skill each box was asked for (top row left to right, then bottom row)
    'E1': ['deer_grove', 'owl_storm', 'gecko_spray', 'crow_murder', 'boar_charge', 'raccoon_puddle'],
    'E2': ['eagle_blizzard', 'snowleopard_pounce', 'crab_pinch', 'mantis_mirage', 'panda_cloud', 'hedgehog_spikes'],
    'E3': ['shark_wave', 'bear_quake', 'rhino_charge', 'whitetiger_moon', 'fennec_mirage', 'otter_bang'],
    'E4': ['phoenix_wings', 'monkey_clone', 'elephant_stomp', 'turtle_light', 'kitsune_flames', 'dragon_fire'],
}
CUTB = {'E3': 0.2}   # E3: Veo wrote a text label under every effect (asked for none): the bottom 20 % of those boxes is left out
clip, key = sys.argv[1], sys.argv[2]; NF = int(sys.argv[3]) if len(sys.argv) > 3 else 24; SZ = int(sys.argv[4]) if len(sys.argv) > 4 else 128
pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', clip], capture_output=True, text=True, check=True).stdout.strip().split(',')
VW, VH = int(pr[0]), int(pr[1])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, VH, VW, 3)
cw, ch, m = VW / 3, VH / 2, 8
tmp = 'art/incoming/luckypx/vfx/_tmp_box.gif'
looks = []
for i, name in enumerate(NAMES[key]):
    x0, y0 = int((i % 3) * cw) + m, int((i // 3) * ch) + m; x1, y1 = int((i % 3 + 1) * cw) - m, int((i // 3 + 1) * ch - ch * CUTB.get(key, 0)) - m
    box = V[:, y0:y1, x0:x1].astype(int)
    lit = (box.max(3) > 70).reshape(len(V), -1).sum(1)
    on = np.where(lit > 40)[0]
    if not len(on): print(name, 'nothing drawn'); continue
    a, b = max(0, on[0] - 1), min(len(V) - 1, on[-1] + 1)
    idx = np.linspace(a, b, NF).round().astype(int)
    fr = [Image.fromarray(box[j].astype(np.uint8)) for j in idx]
    fr[0].save(tmp, save_all=True, append_images=fr[1:], duration=50, loop=0)
    out = 'art/incoming/luckypx/vfx/flow_%s' % name
    r = subprocess.run([sys.executable, 'tools/art/luckypx_vfx.py', tmp, out, str(SZ), '50', 'deep'], capture_output=True, text=True)
    print(name, 'frames %d-%d of %d ->' % (a, b, len(V)), (r.stdout or r.stderr).strip().splitlines()[-1] if (r.stdout or r.stderr) else '')
    # stray grid / ground lines Veo drew: thin long pieces (wide or tall, almost empty box) are taken out of every frame
    st = np.asarray(Image.open(out + '/strip.png').convert('RGBA')).copy(); n = st.shape[1] // SZ; dropped = 0
    for j in range(n):
        f = st[:, j * SZ:(j + 1) * SZ]; m0 = f[..., 3] > 0
        body = ndimage.binary_dilation(ndimage.binary_opening(m0, structure=np.ones((4, 4))), iterations=2)
        thin = m0 & ~body; lab, k = ndimage.label(thin, structure=np.ones((3, 3)))
        for c, sl in enumerate(ndimage.find_objects(lab), 1):
            h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
            if w > 18 or h > 14: f[..., 3][lab == c] = 0; dropped += 1
    Image.fromarray(st).save(out + '/strip.png')
    if dropped: print('   ', name, 'thin lines removed:', dropped)
    s = Image.open(out + '/strip.png').convert('RGBA')
    row = Image.new('RGBA', (SZ * 8, SZ), (60, 120, 60, 255))
    for k in range(8): j = min(n - 1, round(k * (n - 1) / 7)); row.alpha_composite(s.crop((j * SZ, 0, j * SZ + SZ, SZ)), (k * SZ, 0))
    looks.append((name, row))
os.remove(tmp)
if looks:
    sh = Image.new('RGB', (SZ * 8 + 140, len(looks) * (SZ + 4)), (30, 32, 40)); d = ImageDraw.Draw(sh)
    for k, (n2, row) in enumerate(looks): sh.paste(row.convert('RGB'), (140, k * (SZ + 4))); d.text((6, k * (SZ + 4) + SZ // 2 - 6), n2, fill=(255, 255, 255))
    sh.save('art/incoming/luckypx/vfx/flow_%s_look.png' % key)
