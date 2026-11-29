# Normal-attack HIT effects for the 2D look of luckypx.html from one Google Flow clip of six boxes (3 x 2 on black, owner
# 2026-11-29 "เจนวิดีโอไปทำสกิลหรืออะไรที่ค้าง"; list + prompts in art/incoming/luckypx/flow/hits_list.json, keys V1..V5). Free.
#   python tools/art/luckypx_hitfx.py <clip.mp4> <V1..V5> [frames 12] [size 128]
# Veo does not leave the boxes empty between the two hits it is asked for: each effect bursts in (about frames 6-45), then
# freezes and only vanishes near the end. So per box: the burst is found (first lit frame -> the motion settles), cut out,
# faded to black over its last 35 % (black = see-through in the cutter), and handed to tools/art/luckypx_glowfx.py as
# glow_hit_<unit> (solid body, grey only in the middle, round edge). tools/art/luckypx_pack2d.py maps hit_<unit> to it.
import sys, os, json, subprocess, tempfile, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
clip, key = sys.argv[1], sys.argv[2]; NF = sys.argv[3] if len(sys.argv) > 3 else '12'; SZ = sys.argv[4] if len(sys.argv) > 4 else '128'
names = [n for n, _ in json.load(open('art/incoming/luckypx/flow/hits_list.json', encoding='utf-8'))[key]]
W, H, FPS = 1280, 720, 24
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', clip, '-vf', 'scale=320:180', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, 180, 320, 3).astype(np.float32)
# clip V4: Veo drew FOUR effects a row, off the grid; these two are cut where they really are (centre x, y and size, 1280 x 720)
CROP = {('V4', 'fennec'): (520, 200, 300, 260), ('V4', 'monkey'): (745, 500, 240, 260)}
BX, BY = [0, 428, 854, 1280], [0, 362, 720]          # the boxes of the black start picture (grey lines at 427 / 853 and 360)
tmp = tempfile.mkdtemp()
for i, name in enumerate(names):
    r, c = i // 3, i % 3
    x0, x1, y0, y1 = BX[c] + 6, BX[c + 1] - 8, BY[r] + 6, BY[r + 1] - 8
    if (key, name) in CROP:
        cx, cy, w, h = CROP[(key, name)]; x0, x1, y0, y1 = cx - w // 2, cx + w // 2, cy - h // 2, cy + h // 2
    b = V[:, y0 // 4 + 1:y1 // 4 - 1, x0 // 4 + 1:x1 // 4 - 1]
    lit = (b.max(3) > 60).mean((1, 2)); mot = np.r_[0, np.abs(np.diff(b, axis=0)).mean((1, 2, 3))]
    on = np.where(lit > 0.01)[0]
    if not len(on): print(name, 'EMPTY box, skipped'); continue
    a = max(0, int(on[0]) - 1); pk = a + int(np.argmax(lit[a:a + 60]))
    e = pk
    while e < len(V) - 4 and not (mot[e:e + 4] < 2.5).all(): e += 1
    e = min(len(V) - 1, max(e + 3, a + 24), a + 52)   # flickering fire never settles: at most ~2.2 s
    dur = (e - a + 1) / FPS; fo = dur * 0.35
    out = os.path.join(tmp, 'hit_%s.mp4' % name)
    vf = 'crop=%d:%d:%d:%d,trim=start_frame=%d:end_frame=%d,setpts=PTS-STARTPTS,fade=t=out:st=%.3f:d=%.3f' % (x1 - x0, y1 - y0, x0, y0, a, e + 1, dur - fo, fo)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-vf', vf, '-an', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', out], check=True)
    res = subprocess.run([sys.executable, '-E', 'tools/art/luckypx_glowfx.py', out, 'hit_' + name, NF, SZ], capture_output=True, text=True)
    print('%-12s frames %d-%d (peak %d) ->' % (name, a, e, pk), (res.stdout.strip().splitlines() or [''])[-1][-90:], res.stderr.strip()[-200:])
