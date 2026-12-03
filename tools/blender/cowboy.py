# THE SUNSET DESPERADO ("คาวบอยตะวันเดือด"): a new KayKit-style Cowboy Gunslinger MODDED from CC0 KayKit Rogue.glb
# Same 23-bone Rig_Medium skeleton (root, hips, spine, chest, head, upperarm.l/r, lowerarm.l/r, wrist.l/r, hand.l/r,
# handslot.l/r, upperleg.l/r, lowerleg.l/r, foot.l/r, toes.l/r) -> plays every KayKit + Quaternius move incl. 1H_Ranged_Shoot.
# Run:
#   blender --background --python tools/blender/cowboy.py -- [art/tribe3d/people/Cowboy.glb]
import bpy, bmesh, math, sys, os, tempfile
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = next((a for a in argv if a.endswith('.glb')), 'art/tribe3d/people/Cowboy.glb')
GUN_OUT = os.path.join(os.path.dirname(OUT) or '.', 'CowboyRevolver.glb')
SRC = 'art/tribe3d/people/Rogue.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o.type == 'MESH' and (o.parent is None or o.name == 'Rogue_Head'):
        bpy.data.objects.remove(o, do_unlink=True)
OB = {o.name.split('_')[1]: o for o in bpy.data.objects if o.type == 'MESH'}  # ArmLeft, ArmRight, Body, Cape, LegLeft, LegRight

# ---------- 1024x1024 ramp palette (8 x 4 blocks, top = light, bottom = shadow) + emissive map
# Three cohesive colour families:
#   1. Saddle & Espresso Leather + Charcoal Denim/Vest
#   2. Sunset Crimson-Rust Cloth + Cream/Gold Border
#   3. Antique Frontier Brass + Blued Gunmetal Steel
#   + ONE warm glow: Blazing Deadeye Amber (eyes + revolver heat chamber)
W = H = 1024
BW, BH = W // 8, H // 4
def hx(h):
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5)], dtype=np.float32)

RAMPS = {
    'VEST':        (0, 1, [(0.0, '#484456'), (0.4, '#2d2a38'), (0.75, '#1b1924'), (1.0, '#0d0c12')], None),
    'SHIRT':       (1, 1, [(0.0, '#ead4b0'), (0.45, '#c0a074'), (1.0, '#7a5d3b')], None),
    'CRIMSON':     (2, 1, [(0.0, '#e2442e'), (0.42, '#a82619'), (0.78, '#6a130d'), (1.0, '#3a0806')], None),
    'PONCHO':      (4, 1, [(0.0, '#dc4b30'), (0.38, '#a22c1c'), (0.75, '#66160e'), (1.0, '#380a07')], None),
    'HAT':         (5, 0, [(0.0, '#9a582e'), (0.4, '#6c3919'), (0.78, '#421f0b'), (1.0, '#220e04')], None),
    'LEATHER':     (6, 0, [(0.0, '#884c26'), (0.45, '#5a2e14'), (1.0, '#2c1307')], None),
    'DARKLEATHER': (7, 2, [(0.0, '#483127'), (0.5, '#291a14'), (1.0, '#120a07')], None),
    'DARK':        (7, 1, [(0.0, '#363340'), (0.5, '#201e28'), (1.0, '#0e0d14')], None),
    'BRASS':       (3, 0, [(0.0, '#ffe6a0'), (0.38, '#e2a54a'), (0.75, '#a06822'), (1.0, '#5c3610')], None),
    'CREAM':       (4, 0, [(0.0, '#fff4d8'), (0.5, '#e0c796'), (1.0, '#9a7e52')], None),
    'STEEL':       (5, 1, [(0.0, '#b8c8dc'), (0.38, '#72849c'), (0.75, '#3e4858'), (1.0, '#1d232e')], None),
    'HAIR':        (1, 0, [(0.0, '#44332c'), (0.5, '#261c18'), (1.0, '#110b09')], None),
    'VOID':        (2, 0, [(0.0, '#201415'), (0.5, '#0e0809'), (1.0, '#040203')], None),
    'GLOW':        (3, 1, [(0.0, '#fff9c4'), (0.45, '#ffc43d'), (1.0, '#e66810')],
                          [(0.0, '#fff4a8'), (0.45, '#ffb22c'), (1.0, '#d45208')]),
}

def ramp(stops, n):
    out = np.zeros((n, 3), dtype=np.float32)
    ts = [s[0] for s in stops]
    cs = [hx(s[1]) for s in stops]
    for i in range(n):
        t = i / (n - 1)
        k = max(j for j in range(len(ts)) if ts[j] <= t)
        k2 = min(k + 1, len(ts) - 1)
        f = 0.0 if k2 == k else (t - ts[k]) / (ts[k2] - ts[k])
        out[i] = cs[k] * (1.0 - f) + cs[k2] * f
    return out

src_img = bpy.data.images[0]
base = np.array(src_img.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1].copy()
emis = np.zeros((H, W, 4), dtype=np.float32)
emis[..., 3] = 1.0
for name, (c, r, stops, es) in RAMPS.items():
    base[r * BH:(r + 1) * BH, c * BW:(c + 1) * BW, :3] = ramp(stops, BH)[:, None, :]
    if es:
        emis[r * BH:(r + 1) * BH, c * BW:(c + 1) * BW, :3] = ramp(es, BH)[:, None, :]

tmpdir = tempfile.gettempdir()
def mkimg(name, arr):
    im = bpy.data.images.new(name, W, H, alpha=False)
    im.pixels.foreach_set(arr[::-1].astype(np.float32).ravel())
    im.filepath_raw = os.path.join(tmpdir, name + '.png')
    im.file_format = 'PNG'
    im.save()
    im.pack()
    return im

IMG = mkimg('cowboy_texture', base)
EMI = mkimg('cowboy_glow', emis)
mat = bpy.data.materials.new('cowboy')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
t1 = nt.nodes.new('ShaderNodeTexImage'); t1.image = IMG
t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = EMI
nt.links.new(t1.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(t2.outputs['Color'], bsdf.inputs['Emission Color'])
bsdf.inputs['Emission Strength'].default_value = 1.0
bsdf.inputs['Roughness'].default_value = 0.68
bsdf.inputs['Metallic'].default_value = 0.05
mat.use_backface_culling = False

def uvof(block, fv):
    c, r = RAMPS[block][:2] if isinstance(block, str) else block
    return ((c + 0.5) / 8.0, 1.0 - (r + min(0.985, max(0.015, fv))) / 4.0)

# ---------- Recolour & clean KayKit base parts
def parts_of(bm):
    seen = set(); out = []
    for f in bm.faces:
        if f.index in seen: continue
        stack = [f]; comp = []; seen.add(f.index)
        while stack:
            q = stack.pop(); comp.append(q)
            for e in q.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index); stack.append(g)
        out.append(comp)
    return out

def rule(mesh, blk, lo, hi):
    if mesh == 'Body':
        if blk in ((6, 0), (3, 0)) and hi.z < 0.70 and (lo.x < -0.17 or hi.x > 0.33):
            return 'DEL'
        if blk == (0, 1): return 'VEST'
        if blk == (1, 1): return 'SHIRT'
        if blk == (7, 1): return 'DARK'
        if blk == (5, 0): return 'LEATHER'
        if blk == (6, 0): return 'DARKLEATHER'
        if blk == (3, 0): return 'BRASS'
    if mesh.startswith('Arm'):
        if blk == (0, 1):
            return 'SHIRT' if (abs(lo.x) > 0.42 or abs(hi.x) > 0.42) and abs(lo.x) < 0.68 else 'VEST'
        if blk == (1, 1): return 'DARKLEATHER'
        if blk == (5, 0): return 'LEATHER'
        if blk == (7, 2): return 'DARKLEATHER'
        if blk == (0, 0): return 'DARKLEATHER'  # full dark leather shooting gloves
        if blk == (3, 0): return 'DARKLEATHER'  # clean dark knuckles so the brass revolver frame pops cleanly
    if mesh.startswith('Leg'):
        if blk == (7, 1): return 'DARK'
        if blk == (3, 2):
            return 'BRASS' if lo.z > 0.275 else 'LEATHER'
    return None

for key, ob in OB.items():
    if key == 'Cape':
        continue
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active
    kill = []
    for comp in parts_of(bm):
        cnt = {}
        cos = [v.co for f in comp for v in f.verts]
        for f in comp:
            for l in f.loops:
                u, v = l[uv].uv
                b = (int(u * 8), int((1.0 - v) * 4))
                cnt[b] = cnt.get(b, 0) + 1
        blk = max(cnt, key=cnt.get)
        lo = Vector((min(c.x for c in cos), min(c.y for c in cos), min(c.z for c in cos)))
        hi = Vector((max(c.x for c in cos), max(c.y for c in cos), max(c.z for c in cos)))
        to = rule(key, blk, lo, hi)
        if to == 'DEL':
            kill += comp
        elif to:
            for f in comp:
                for l in f.loops:
                    l[uv].uv = uvof(to, ((1.0 - l[uv].uv.y) * 4.0) % 1.0)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(mat)

# ---------- Helper class for clean faceted skinned parts
class Part:
    def __init__(self, name, dw):
        self.name, self.dw = name, dw
        self.v, self.fv, self.w, self.f, self.fb = [], [], [], [], []
    def vert(self, co, fv=0.5, w=None):
        self.v.append(Vector(co))
        self.fv.append(fv)
        self.w.append(w if w is not None else self.dw)
        return len(self.v) - 1
    def face(self, ids, block):
        # Deduplicate consecutive identical indices while preserving order
        clean = []
        for idx in ids:
            if idx not in clean:
                clean.append(idx)
        if len(clean) >= 3:
            self.f.append(tuple(clean))
            self.fb.append(block)
    def quad(self, a, b, c, d, block):
        self.face((a, b, c, d), block)
    def tri(self, a, b, c, block):
        self.face((a, b, c), block)
    def ring_loft(self, rings, block, cap_start=False, cap_end=False, closed=True):
        r_ids = []
        for r in rings:
            if isinstance(r[0], int):
                r_ids.append(r)
            else:
                r_ids.append([self.vert(*pt) for pt in r])
        n = len(r_ids[0])
        for i in range(len(r_ids) - 1):
            A, B = r_ids[i], r_ids[i + 1]
            lim = n if closed else n - 1
            for j in range(lim):
                j2 = (j + 1) % n
                blk = block[i] if isinstance(block, (list, tuple)) else block
                self.quad(A[j], B[j], B[j2], A[j2], blk)
        if cap_start:
            b0 = block[0] if isinstance(block, (list, tuple)) else block
            self.face(list(reversed(r_ids[0])), b0)
        if cap_end:
            b1 = block[-1] if isinstance(block, (list, tuple)) else block
            self.face(r_ids[-1], b1)
        return r_ids
    def box_oriented(self, center, ax_x, ax_y, ax_z, block, fv_top=0.22, fv_side=0.52, fv_bot=0.82, w=None):
        c = Vector(center); x = Vector(ax_x); y = Vector(ax_y); z = Vector(ax_z)
        pts = [
            c - x - y - z, c + x - y - z, c + x + y - z, c - x + y - z,
            c - x - y + z, c + x - y + z, c + x + y + z, c - x + y + z,
        ]
        fvs = [fv_bot]*4 + [fv_top]*4
        ids = [self.vert(p, fvs[k], w) for k, p in enumerate(pts)]
        self.quad(ids[0], ids[3], ids[2], ids[1], block)
        self.quad(ids[4], ids[5], ids[6], ids[7], block)
        self.quad(ids[0], ids[1], ids[5], ids[4], block)
        self.quad(ids[1], ids[2], ids[6], ids[5], block)
        self.quad(ids[2], ids[3], ids[7], ids[6], block)
        self.quad(ids[3], ids[0], ids[4], ids[7], block)
    def cyl_along(self, p0, p1, r0, r1, sides, block, f0=0.25, f1=0.75, up_hint=Vector((0, -1, 0)), caps=True, twist=0.0, w=None):
        p0, p1 = Vector(p0), Vector(p1)
        axis = (p1 - p0)
        if axis.length < 1e-6: return
        T = axis.normalized()
        U = up_hint - T * up_hint.dot(T)
        if U.length < 1e-4:
            U = Vector((0, 0, 1)) - T * T.z
        U.normalize()
        S = T.cross(U).normalized()
        rings = []
        for end_i, (p, rad) in enumerate(((p0, r0), (p1, r1))):
            ring = []
            for j in range(sides):
                ang = twist + 2.0 * math.pi * j / sides
                ca, sa = math.cos(ang), math.sin(ang)
                nrm = U * ca + S * sa
                fv = f0 + (f1 - f0) * (0.5 - 0.5 * ca)
                ring.append(self.vert(p + nrm * rad, fv, w))
            rings.append(ring)
        self.ring_loft(rings, block, cap_start=caps and r0 > 1e-4, cap_end=caps and r1 > 1e-4)
        return rings
    def tapered_spike(self, root, tip, w0, th0, bend, sides=4, rings_n=3, block='HAIR', tip_block=None, f0=0.30, f1=0.80, n_ref=Vector((0, 1, 0)), w=None):
        root, tip, bend = Vector(root), Vector(tip), Vector(bend)
        mid = 0.5 * (root + tip) + bend
        rings = []
        for i in range(rings_n):
            t = i / rings_n
            c = (1 - t)**2 * root + 2 * (1 - t) * t * mid + t**2 * tip
            T = (2 * (1 - t) * (mid - root) + 2 * t * (tip - mid)).normalized()
            S = T.cross(n_ref)
            S = (S if S.length > 1e-4 else T.cross(Vector((1, 0, 0)))).normalized()
            N = S.cross(T).normalized()
            k = (1.0 - 0.65 * t)
            ring = []
            for j in range(sides):
                ang = 2.0 * math.pi * j / sides
                ring.append(self.vert(c + S * (w0 * 0.5 * k * math.cos(ang)) + N * (th0 * 0.5 * k * math.sin(ang)), f0 + (f1 - f0) * t, w))
            rings.append(ring)
        tp_v = self.vert(tip, f1, w)
        for i in range(rings_n - 1):
            b = tip_block if (tip_block and i == rings_n - 2) else block
            for j in range(sides):
                j2 = (j + 1) % sides
                self.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2], b)
        for j in range(sides):
            self.tri(rings[-1][j], tp_v, rings[-1][(j + 1) % sides], tip_block or block)
    def build(self, recalc=True, triangulate=False):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        me.update()
        uv = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            blk = self.fb[p.index]
            for li in p.loop_indices:
                uv.data[li].uv = uvof(blk, self.fv[me.loops[li].vertex_index])
        bm = bmesh.new(); bm.from_mesh(me)
        if triangulate:
            bmesh.ops.triangulate(bm, faces=bm.faces)
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        me.materials.append(mat)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
        if arm is not None and any(self.w):
            ob.parent = arm
            md = ob.modifiers.new('Armature', 'ARMATURE')
            md.object = arm
            groups = {}
            for i, w in enumerate(self.w):
                if not w: continue
                for bone, k in w.items():
                    if k <= 0: continue
                    if bone not in groups:
                        groups[bone] = ob.vertex_groups.new(name=bone)
                    groups[bone].add([i], k, 'REPLACE')
        return ob

NEW = []
HEADW = {'head': 1.0}
CHESTW = {'chest': 1.0}

# ---------- 1. Split-Tail Western Duster Coat Back (tucked cleanly UNDER the Poncho at z > 0.80 so zero intersection!)
cape = OB['Cape']
cme = cape.data
ZT = 1.18
def duster_zb(x):
    a = abs(x)
    if a < 0.08:
        return 0.56 - (0.56 - 0.34) * (a / 0.08)
    elif a < 0.28:
        return 0.34 - (0.34 - 0.13) * ((a - 0.08) / 0.20)
    else:
        return 0.13 + (0.29 - 0.13) * min(1.0, (a - 0.28) / 0.21)

for v in cme.vertices:
    z0 = 0.094
    k = max(0.0, min(1.15, (1.236 - v.co.z) / (1.236 - z0)))
    v.co.z = ZT - k * (ZT - duster_zb(v.co.x))
    v.co.x *= 0.94
    # Tuck the upper half of the duster coat neatly inside the Poncho back (z > 0.72) so Poncho drapes cleanly on top!
    tuck = min(1.0, max(0.0, (v.co.z - 0.68) / 0.28))
    v.co.y = v.co.y * (1.0 - 0.22 * tuck) + 0.27 * (0.22 * tuck)

cuv = cme.uv_layers.active
for p in cme.polygons:
    for li in p.loop_indices:
        vz = cme.vertices[cme.loops[li].vertex_index].co.z
        cuv.data[li].uv = uvof('VEST', 0.30 + 0.56 * max(0.0, min(1.0, (ZT - vz) / ZT)))
cme.materials.clear(); cme.materials.append(mat)

gn_cape = {g.index: g.name for g in cape.vertex_groups}
CW = [({gn_cape[g.group]: g.weight for g in v.groups if g.weight > 0.01}, v.co.copy()) for v in cme.vertices]
def cape_w(co):
    return min(CW, key=lambda q: (q[1] - co).length_squared)[0]

# Crimson inner lining of the duster tails + brass waist vent strap & two buttons (placed at z=0.62 below poncho!)
P = Part('Cow_DusterLining', None)
l_ids = [P.vert(v.co + Vector((0, -0.012, 0)), 0.25 + 0.58 * max(0.0, min(1.0, (ZT - v.co.z) / ZT)), CW[v.index][0]) for v in cme.vertices]
for p in cme.polygons:
    P.face([l_ids[i] for i in reversed(p.vertices)], 'CRIMSON')
P.box_oriented((0, 0.375, 0.61), (0.16, 0, 0), (0, 0.016, 0), (0, 0, 0.032), 'LEATHER', 0.3, 0.5, 0.75, cape_w(Vector((0, 0.37, 0.61))))
for sx in (-1, 1):
    P.cyl_along((sx * 0.12, 0.384, 0.61), (sx * 0.12, 0.404, 0.61), 0.022, 0.018, 6, 'BRASS', 0.15, 0.65, Vector((0, 0, 1)), True, 0.0, cape_w(Vector((sx * 0.12, 0.38, 0.61))))
NEW.append(P.build(recalc=False))

# ---------- 2. Sculpted Outlaw Head: Chiseled Shadow Skull + Swept Hair + Bold Deadeye Amber Eyes + Sleek V-Bandana
P = Part('Cow_Skull', HEADW)
HC = Vector((0.0, -0.02, 1.63))
RA, RB_F, RB_B, RC, PW = 0.44, 0.435, 0.44, 0.38, 2.35
NS, NR = 16, 8

def skull_pt(dx, dy, dz):
    rb = RB_F if dy < 0 else RB_B
    s = (abs(dx) ** PW + abs(dy) ** PW + abs(dz) ** PW) ** (-1.0 / PW)
    return HC + Vector((dx * RA * s, dy * rb * s, dz * RC * s))

rows = []
for i in range(1, NR):
    ph = math.pi * i / NR
    row = []
    for j in range(NS):
        th = 2.0 * math.pi * j / NS
        co = skull_pt(math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph))
        fv = min(0.92, max(0.25, 0.25 + 0.65 * (1.98 - co.z) / 0.72))
        row.append(P.vert(co, fv))
    rows.append(row)

tp = P.vert(HC + Vector((0, 0, RC)), 0.35)
bt = P.vert(HC - Vector((0, 0, RC * 0.92)), 0.92)
for j in range(NS):
    j2 = (j + 1) % NS
    ymid = 0.5 * (P.v[rows[3][j]].y + P.v[rows[3][j2]].y)
    blk_col = 'VOID' if ymid < -0.08 else 'HAIR'
    P.tri(tp, rows[0][j], rows[0][j2], 'HAIR')
    P.tri(bt, rows[-1][j2], rows[-1][j], blk_col)
    for i in range(NR - 2):
        zc = 0.5 * (P.v[rows[i][j]].z + P.v[rows[i + 1][j]].z)
        b = 'VOID' if (ymid < -0.10 and zc > 1.44) else 'HAIR'
        P.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j2], rows[i][j2], b)
SKULL_OB = P.build(triangulate=True)
NEW.append(SKULL_OB)
_sbm = bmesh.new(); _sbm.from_mesh(SKULL_OB.data); SKULL_BVH = BVHTree.FromBMesh(_sbm); _sbm.free()

# Jagged swept-back outlaw hair locks peeking out from under the hatband
P = Part('Cow_HairLocks', HEADW)
for sx in (-1, 1):
    P.tapered_spike((sx * 0.43, -0.15, 1.72), (sx * 0.49, -0.20, 1.40), 0.13, 0.10, (sx * 0.03, -0.02, -0.02), 4, 3, 'HAIR', None, 0.28, 0.82, Vector((sx, 0, 0)), HEADW)
    P.tapered_spike((sx * 0.44,  0.06, 1.70), (sx * 0.53,  0.17, 1.38), 0.16, 0.12, (sx * 0.03,  0.02, -0.02), 4, 3, 'HAIR', None, 0.28, 0.82, Vector((sx, 0, 0)), HEADW)
    P.tapered_spike((sx * 0.34,  0.30, 1.66), (sx * 0.43,  0.48, 1.36), 0.18, 0.13, (sx * 0.02,  0.04, -0.02), 4, 3, 'HAIR', None, 0.28, 0.82, Vector((0, 1, 0)), HEADW)
for x0 in (-0.17, 0.0, 0.17):
    P.tapered_spike((x0, 0.38, 1.64), (x0 * 1.22, 0.56, 1.33), 0.20, 0.14, (0, 0.04, -0.02), 4, 3, 'HAIR', None, 0.28, 0.82, Vector((0, 1, 0)), HEADW)
NEW.append(P.build())

# Bold Fierce Glowing Amber "Deadeye" Eyes: strictly PLANAR quads out in front of Cow_Skull so neither diagonal ever dips inside!
P = Part('Cow_Eyes', HEADW)
for sx in (-1, 1):
    # Planar line from inner corner (x=0.082, y=-0.462) to outer corner (x=0.325, y=-0.414), slight tilt back with z
    def eye_plane(u, v_up):
        x = sx * (0.082 + (0.325 - 0.082) * u)
        y = -0.464 + 0.048 * u + 0.010 * v_up
        z = 1.610 + 0.042 * u + 0.068 * v_up
        return Vector((x, y, z))
    q = [
        P.vert(eye_plane(0.0, 0.0), 0.42),
        P.vert(eye_plane(0.08, 1.0), 0.06),
        P.vert(eye_plane(1.0, 1.0), 0.10),
        P.vert(eye_plane(0.92, 0.0), 0.46),
    ]
    P.face(q if sx > 0 else q[::-1], 'GLOW')
NEW.append(P.build())

# Sleek Tapered Crimson Outlaw Bandana Mask (tapered jaw so Sheriff Star & Poncho show proudly!)
P = Part('Cow_Bandana', None)
NA_B = 16
def bandana_ring(t):
    pts = []
    for i in range(NA_B):
        ang = 2.0 * math.pi * i / NA_B
        sa, ca = math.sin(ang), math.cos(ang)  # ca: +1 back, -1 front
        frontness = max(0.0, -ca)
        if t == 0:
            # Crisp fitted top rim across nose bridge (z=1.585 front, 1.49 sides/back)
            rx, ry = 0.455, 0.455
            z = 1.485 + 0.10 * (frontness ** 1.6) - 0.015 * (abs(sa) ** 2)
            y_extra = -0.042 * (frontness ** 4)
            fv = 0.20 + 0.18 * (1.0 - frontness)
        elif t == 1:
            # Sleek tapered outlaw chin/jaw! (rx=0.405 instead of bulky 0.485)
            rx, ry = 0.408, 0.415
            z = 1.33 + 0.015 * frontness
            y_extra = -0.038 * (frontness ** 3)
            fv = 0.44 + 0.18 * (1.0 - frontness)
        elif t == 2:
            # Sharp triangular kerchief point over collar (ends at z=1.10 so Sheriff Star on chest is 100% visible!)
            rx, ry = 0.345 + 0.03 * frontness, 0.345 + 0.05 * frontness
            z = 1.25 - 0.155 * (frontness ** 2.4)
            y_extra = -0.045 * (frontness ** 2.0)
            fv = 0.60
        else:
            # Crisp Brass/Gold lower trim border
            rx, ry = 0.332 + 0.028 * frontness, 0.335 + 0.048 * frontness
            z = 1.215 - 0.168 * (frontness ** 2.4)
            y_extra = -0.043 * (frontness ** 2.0)
            fv = 0.28
        w = HEADW if t <= 1 else {'head': 0.80, 'chest': 0.20}
        pts.append((Vector((rx * sa, ry * ca + y_extra, z)), fv, w))
    return pts

b_rings = [bandana_ring(t) for t in (0, 1, 2, 3)]
P.ring_loft(b_rings, ['CRIMSON', 'CRIMSON', 'BRASS'], cap_start=False, cap_end=False)
top_in = [(co * Vector((0.86, 0.86, 1.0)) + Vector((0, 0.015, -0.01)), 0.78, HEADW) for co, _, _ in b_rings[0]]
P.ring_loft([top_in, b_rings[0]], 'CRIMSON')

# Bandana rear knot + two proper 3D diamond-section wind-swept tails (100% manifold, zero duplicate-vertex faces!)
P.box_oriented((0.0, 0.42, 1.38), (0.068, 0, 0), (0, 0.055, 0), (0, 0, 0.058), 'CRIMSON', 0.25, 0.48, 0.78, HEADW)
for sx, dx, dz in ((-1, -0.18, -0.24), (1, 0.15, -0.20)):
    P.tapered_spike((sx * 0.04, 0.45, 1.37), (sx * 0.04 + dx, 0.70, 1.37 + dz), 0.095, 0.042, (sx * 0.02, 0.03, 0.02),
                    4, 3, 'CRIMSON', 'BRASS', 0.28, 0.32, Vector((0, 0, 1)), HEADW)
NEW.append(P.build(triangulate=True))

# ---------- 3. THE ICONIC CHISELED WESTERN CATTLEMAN HAT (bold twin-ridge pinched crown, curled side brims, 3 visible side shells)
P = Part('Cow_Hat', HEADW)
HAT_M = Matrix.Translation((0.0, -0.025, 1.79)) @ Matrix.Rotation(math.radians(-5.0), 4, 'X') @ Matrix.Rotation(math.radians(2.5), 4, 'Y')
def hp(x, y, z):
    return HAT_M @ Vector((x, y, z))

# Use NH = 20 chiseled facets (matches KayKit / Arcanist3 faceted low-poly charm much better than 28 smooth strips!)
NH = 20
def brim_pt(ang, rad_share, z_off=0.0):
    sa, ca = math.sin(ang), math.cos(ang)
    rx0, ry0 = 0.485, 0.525
    rx1, ry1 = 0.95, 0.90
    rx = rx0 + (rx1 - rx0) * rad_share
    ry = ry0 + (ry1 - ry0) * rad_share
    side_curl = 0.26 * (abs(sa) ** 1.75) * (rad_share ** 1.45)
    front_dip = -0.105 * (max(0.0, -ca) ** 1.6) * (rad_share ** 1.2)
    back_lift = 0.06 * (max(0.0, ca) ** 1.6) * (rad_share ** 1.3)
    z = side_curl + front_dip + back_lift + z_off
    return hp(rx * sa, ry * ca, z)

b_in_bot  = [(hp(0.35 * math.sin(2*math.pi*i/NH), 0.38 * math.cos(2*math.pi*i/NH), -0.03), 0.92, HEADW) for i in range(NH)]
b_r0_bot  = [(brim_pt(2*math.pi*i/NH, 0.0, -0.032), 0.88, HEADW) for i in range(NH)]
b_mid_bot = [(brim_pt(2*math.pi*i/NH, 0.58, -0.028), 0.78, HEADW) for i in range(NH)]
b_out_bot = [(brim_pt(2*math.pi*i/NH, 0.96, -0.020), 0.70, HEADW) for i in range(NH)]
b_rim_out = [(brim_pt(2*math.pi*i/NH, 1.02, 0.010), 0.38, HEADW) for i in range(NH)]
b_out_top = [(brim_pt(2*math.pi*i/NH, 0.95, 0.035), 0.28, HEADW) for i in range(NH)]
b_mid_top = [(brim_pt(2*math.pi*i/NH, 0.52, 0.024), 0.42, HEADW) for i in range(NH)]
b_r0_top  = [(brim_pt(2*math.pi*i/NH, 0.0, 0.018), 0.55, HEADW) for i in range(NH)]

P.ring_loft([b_in_bot, b_r0_bot, b_mid_bot, b_out_bot, b_rim_out, b_out_top, b_mid_top, b_r0_top],
            ['DARKLEATHER', 'HAT', 'HAT', 'BRASS', 'LEATHER', 'HAT', 'HAT'])

def crown_ring(t, fv, inset=0.0):
    pts = []
    for i in range(NH):
        ang = 2.0 * math.pi * i / NH
        sa, ca = math.sin(ang), math.cos(ang)
        frontness = max(0.0, -ca)
        # Bolder front Cattleman pinch + distinct twin side peaks & center dip visible from front 3/4!
        taper_x = 1.0 - 0.24 * (t ** 1.1) - 0.20 * (t ** 1.25) * (frontness ** 1.3) * (0.35 + 0.65 * abs(sa))
        taper_y = 1.0 - 0.15 * (t ** 1.15)
        rx = (0.49 * taper_x) + inset
        ry = (0.53 * taper_y) + inset
        # Center front & back dip down while twin side ridges arch proudly up (+0.11 difference at top!)
        twin_arch = 0.085 * (t ** 1.4) * (abs(sa) ** 1.3) - 0.055 * (t ** 1.5) * (abs(ca) ** 2.2)
        z = 0.015 + 0.55 * t + twin_arch
        pts.append((hp(rx * sa, ry * ca, z), fv, HEADW))
    return pts

hb_bot = crown_ring(0.01, 0.52, 0.018)
hb_top = crown_ring(0.22, 0.24, 0.016)
cr_1   = crown_ring(0.22, 0.62, 0.0)
cr_2   = crown_ring(0.60, 0.42, 0.0)
cr_top = crown_ring(1.00, 0.22, 0.0)
P.ring_loft([hb_bot, hb_top], 'CRIMSON')
P.ring_loft([cr_1, cr_2, cr_top], ['HAT', 'HAT'])

cr_inner = []
cr_center = []
for i in range(NH):
    ang = 2.0 * math.pi * i / NH
    sa, ca = math.sin(ang), math.cos(ang)
    frontness = max(0.0, -ca)
    rx = 0.17 * (1.0 - 0.25 * frontness)
    ry = 0.37
    z = 0.45 + 0.12 * (abs(sa) ** 1.2) - 0.03 * frontness
    cr_inner.append((hp(rx * sa, ry * ca, z), 0.26 + 0.36 * (1.0 - abs(sa)), HEADW))
    cr_center.append((hp(0.03 * sa, 0.28 * ca, 0.42 - 0.02 * frontness), 0.66, HEADW))
in_ids = P.ring_loft([cr_top, cr_inner, cr_center], 'HAT')[2]
cap_ctr = P.vert(hp(0.0, 0.0, 0.41), 0.70, HEADW)
for i in range(NH):
    P.tri(in_ids[i], in_ids[(i + 1) % NH], cap_ctr, 'HAT')

# Brass Hatband Buckle (front-left) + 3 Rakish Brass .45 Revolver Shells on front-right of crown (above the curled brim!)
P.box_oriented(hp(0.18, -0.53, 0.082), (HAT_M.to_3x3() @ Vector((0.068, 0.02, 0))), (HAT_M.to_3x3() @ Vector((-0.006, 0.024, 0))), (HAT_M.to_3x3() @ Vector((0, 0, 0.062))), 'BRASS', 0.15, 0.35, 0.70, HEADW)
P.box_oriented(hp(0.18, -0.542, 0.082), (HAT_M.to_3x3() @ Vector((0.036, 0.01, 0))), (HAT_M.to_3x3() @ Vector((-0.005, 0.018, 0))), (HAT_M.to_3x3() @ Vector((0, 0, 0.034))), 'DARKLEATHER', 0.5, 0.6, 0.8, HEADW)
for ang_deg in (-132, -146, -160):  # front-right quadrant (-X, -Y) where the brim dips low -> 100% visible!
    ar = math.radians(ang_deg)
    bx, by = 0.495 * math.sin(ar), 0.535 * math.cos(ar)
    tilt = Vector((-0.025 * math.cos(ar), 0.025 * math.sin(ar), 0.0))
    p_bot = hp(bx, by, 0.045)
    p_mid = hp(bx * 0.96 + tilt.x, by * 0.96 + tilt.y, 0.195)
    p_tip = hp(bx * 0.94 + tilt.x * 1.4, by * 0.94 + tilt.y * 1.4, 0.265)
    P.cyl_along(p_bot, p_mid, 0.024, 0.024, 6, 'BRASS', 0.14, 0.62, Vector((0, -1, 0)), True, 0.0, HEADW)
    P.cyl_along(p_mid, p_tip, 0.022, 0.010, 6, 'STEEL', 0.20, 0.70, Vector((0, -1, 0)), True, 0.0, HEADW)
NEW.append(P.build(triangulate=True))

# ---------- 4. Asymmetric Western Serape Poncho + Cream/Brass Woven Border + Prominent 6-Pointed Sheriff Star Badge
P = Part('Cow_Poncho', None)
NP = 24
def poncho_w(co):
    ax = abs(co.x)
    arm_k = min(0.82, max(0.0, (ax - 0.22) / 0.28)) if co.z > 0.92 else min(0.35, max(0.0, (ax - 0.28) / 0.30))
    sp_k = min(0.45, max(0.0, (1.02 - co.z) / 0.30)) * (1.0 - arm_k)
    ch_k = max(0.0, 1.0 - arm_k - sp_k)
    ab = 'upperarm.l' if co.x >= 0 else 'upperarm.r'
    return {'chest': ch_k, 'spine': sp_k, ab: arm_k}

def poncho_pt(ang, s):
    sa, ca = math.sin(ang), math.cos(ang)
    front = max(0.0, -ca)
    back = max(0.0, ca)
    left = max(0.0, sa)
    right = max(0.0, -sa)
    nx, ny, nz = 0.31 * sa, 0.02 + 0.30 * ca, 1.235
    hx_out = (0.58 * left + 0.50 * right) * (1.0 if sa >= 0 else -1.0) + 0.05 * front
    if abs(sa) < 0.35:
        hx_out = 0.54 * sa
    hy_out = (-0.41 - 0.04 * left) * front + 0.445 * back + 0.02 * (1.0 - abs(ca))
    hz_front = 0.77 - 0.05 * left + 0.18 * right
    hz_back  = 0.78
    hz_side_l = 1.03
    hz_side_r = 1.06
    hz_out = (front ** 1.4) * hz_front + (back ** 1.4) * hz_back + (left ** 1.6) * hz_side_l + (right ** 1.6) * hz_side_r
    wsum = (front ** 1.4) + (back ** 1.4) + (left ** 1.6) + (right ** 1.6)
    hz_out /= max(1e-4, wsum)
    p = Vector((nx, ny, nz)).lerp(Vector((hx_out, hy_out, hz_out)), s)
    arch = math.sin(math.pi * min(1.0, s * 1.15))
    p.z += 0.095 * arch * (0.45 + 0.55 * abs(sa))
    p.x += 0.055 * arch * sa
    p.y += 0.042 * arch * (-1.0 if ca < 0 else 1.0)
    return p

s_steps = [0.0, 0.38, 0.74, 0.88, 1.0]
p_top_rings = []
for si, s in enumerate(s_steps):
    fv = 0.24 + 0.42 * s if si < 3 else (0.28 if si == 3 else 0.38)
    ring = []
    for i in range(NP):
        co = poncho_pt(2.0 * math.pi * i / NP, s)
        ring.append((co, fv, poncho_w(co)))
    p_top_rings.append(ring)

p_hem_bot = []
p_in_ring = []
for i in range(NP):
    ang = 2.0 * math.pi * i / NP
    co_out = poncho_pt(ang, 1.0)
    co_in  = poncho_pt(ang, 0.28)
    off = Vector((-0.018 * math.sin(ang), -0.018 * math.cos(ang), -0.025))
    p_hem_bot.append((co_out + off, 0.68, poncho_w(co_out)))
    p_in_ring.append((co_in + Vector((0, 0, -0.028)), 0.88, poncho_w(co_in)))

P.ring_loft(p_top_rings + [p_hem_bot, p_in_ring],
            ['PONCHO', 'PONCHO', 'CREAM', 'BRASS', 'BRASS', 'CRIMSON'])
NEW.append(P.build(triangulate=True))

# Prominent 6-Pointed Brass Sheriff / Outlaw Star Badge seated FLUSH on front-left (+X) of poncho!
P = Part('Cow_StarBadge', CHESTW)
ang_st = math.radians(156)
p_st0 = poncho_pt(ang_st, 0.55)
p_st_u = poncho_pt(ang_st, 0.45) - poncho_pt(ang_st, 0.65)
p_st_r = poncho_pt(ang_st + 0.12, 0.55) - poncho_pt(ang_st - 0.12, 0.55)
sn = p_st_r.cross(p_st_u).normalized()
if sn.y > 0:
    sn = -sn
su = p_st_u.normalized()
sr = su.cross(sn).normalized()
sc = p_st0 + sn * 0.006
c_front = P.vert(sc + sn * 0.020, 0.10)
c_back  = P.vert(sc - sn * 0.008, 0.75)
star_ring = []
for i in range(12):
    ang = 2.0 * math.pi * i / 12.0
    rad = 0.092 if i % 2 == 0 else 0.042
    pt = sc + (su * math.cos(ang) + sr * math.sin(ang)) * rad
    star_ring.append(P.vert(pt, 0.18 if i % 2 == 0 else 0.55))
for i in range(12):
    i2 = (i + 1) % 12
    P.tri(star_ring[i], star_ring[i2], c_front, 'BRASS')
    P.tri(star_ring[i2], star_ring[i], c_back, 'BRASS')
    if i % 2 == 0:
        ang = 2.0 * math.pi * i / 12.0
        pt = sc + (su * math.cos(ang) + sr * math.sin(ang)) * 0.098
        P.cyl_along(pt - sn * 0.005, pt + sn * 0.012, 0.014, 0.010, 5, 'BRASS', 0.14, 0.55, su)
NEW.append(P.build(recalc=False))

# ---------- 5. Cross-Torso Bullet Bandolier
P = Part('Cow_Bandolier', None)
NB = 20
b_ring_a, b_ring_b = [], []
for i in range(NB):
    ang = 2.0 * math.pi * i / NB
    sa, ca = math.sin(ang), math.cos(ang)
    z_mid = 0.88 + 0.27 * sa
    rx = 0.355
    ry = 0.345 if ca < 0 else 0.340
    co = Vector((rx * sa, ry * ca, z_mid))
    if co.y < 0 and co.z < 0.98:
        co.y -= 0.025
    nrm = Vector((sa, ca, 0.0)).normalized()
    w = {'chest': min(1.0, max(0.0, (z_mid - 0.72) / 0.35)), 'spine': min(1.0, max(0.0, (1.07 - z_mid) / 0.35))}
    b_ring_a.append((co + Vector((0, 0, 0.036)) + nrm * 0.012, 0.35, w))
    b_ring_b.append((co - Vector((0, 0, 0.036)) + nrm * 0.012, 0.65, w))
    if ca < -0.25 and sa < 0.15:
        c_top = co + Vector((0.018, -0.026, 0.042))
        c_mid = co + Vector((-0.012, -0.026, -0.022))
        c_tip = co + Vector((-0.024, -0.024, -0.048))
        P.cyl_along(c_top, c_mid, 0.018, 0.018, 6, 'BRASS', 0.15, 0.65, nrm, True, 0.0, w)
        P.cyl_along(c_mid, c_tip, 0.016, 0.008, 6, 'STEEL', 0.20, 0.70, nrm, True, 0.0, w)
P.ring_loft([b_ring_a, b_ring_b], 'DARKLEATHER')
NEW.append(P.build(recalc=False))

# ---------- 6. Tooled Leather Gunslinger Vambraces / Forearm Cuffs
P = Part('Cow_Gauntlets', None)
for sx, bn, wbn in ((-1, 'lowerarm.r', 'wrist.r'), (1, 'lowerarm.l', 'wrist.l')):
    w_fore = {bn: 0.85, wbn: 0.15}
    w_cuff = {bn: 1.0}
    r_wrist, r_mid, r_flare, r_trim = [], [], [], []
    for j in range(10):
        ang = 2.0 * math.pi * j / 10.0
        cy, cz = math.cos(ang), math.sin(ang)
        fv = 0.25 + 0.50 * (0.5 - 0.5 * cz)
        flare_x = sx * (0.455 - 0.045 * max(0.0, cz))
        r_wrist.append((Vector((sx * 0.72, 0.132 * cy, 1.107 + 0.132 * cz)), fv, w_fore))
        r_mid.append((Vector((sx * 0.56, 0.144 * cy, 1.107 + 0.144 * cz)), fv, w_cuff))
        r_flare.append((Vector((flare_x, 0.162 * cy, 1.107 + 0.162 * cz)), fv * 0.85, w_cuff))
        r_trim.append((Vector((flare_x - sx * 0.022, 0.165 * cy, 1.107 + 0.165 * cz)), 0.30, w_cuff))
    rings_g = [r_wrist, r_mid, r_flare, r_trim]
    if sx < 0:
        rings_g = [[(p, f, w) for p, f, w in reversed(r)] for r in rings_g]
    P.ring_loft(rings_g, ['LEATHER', 'LEATHER', 'BRASS'])
    P.cyl_along((sx * 0.60, 0.0, 1.245), (sx * 0.60, 0.0, 1.272), 0.026, 0.018, 6, 'BRASS', 0.15, 0.60, Vector((0, -1, 0)), True, 0.0, w_cuff)
NEW.append(P.build())

# ---------- 7. Angled Gunfighter Belt + Brass Longhorn Buckle + Right (Empty) & Left (Holstered Backup Gun) Thigh Holsters
P = Part('Cow_GunbeltHolsters', None)
W_BELT = {'hips': 0.75, 'spine': 0.25}
NG = 20
gb_top, gb_bot, gb_in = [], [], []
for i in range(NG):
    ang = 2.0 * math.pi * i / NG
    sa, ca = math.sin(ang), math.cos(ang)
    z_c = 0.545 + 0.045 * sa - 0.015 * max(0.0, -ca)
    rx, ry = 0.405, 0.355
    gb_top.append((Vector((rx * sa, ry * ca, z_c + 0.048)), 0.32, W_BELT))
    gb_bot.append((Vector((rx * 1.02 * sa, ry * 1.02 * ca, z_c - 0.048)), 0.68, W_BELT))
    gb_in.append((Vector((rx * 0.88 * sa, ry * 0.88 * ca, z_c + 0.045)), 0.85, W_BELT))
P.ring_loft([gb_in, gb_top, gb_bot], ['DARKLEATHER', 'LEATHER'])

bc = Vector((0.0, -0.368, 0.535))
P.box_oriented(bc, (0.115, 0, 0), (0, 0.024, 0), (0, 0, 0.072), 'BRASS', 0.15, 0.35, 0.72, W_BELT)
P.box_oriented(bc + Vector((0, -0.012, 0)), (0.075, 0, 0), (0, 0.016, 0), (0, 0, 0.044), 'DARKLEATHER', 0.5, 0.6, 0.8, W_BELT)
P.cyl_along(bc + Vector((0, -0.025, -0.02)), bc + Vector((0, -0.032, 0.02)), 0.032, 0.024, 6, 'BRASS', 0.15, 0.55, Vector((0, 0, 1)), True, 0.0, W_BELT)
for sx in (-1, 1):
    P.cyl_along(bc + Vector((sx * 0.02, -0.028, 0.015)), bc + Vector((sx * 0.135, -0.035, 0.055)), 0.020, 0.007, 5, 'CREAM', 0.15, 0.60, Vector((0, 0, 1)), True, 0.0, W_BELT)

for sx, lbone in ((-1, 'upperleg.r'), (1, 'upperleg.l')):
    wh = {lbone: 0.78, 'hips': 0.22}
    hx0 = sx * 0.335
    h_top_out, h_top_in, h_mid, h_bot = [], [], [], []
    for j in range(10):
        ang = 2.0 * math.pi * j / 10.0
        ca, sa = math.cos(ang), math.sin(ang)
        fv = 0.28 + 0.45 * (0.5 - 0.5 * sx * ca)
        h_top_in.append((Vector((hx0 + 0.052 * ca, -0.02 + 0.082 * sa, 0.525)), 0.88, wh))
        h_top_out.append((Vector((hx0 + 0.072 * ca, -0.02 + 0.102 * sa, 0.535)), fv, wh))
        h_mid.append((Vector((hx0 + sx * 0.015 + 0.064 * ca, -0.01 + 0.085 * sa, 0.39)), fv * 1.05, wh))
        h_bot.append((Vector((hx0 + sx * 0.010 + 0.042 * ca, 0.00 + 0.052 * sa, 0.255)), 0.72, wh))
    P.ring_loft([h_top_in, h_top_out, h_mid, h_bot], ['DARKLEATHER', 'LEATHER', 'LEATHER'], cap_start=False, cap_end=True)
    st_a, st_b = [], []
    for j in range(12):
        ang = 2.0 * math.pi * j / 12.0
        cx = sx * 0.171 + 0.135 * math.cos(ang)
        cy = 0.125 * math.sin(ang)
        st_a.append((Vector((cx, cy, 0.385)), 0.45, {lbone: 1.0}))
        st_b.append((Vector((cx, cy, 0.352)), 0.65, {lbone: 1.0}))
    P.ring_loft([st_a, st_b], 'DARKLEATHER')
    P.cyl_along((hx0 + sx * 0.068, -0.01, 0.42), (hx0 + sx * 0.082, -0.01, 0.42), 0.022, 0.018, 6, 'BRASS', 0.15, 0.60, Vector((0, 0, 1)), True, 0.0, wh)

    if sx > 0:
        gc0 = Vector((hx0 + 0.01, -0.01, 0.51))
        gc1 = Vector((hx0 + 0.03, 0.08, 0.61))
        gc2 = Vector((hx0 + 0.04, 0.15, 0.68))
        P.cyl_along(gc0, gc1, 0.052, 0.046, 8, 'STEEL', 0.25, 0.70, Vector((1, 0, 0)), True, 0.0, wh)
        P.cyl_along(gc1, gc2, 0.044, 0.052, 6, 'HAT', 0.22, 0.68, Vector((1, 0, 0)), True, 0.3, wh)
        P.cyl_along(gc2, gc2 + Vector((0.005, 0.018, 0.018)), 0.050, 0.036, 6, 'BRASS', 0.15, 0.55, Vector((1, 0, 0)), True, 0.3, wh)
        P.box_oriented(gc0 + Vector((0.0, -0.055, 0.075)), (0.014, 0, 0), (0, 0.028, 0.012), (0, -0.012, 0.032), 'BRASS', 0.15, 0.40, 0.70, wh)
NEW.append(P.build(recalc=False))

# ---------- 8. Western Batwing Chaps & Cowboy Boot Spurs
P = Part('Cow_ChapsAndSpurs', None)
for sx, ul, ll, ft in ((-1, 'upperleg.r', 'lowerleg.r', 'foot.r'), (1, 'upperleg.l', 'lowerleg.l', 'foot.l')):
    z_levels = [
        (0.47, 0.11, 0.305, {ul: 0.8, 'hips': 0.2}),
        (0.35, 0.12, 0.335, {ul: 0.85, ll: 0.15}),
        (0.23, 0.12, 0.345, {ll: 0.9, ul: 0.1}),
        (0.14, 0.10, 0.310, {ll: 1.0}),
    ]
    c_front, c_out, c_back = [], [], []
    for z, wy, x_out, w in z_levels:
        x_in = sx * 0.19
        x_fl = sx * x_out
        c_front.append((Vector((x_in, -wy, z)), 0.55, w))
        c_out.append((Vector((x_fl, 0.01, z)), 0.28, w))
        c_back.append((Vector((x_in, wy + 0.02, z)), 0.65, w))
    chap_rings = []
    for k in range(len(z_levels)):
        pf, po, pb = c_front[k], c_out[k], c_back[k]
        w = pf[2]
        pi = (Vector((po[0].x - sx * 0.028, po[0].y, po[0].z)), 0.78, w)
        ring = [pf, po, pb, pi]
        if sx < 0:
            ring = list(reversed(ring))
        chap_rings.append(ring)
    P.ring_loft(chap_rings, 'LEATHER', cap_start=True, cap_end=True)
    for zc, xc, wc in ((0.43, 0.305, {ul: 1.0}), (0.32, 0.332, {ul: 0.5, ll: 0.5}), (0.21, 0.338, {ll: 1.0})):
        P.cyl_along((sx * xc, 0.01, zc), (sx * (xc + 0.018), 0.01, zc), 0.026, 0.020, 6, 'BRASS', 0.15, 0.60, Vector((0, 0, 1)), True, 0.0, wc)

    wf = {ft: 1.0}
    lx = sx * 0.171
    for sy_s in (-1, 1):
        P.box_oriented((lx + sy_s * 0.115, 0.06, 0.058), (0.012, 0, 0), (0, 0.075, 0), (0, 0, 0.016), 'BRASS', 0.2, 0.45, 0.7, wf)
    P.box_oriented((lx, 0.138, 0.058), (0.12, 0, 0), (0, 0.014, 0), (0, 0, 0.016), 'BRASS', 0.2, 0.45, 0.7, wf)
    P.box_oriented((lx, 0.175, 0.058), (0.014, 0, 0), (0, 0.036, 0), (0, 0, 0.013), 'BRASS', 0.2, 0.45, 0.7, wf)
    rc = Vector((lx, 0.225, 0.058))
    cl = P.vert(rc + Vector((-0.012, 0, 0)), 0.25, wf)
    cr = P.vert(rc + Vector(( 0.012, 0, 0)), 0.25, wf)
    sr_ids = []
    for i in range(16):
        ang = 2.0 * math.pi * i / 16.0
        rad = 0.052 if i % 2 == 0 else 0.020
        sr_ids.append(P.vert(rc + Vector((0, rad * math.cos(ang), rad * math.sin(ang))), 0.15 if i % 2 == 0 else 0.60, wf))
    for i in range(16):
        i2 = (i + 1) % 16
        P.tri(sr_ids[i], sr_ids[i2], cl, 'BRASS')
        P.tri(sr_ids[i2], sr_ids[i], cr, 'BRASS')
NEW.append(P.build(recalc=False))

# ---------- 9. THE HERO WEAPON: "SUNFIRE PEACEMAKER" REVOLVER (100% on handslot.r + standalone CowboyRevolver.glb)
# Barrel tuned to gx = 0.74 so in Idle it hangs cleanly above the floor and in side profile stays whole in frame!
def build_revolver(part, origin, w_gun):
    O = Vector(origin)
    def gp(gx, gu, gr):
        return O + Vector((-gx, -gu, gr))

    # 1. Curved Western Walnut Grip + Brass Butt-Cap
    grip_secs = [
        (-0.01,  0.04, 0.035, 0.046),
        (-0.03, -0.04, 0.039, 0.050),
        (-0.06, -0.13, 0.044, 0.056),
        (-0.10, -0.21, 0.050, 0.065),
    ]
    g_rings = []
    for gx, gu, hw_r, hw_x in grip_secs:
        ring = []
        for j in range(8):
            ang = 2.0 * math.pi * j / 8.0
            ca, sa = math.cos(ang), math.sin(ang)
            fv = 0.25 + 0.48 * (0.5 - 0.5 * sa)
            ring.append((gp(gx + hw_x * ca, gu, hw_r * sa), fv, w_gun))
        g_rings.append(ring)
    part.ring_loft(g_rings, 'HAT', cap_start=True, cap_end=False)
    butt_ring = []
    for j in range(8):
        ang = 2.0 * math.pi * j / 8.0
        ca, sa = math.cos(ang), math.sin(ang)
        butt_ring.append((gp(-0.112 + 0.062 * ca, -0.245, 0.046 * sa), 0.25, w_gun))
    part.ring_loft([g_rings[-1], butt_ring], 'BRASS', cap_start=False, cap_end=True)

    # 2. Brass Receiver Frame + Hammer + Trigger Guard
    part.box_oriented(gp(0.035, 0.085, 0.0), Vector((-0.032, 0, 0)), Vector((0, -0.078, 0)), Vector((0, 0, 0.052)), 'BRASS', 0.18, 0.42, 0.72, w_gun)
    part.box_oriented(gp(0.180, 0.168, 0.0), Vector((-0.140, 0, 0)), Vector((0, -0.016, 0)), Vector((0, 0, 0.034)), 'BRASS', 0.15, 0.35, 0.65, w_gun)
    part.box_oriented(gp(0.180, -0.008, 0.0), Vector((-0.140, 0, 0)), Vector((0, -0.018, 0)), Vector((0, 0, 0.036)), 'BRASS', 0.35, 0.50, 0.78, w_gun)
    part.box_oriented(gp(0.315, 0.080, 0.0), Vector((-0.025, 0, 0)), Vector((0, -0.085, 0)), Vector((0, 0, 0.046)), 'BRASS', 0.20, 0.42, 0.72, w_gun)
    part.box_oriented(gp(-0.025, 0.168, 0.0), Vector((-0.038, -0.018, 0)), Vector((0.015, -0.034, 0)), Vector((0, 0, 0.016)), 'BRASS', 0.12, 0.35, 0.65, w_gun)

    tg_pts = [(0.02, -0.025), (0.04, -0.085), (0.12, -0.092), (0.17, -0.025)]
    for (x0, u0), (x1, u1) in zip(tg_pts, tg_pts[1:]):
        part.cyl_along(gp(x0, u0, 0.0), gp(x1, u1, 0.0), 0.014, 0.014, 5, 'BRASS', 0.20, 0.65, Vector((0, 0, 1)), True, 0.0, w_gun)
    part.box_oriented(gp(0.085, -0.048, 0.0), Vector((-0.012, -0.008, 0)), Vector((0.008, -0.024, 0)), Vector((0, 0, 0.009)), 'STEEL', 0.25, 0.5, 0.75, w_gun)

    # 3. Fluted 6-Shot Revolving Cylinder + 6 Glowing Amber Chambers
    NC = 12
    cyl_r0, cyl_r1 = [], []
    for j in range(NC):
        ang = 2.0 * math.pi * j / NC
        rad = 0.084 if j % 2 == 0 else 0.072
        cu, cr = math.cos(ang) * rad, math.sin(ang) * rad
        fv = 0.18 + 0.58 * (0.5 - 0.5 * math.cos(ang))
        cyl_r0.append((gp(0.068, 0.080 + cu, cr), fv, w_gun))
        cyl_r1.append((gp(0.288, 0.080 + cu, cr), fv, w_gun))
    part.ring_loft([cyl_r0, cyl_r1], 'STEEL', cap_start=True, cap_end=True)

    for k_c in range(6):
        ang = 2.0 * math.pi * k_c / 6.0 + math.pi / 6.0
        cu, cr = math.cos(ang) * 0.052, math.sin(ang) * 0.052
        part.cyl_along(gp(0.280, 0.080 + cu, cr), gp(0.296, 0.080 + cu, cr), 0.016, 0.014, 5, 'GLOW', 0.10, 0.45, Vector((0, -1, 0)), True, 0.0, w_gun)

    # 4. Heavy Octagonal Barrel + Under-Barrel Ejector Housing + Brass Muzzle Crown + Glowing Bore & Heat Vent
    part.cyl_along(gp(0.32, 0.125, 0.0), gp(0.71, 0.125, 0.0), 0.046, 0.042, 8, 'STEEL', 0.15, 0.72, Vector((0, -1, 0)), True, math.pi / 8.0, w_gun)
    part.cyl_along(gp(0.695, 0.125, 0.0), gp(0.740, 0.125, 0.0), 0.048, 0.045, 8, 'BRASS', 0.15, 0.65, Vector((0, -1, 0)), True, math.pi / 8.0, w_gun)
    part.cyl_along(gp(0.735, 0.125, 0.0), gp(0.746, 0.125, 0.0), 0.025, 0.022, 6, 'GLOW', 0.05, 0.35, Vector((0, -1, 0)), True, 0.0, w_gun)

    part.cyl_along(gp(0.32, 0.068, 0.0), gp(0.65, 0.068, 0.0), 0.028, 0.025, 6, 'STEEL', 0.28, 0.78, Vector((0, -1, 0)), True, 0.0, w_gun)
    part.cyl_along(gp(0.65, 0.068, 0.0), gp(0.685, 0.068, 0.0), 0.030, 0.022, 6, 'BRASS', 0.18, 0.60, Vector((0, -1, 0)), True, 0.0, w_gun)

    part.box_oriented(gp(0.51, 0.174, 0.0), Vector((-0.17, 0, 0)), Vector((0, -0.010, 0)), Vector((0, 0, 0.018)), 'STEEL', 0.15, 0.35, 0.60, w_gun)
    part.box_oriented(gp(0.69, 0.192, 0.0), Vector((-0.028, 0, 0)), Vector((0, -0.024, 0)), Vector((0, 0, 0.010)), 'BRASS', 0.12, 0.30, 0.60, w_gun)
    for sz in (-1, 1):
        part.box_oriented(gp(0.51, 0.125, sz * 0.043), Vector((-0.145, 0, 0)), Vector((0, -0.008, 0)), Vector((0, 0, 0.005)), 'GLOW', 0.10, 0.25, 0.45, w_gun)

P_gun = Part('Cow_Revolver', {'handslot.r': 1.0})
build_revolver(P_gun, (-0.84, 0.01, 1.105), {'handslot.r': 1.0})
NEW.append(P_gun.build(recalc=False))

# ---------- Join into ONE clean faceted SkinnedMesh "Cowboy_Body" on Rig_Medium & export Cowboy.glb
bpy.ops.object.select_all(action='DESELECT')
allm = [o for o in bpy.data.objects if o.type == 'MESH']
body = OB['Body']
with bpy.context.temp_override(active_object=body, selected_editable_objects=allm, selected_objects=allm, object=body):
    bpy.ops.object.join()

body.name = 'Cowboy_Body'
body.data.name = 'Cowboy_Body'
arm.name = 'Rig_Medium'

body.data.validate(verbose=False)
if 'custom_normal' in body.data.attributes:
    body.data.attributes.remove(body.data.attributes['custom_normal'])
for p in body.data.polygons:
    p.use_smooth = False

for im in list(bpy.data.images):
    if im not in (IMG, EMI):
        bpy.data.images.remove(im)

os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_animations=False,
    export_skins=True,
    export_yup=True,
    export_image_format='AUTO',
)
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print('saved', OUT, 'tris', tris, 'verts', len(body.data.vertices), 'bones', len(arm.data.bones))

# Standalone unrigged CowboyRevolver.glb
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
arm = None
P_standalone = Part('revolver_peacemaker', None)
build_revolver(P_standalone, (0.04, 0.01, 0.055), None)
for i, v in enumerate(P_standalone.v):
    P_standalone.v[i] = Vector((-v.x, -v.y, v.z))
gun_ob = P_standalone.build(recalc=False)
gun_ob.data.validate(verbose=False)
for p in gun_ob.data.polygons:
    p.use_smooth = False
bpy.ops.export_scene.gltf(
    filepath=GUN_OUT,
    export_format='GLB',
    export_animations=False,
    export_skins=False,
    export_yup=True,
    export_image_format='AUTO',
)
print('saved standalone weapon', GUN_OUT)
