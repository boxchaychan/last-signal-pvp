# Pull the GIFs the Gemini desktop app made out of its cache (the app cancels its own downloads:
# its log says "Cancelled download from unsafe URL: blob", so pressing download saves nothing). Free.
#   python tools/art/gemini_pull.py <out_dir> [minutes back, default 120]
# Copies every new animated GIF (cache files starting with GIF8, plus recent .gif files in ~/Downloads) into out_dir as
# gemini_<HHMMSS>_<hash>.gif (a file already there by hash is skipped), and writes <name>_look.png = 10 frames side by
# side on dark grey, to see at once what each one is.
import sys, os, time, glob, hashlib
from PIL import Image, ImageSequence, ImageFile
ImageFile.LOAD_TRUNCATED_IMAGES = True   # some cache entries miss the last bytes; the frames are still whole

out = sys.argv[1]; back = float(sys.argv[2]) if len(sys.argv) > 2 else 120
os.makedirs(out, exist_ok=True)
since = time.time() - back * 60
cache = os.path.join(os.environ.get('APPDATA', ''), 'Gemini', 'Cache', 'Cache_Data')
cands = [f for f in glob.glob(os.path.join(cache, 'f_*'))] + glob.glob(os.path.join(os.path.expanduser('~'), 'Downloads', '*.gif'))
have = set()
for f in glob.glob(os.path.join(out, '*.gif')):
    have.add(hashlib.md5(open(f, 'rb').read()).hexdigest())
got = []
for f in sorted(cands, key=os.path.getmtime):
    try:
        if os.path.getmtime(f) < since or os.path.getsize(f) < 50000: continue
        data = open(f, 'rb').read()
    except OSError:
        continue
    if not data[:4] == b'GIF8': continue
    h = hashlib.md5(data).hexdigest()
    if h in have: continue
    have.add(h)
    try:
        g = Image.open(f); n = getattr(g, 'n_frames', 1)
    except Exception:
        continue                       # a cache entry still being written
    if n < 4: continue
    name = 'gemini_%s_%s' % (time.strftime('%H%M%S', time.localtime(os.path.getmtime(f))), h[:6])
    try:
        fr = [x.convert('RGB') for x in ImageSequence.Iterator(Image.open(f))]
    except Exception as e:
        print('skip (unreadable):', os.path.basename(f), e); continue
    dst = os.path.join(out, name + '.gif'); open(dst, 'wb').write(data)
    pick = [fr[min(len(fr) - 1, round(i * (len(fr) - 1) / 9))] for i in range(10)]
    w, hh = fr[0].size; s = 220 / w
    sheet = Image.new('RGB', (int(w * s) * 5 + 8, int(hh * s) * 2 + 4), (40, 44, 52))
    for i, p in enumerate(pick): sheet.paste(p.resize((int(w * s), int(hh * s))), ((i % 5) * (int(w * s) + 2), (i // 5) * (int(hh * s) + 2)))
    sheet.save(os.path.join(out, name + '_look.png'))
    got.append((name, fr[0].size, len(fr), g.info.get('duration')))
for g in got: print('%s  %dx%d  %d frames  %s ms' % (g[0], g[1][0], g[1][1], g[2], g[3]))
print('new GIFs:', len(got))
