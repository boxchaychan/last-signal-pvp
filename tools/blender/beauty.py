# STUDIO BEAUTY RENDER of a character .glb (owner 2026-11-28, after GPT's render of its knight looked far better than our flat test shots):
# Cycles on the CPU in the cloud session: a soft key light, a cool fill, a rim light, a pale floor that fades into a grey backdrop, a soft
# contact shadow, glow parts (emissive) made stronger. The character can stand in a pose of any KayKit / Quaternius move:
#   python3 -m http.server 8000 ; node tools/art/glb_pose.js <file.glb> Idle 0.2 /tmp/pose.json
#   python3 tools/blender/beauty.py <file.glb> <out.png> [pose.json] [yaw=-28] [flat] [w=840] [h=980] [samples=128] [glow=1.4] [key=1500] [bloom=.5] [dist=7.4] [look=1.12]
# asis = keep the model's own roughness / metal (for a model made elsewhere, e.g. GPT's knight). flat = shade every face flat (the faceted low-poly look) for a model that was authored smooth.
import bpy, sys, json, math
from mathutils import Matrix, Vector
A = sys.argv[1:]; pos = [a for a in A if '=' not in a and a not in ('flat', 'asis')]; opt = dict(a.split('=') for a in A if '=' in a)
SRC, OUT = pos[0], pos[1]; POSE = pos[2] if len(pos) > 2 else None
YAW, Wd, Ht, SMP, GLOW = float(opt.get('yaw', -28)), int(opt.get('w', 840)), int(opt.get('h', 980)), int(opt.get('samples', 128)), float(opt.get('glow', 1.4))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.parent is None and arm: bpy.data.objects.remove(o, do_unlink=True)   # the rig's bone-shape helper
if POSE and arm:
    P = json.load(open(POSE)); C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); Ci = C.inverted()
    def order(b, out):
        out.append(b)
        for c in b.children: order(c, out)
        return out
    for rb in [b for b in arm.data.bones if b.parent is None]:
        for b in order(rb, []):
            e = P.get(b.name.replace('.', ''))
            if not e: continue
            D = Matrix([e[0:4], e[4:8], e[8:12], e[12:16]]).transposed(); arm.pose.bones[b.name].matrix = C @ D @ Ci @ b.matrix_local; bpy.context.view_layer.update()
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                es = n.inputs['Emission Strength'].default_value   # a part glows only if it glowed before (GPT's knight leaves a WHITE emission colour at strength 0 on every part)
                n.inputs['Emission Strength'].default_value = GLOW if es > 0 and (n.inputs['Emission Color'].is_linked or sum(n.inputs['Emission Color'].default_value[:3]) > 0) else 0
                if 'asis' not in A: n.inputs['Roughness'].default_value = max(.62, n.inputs['Roughness'].default_value)   # matte, like painted clay ('asis' = keep the model's own metal / shine)
if 'flat' in A:
    for o in bpy.data.objects:
        if o.type == 'MESH':
            if 'custom_normal' in o.data.attributes: o.data.attributes.remove(o.data.attributes['custom_normal'])
            for p in o.data.polygons: p.use_smooth = False
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SMP; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = Wd, Ht; sc.render.film_transparent = False
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
def mat(name, col, rough=.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
# the floor runs back into a curved wall (no horizon line)
import bmesh
bm = bmesh.new(); N = 16; prof = [(-40, 0), (14, 0)] + [(14 + 8 * math.sin(math.pi / 2 * i / N), 8 - 8 * math.cos(math.pi / 2 * i / N)) for i in range(1, N + 1)] + [(22, 40)]
rows = [[bm.verts.new((x, y, z)) for x in (-60, 60)] for y, z in prof]
for a, b in zip(rows, rows[1:]): bm.faces.new((a[0], a[1], b[1], b[0]))
me = bpy.data.meshes.new('backdrop'); bm.to_mesh(me); bm.free(); bd = bpy.data.objects.new('backdrop', me); sc.collection.objects.link(bd); me.materials.append(mat('backdrop', (.62, .60, .59)))
for p in me.polygons: p.use_smooth = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.42, .44, .48, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .55
def light(name, loc, energy, size, col):
    L = bpy.data.lights.new(name, 'AREA'); L.energy = energy; L.size = size; L.color = col; o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
yr = math.radians(YAW); R = Matrix.Rotation(yr, 4, 'Z')   # the lights turn with the camera
KE = float(opt.get('key', 1500))   # the first try (2600) washed the colours out
light('key', R @ Vector((-4.5, -5.5, 6.5)), KE, 5, (1, .96, .9)); light('fill', R @ Vector((5.5, -4, 2.5)), KE * .2, 7, (.82, .9, 1)); light('rim', R @ Vector((3, 6.5, 5)), KE * .55, 3, (.9, .95, 1))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 85
DIST, LOOK = float(opt.get('dist', 7.4)), float(opt.get('look', 1.12))
cam.location = R @ Vector((0, -DIST, LOOK + .75)); cam.rotation_euler = (Vector((0, 0, LOOK)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
BLOOM = float(opt.get('bloom', .5))   # a soft halo round the cyan glow parts, added to the finished picture (0 = none)
if BLOOM > 0:
    import numpy as np
    from PIL import Image, ImageFilter
    im = Image.open(OUT).convert('RGB'); a = np.asarray(im).astype(np.float32) / 255; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    k = np.clip(((g + b) / 2 - r - .1) * 4, 0, 1) * np.clip((np.maximum(g, b) - .5) * 3, 0, 1); glow = Image.fromarray((a * k[..., None] * 255).astype(np.uint8))   # bright AND cyan (the white hair is not)
    g1 = np.asarray(glow.filter(ImageFilter.GaussianBlur(Wd / 70))) / 255; g2 = np.asarray(glow.filter(ImageFilter.GaussianBlur(Wd / 22))) / 255
    o = 1 - (1 - a) * (1 - g1 * BLOOM) * (1 - g2 * BLOOM * .7); Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(OUT)
print('saved', OUT)
