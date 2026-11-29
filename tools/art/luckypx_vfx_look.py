# Look at a cut effect: its 16 frames in two rows at 2x on a dark backdrop.  python tools/art/luckypx_vfx_look.py <vfx_dir> <out.png>
import sys
from PIL import Image
d, out = sys.argv[1], sys.argv[2]
im = Image.open(d + '/strip.png'); b = Image.new('RGBA', im.size, (34, 40, 52, 255)); b.alpha_composite(im)
w = im.height; n = im.width // w; o = Image.new('RGB', (8 * w * 2, ((n + 7) // 8) * w * 2))
for i in range(n): o.paste(b.crop((i * w, 0, i * w + w, w)).resize((w * 2, w * 2), Image.NEAREST), ((i % 8) * w * 2, (i // 8) * w * 2))
o.save(out)
