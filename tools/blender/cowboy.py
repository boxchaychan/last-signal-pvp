# THE SUNSET DESPERADO ("คาวบอยตะวันเดือด"): Smooth KayKit-style Cowboy Gunslinger MODDED from CC0 KayKit Rogue.glb
# Same 23-bone Rig_Medium skeleton (root, hips, spine, chest, head, upperarm.l/r, lowerarm.l/r, wrist.l/r, hand.l/r,
# handslot.l/r, upperleg.l/r, lowerleg.l/r, foot.l/r, toes.l/r) -> plays every KayKit + Quaternius move incl. 1H_Ranged_Shoot.
# Smooth sculpted vinyl/clay surfaces (high segment counts, beveled edges, smooth normals with sharp colour/crease seams).
# Run:
#   blender --background --python tools/blender/cowboy.py -- [art/tribe3d/people/Cowboy.glb]
import bpy, bmesh, math, sys, os, tempfile
import numpy as np
from mathutils import Vector, Matrix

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
W = H = 1024
BW, BH = W // 8, H // 4
def hx(h):
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5)], dtype=np.float32)

RAMPS = {
    'VEST':        (0, 1, [(0.0, '#4a4658'), (0.4, '#2f2c3b'), (0.75, '#1c1a25'), (1.0, '#0e0d14')], None),
    'SHIRT':       (1, 1, [(0.0, '#ecd7b4'), (0.45, '#c2a276'), (1.0, '#7c5f3d')], None),
    'CRIMSON':     (2, 1, [(0.0, '#e44630'), (0.42, '#aa281a'), (0.78, '#6c140e'), (1.0, '#3b0806')], None),
    'PONCHO':      (4, 1, [(0.0, '#de4d32'), (0.38, '#a42e1d'), (0.75, '#68170f'), (1.0, '#390a07')], None),
    'HAT':         (5, 0, [(0.0, '#9e5c31'), (0.4, '#6f3b1b'), (0.78, '#44200c'), (1.0, '#240f05')], None),
    'LEATHER':     (6, 0, [(0.0, '#8b4e28'), (0.45, '#5c3015'), (1.0, '#2d1408')], None),
    'DARKLEATHER': (7, 2, [(0.0, '#4a3329'), (0.5, '#2b1b15'), (1.0, '#130b08')], None),
    'DARK':        (7, 1, [(0.0, '#383542'), (0.5, '#211f2a'), (1.0, '#0f0e15')], None),
    'BRASS':       (3, 0, [(0.0, '#ffe8a4'), (0.38, '#e4a74c'), (0.75, '#a26a24'), (1.0, '#5e3711')], None),
    'CREAM':       (4, 0, [(0.0, '#fff5da'), (0.5, '#e2c998'), (1.0, '#9c8054')], None),
    'STEEL':       (5, 1, [(0.0, '#bccce0'), (0.38, '#75879f'), (0.75, '#404a5a'), (1.0, '#1e2430')], None),
    'HAIR':        (1, 0, [(0.0, '#46352e'), (0.5, '#281d19'), (1.0, '#120c0a')], None),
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
bsdf.inputs['Roughness'].default_value = 0.60  # silky satin-matte vinyl/clay finish like KayKit
bsdf.inputs['Metallic'].default_value = 0.06
mat.use_backface_culling = False

def uvof(block, fv):
    c, r = RAMPS[block][:2] if isinstance(block, str) else block
    return ((c + 0.5) / 8.0, 1.0 - (r + min(0.985, max(0.015, fv))) / 4.0)

# ---------- Recolour & clean KayKit base parts (keeping their smooth sculpted forms!)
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
        if blk == (0, 0): return 'DARKLEATHER'
        if blk == (3, 0): return 'DARKLEATHER'
    if mesh.startswith('Leg'):
        if blk == (7, 1): return 'DARK'
        if blk == (3, 2):
            return 'BRASS' if lo.z > 0.275 else 'LEATHER'
    return None

for key, ob in OB.items():
    if key == 'Cape':
        continue
    me = ob.data
    if 'custom_normal' in me.attributes:
        me.attributes.remove(me.attributes['custom_normal'])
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
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(52):
            e.smooth = False
    bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(mat)

# ---------- Helper class for smooth sculpted parts (with rounded bevels & clean sharp seams at colour borders)
class Part:
    def __init__(self, name, dw, sharp_deg=48.0):
        self.name, self.dw, self.sharp_deg = name, dw, sharp_deg
        self.v, self.fv, self.w, self.f, self.fb = [], [], [], [], []
    def vert(self, co, fv=0.5, w=None):
        self.v.append(Vector(co))
        self.fv.append(fv)
        self.w.append(w if w is not None else self.dw)
        return len(self.v) - 1
    def face(self, ids, block):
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
            # Center fan cap for smooth shading without n-gon triangulation artifacts
            cs = sum((self.v[idx] for idx in r_ids[0]), Vector((0, 0, 0))) / len(r_ids[0])
            fvs = sum(self.fv[idx] for idx in r_ids[0]) / len(r_ids[0])
            cv = self.vert(cs, fvs, self.w[r_ids[0][0]])
            for j in range(n):
                self.tri(r_ids[0][(j + 1) % n], r_ids[0][j], cv, b0)
        if cap_end:
            b1 = block[-1] if isinstance(block, (list, tuple)) else block
            ce = sum((self.v[idx] for idx in r_ids[-1]), Vector((0, 0, 0))) / len(r_ids[-1])
            fve = sum(self.fv[idx] for idx in r_ids[-1]) / len(r_ids[-1])
            cv = self.vert(ce, fve, self.w[r_ids[-1][0]])
            for j in range(n):
                self.tri(r_ids[-1][j], r_ids[-1][(j + 1) % n], cv, b1)
        return r_ids
    def box_oriented(self, center, ax_x, ax_y, ax_z, block, fv_top=0.22, fv_side=0.52, fv_bot=0.82, w=None, bev=0.20):
        c = Vector(center); x = Vector(ax_x); y = Vector(ax_y); z = Vector(ax_z)
        b = min(0.35, max(0.08, bev))
        s = 1.0 - b
        oct_pts = [(-1, -s), (-s, -1), (s, -1), (1, -s), (1, s), (s, 1), (-s, 1), (-1, s)]
        rings = []
        for kz, rk, fv in ((-1.0, 1.0 - 0.55 * b, fv_bot), (-s, 1.0, fv_side * 1.15), (s, 1.0, fv_side * 0.9), (1.0, 1.0 - 0.55 * b, fv_top)):
            ring = []
            for kx, ky in oct_pts:
                ring.append((c + x * (kx * rk) + y * (ky * rk) + z * kz, min(0.95, max(0.08, fv)), w))
            rings.append(ring)
        self.ring_loft(rings, block, cap_start=True, cap_end=True)
    def cyl_along(self, p0, p1, r0, r1, sides, block, f0=0.24, f1=0.74, up_hint=Vector((0, -1, 0)), caps=True, twist=0.0, w=None, bevel_caps=True):
        p0, p1 = Vector(p0), Vector(p1)
        axis = (p1 - p0)
        L = axis.length
        if L < 1e-6: return
        T = axis.normalized()
        U = up_hint - T * up_hint.dot(T)
        if U.length < 1e-4:
            U = Vector((0, 0, 1)) - T * T.z
        U.normalize()
        S = T.cross(U).normalized()
        sides = max(sides, 12)
        if bevel_caps and caps and min(r0, r1) > 0.008 and L > 0.015:
            bd = min(0.22 * L, 0.25 * min(r0, r1))
            stops = [
                (p0, r0 * 0.78, 0.95),
                (p0 + T * bd, r0, 1.0),
                (p1 - T * bd, r1, 1.0),
                (p1, r1 * 0.78, 0.95),
            ]
        else:
            stops = [(p0, r0, 1.0), (p1, r1, 1.0)]
        rings = []
        for p, rad, _ in stops:
            ring = []
            for j in range(sides):
                ang = twist + 2.0 * math.pi * j / sides
                ca, sa = math.cos(ang), math.sin(ang)
                nrm = U * ca + S * sa
                fv = f0 + (f1 - f0) * (0.5 - 0.5 * ca)
                ring.append((p + nrm * rad, fv, w))
            rings.append(ring)
        return self.ring_loft(rings, block, cap_start=caps and r0 > 1e-4, cap_end=caps and r1 > 1e-4)
    def bullet_shell(self, p_base, p_case_end, p_tip, rad, w=None):
        p_base, p_case_end, p_tip = Vector(p_base), Vector(p_case_end), Vector(p_tip)
        self.cyl_along(p_base, p_case_end, rad, rad, 14, 'BRASS', 0.16, 0.62, Vector((0, -1, 0)), True, 0.0, w, True)
        # Smooth curved ogive bullet tip (3 intermediate rings!)
        axis = p_tip - p_case_end
        T = axis.normalized()
        U = Vector((0, -1, 0)) - T * T.y
        if U.length < 1e-4: U = Vector((1, 0, 0))
        U.normalize(); S = T.cross(U).normalized()
        rings = []
        for t in (0.0, 0.42, 0.76, 0.95):
            r = rad * 0.90 * math.sqrt(max(0.04, 1.0 - t * t))
            ring = []
            for j in range(14):
                ang = 2.0 * math.pi * j / 14.0
                ca, sa = math.cos(ang), math.sin(ang)
                ring.append((p_case_end + axis * t + (U * ca + S * sa) * r, 0.20 + 0.50 * (0.5 - 0.5 * ca), w))
            rings.append(ring)
        self.ring_loft(rings, 'STEEL', cap_start=False, cap_end=True)
    def smooth_lock(self, root, tip, w0, th0, bend, sides=12, rings_n=7, block='HAIR', tip_block=None, f0=0.28, f1=0.78, n_ref=Vector((0, 1, 0)), w=None):
        root, tip, bend = Vector(root), Vector(tip), Vector(bend)
        mid = 0.5 * (root + tip) + bend
        rings = []
        for i in range(rings_n):
            t = i / (rings_n - 1) * 0.94
            c = (1 - t)**2 * root + 2 * (1 - t) * t * mid + t**2 * tip
            T = (2 * (1 - t) * (mid - root) + 2 * t * (tip - mid)).normalized()
            S = T.cross(n_ref)
            S = (S if S.length > 1e-4 else T.cross(Vector((1, 0, 0)))).normalized()
            N = S.cross(T).normalized()
            # Plump smooth teardrop profile (swells slightly at t=0.2, tapers smoothly to a soft rounded tip!)
            k = math.sin(math.pi * (0.18 + 0.78 * t)) * (1.0 - 0.45 * t)
            ring = []
            for j in range(sides):
                ang = 2.0 * math.pi * j / sides
                ring.append((c + S * (w0 * 0.5 * k * math.cos(ang)) + N * (th0 * 0.5 * k * math.sin(ang)), f0 + (f1 - f0) * t, w))
            rings.append(ring)
        r_ids = self.ring_loft(rings, [tip_block if (tip_block and i >= rings_n - 2) else block for i in range(rings_n - 1)], cap_start=True, cap_end=False)
        tp_v = self.vert(tip, f1, w)
        for j in range(sides):
            self.tri(r_ids[-1][j], r_ids[-1][(j + 1) % sides], tp_v, tip_block or block)
    def build(self, recalc=True):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        me.update()
        uv = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            blk = self.fb[p.index]
            for li in p.loop_indices:
                uv.data[li].uv = uvof(blk, self.fv[me.loops[li].vertex_index])
        bm = bmesh.new(); bm.from_mesh(me)
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.faces.ensure_lookup_table()
        for f in bm.faces:
            f.smooth = True
        thr = math.radians(self.sharp_deg)
        for e in bm.edges:
            if len(e.link_faces) == 2:
                f0, f1 = e.link_faces[0], e.link_faces[1]
                # Sharp crease ONLY across distinct colour/material blocks or genuinely sharp corners (> sharp_deg)
                if self.fb[f0.index] != self.fb[f1.index] or e.calc_face_angle(0) > thr:
                    e.smooth = False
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

# ---------- 1. Smooth Split-Tail Western Duster Coat Back (subdivided + smooth shaded, tucked cleanly under Poncho)
cape = OB['Cape']
cme = cape.data
if 'custom_normal' in cme.attributes:
    cme.attributes.remove(cme.attributes['custom_normal'])
# Subdivide Rogue_Cape once while preserving vertex group weights so the duster coat curves silky-smooth!
with bpy.context.temp_override(object=cape, active_object=cape, selected_objects=[cape]):
    sub = cape.modifiers.new('sub', 'SUBSURF')
    sub.levels = 1; sub.render_levels = 1
    # Move subsurf above armature and apply
    bpy.ops.object.modifier_move_to_index(modifier='sub', index=0)
    bpy.ops.object.modifier_apply(modifier='sub')

cme = cape.data
ZT = 1.18
def duster_zb(x):
    # Smooth cosine-blended split-tail curve (no harsh jagged corners!)
    a = abs(x)
    if a < 0.26:
        t = a / 0.26
        return 0.54 - (0.54 - 0.14) * (0.5 - 0.5 * math.cos(math.pi * t))
    else:
        t = min(1.0, (a - 0.26) / 0.22)
        return 0.14 + (0.29 - 0.14) * (0.5 - 0.5 * math.cos(math.pi * t))

for v in cme.vertices:
    z0 = 0.094
    k = max(0.0, min(1.15, (1.236 - v.co.z) / (1.236 - z0)))
    v.co.z = ZT - k * (ZT - duster_zb(v.co.x))
    v.co.x *= 0.94
    tuck = min(1.0, max(0.0, (v.co.z - 0.62) / 0.26))
    v.co.y = v.co.y * (1.0 - 0.36 * tuck) + 0.24 * (0.36 * tuck)
    v.co.x *= (1.0 - 0.14 * tuck)

cuv = cme.uv_layers.active
for p in cme.polygons:
    p.use_smooth = True
    for li in p.loop_indices:
        vz = cme.vertices[cme.loops[li].vertex_index].co.z
        cuv.data[li].uv = uvof('VEST', 0.30 + 0.56 * max(0.0, min(1.0, (ZT - vz) / ZT)))
cme.materials.clear(); cme.materials.append(mat)

gn_cape = {g.index: g.name for g in cape.vertex_groups}
CW = [({gn_cape[g.group]: g.weight for g in v.groups if g.weight > 0.01}, v.co.copy()) for v in cme.vertices]
def cape_w(co):
    return min(CW, key=lambda q: (q[1] - co).length_squared)[0]

P = Part('Cow_DusterLining', None, sharp_deg=60)
l_ids = [P.vert(v.co + Vector((0, -0.012, 0)), 0.25 + 0.58 * max(0.0, min(1.0, (ZT - v.co.z) / ZT)), CW[v.index][0]) for v in cme.vertices]
for p in cme.polygons:
    P.face([l_ids[i] for i in reversed(p.vertices)], 'CRIMSON')
P.box_oriented((0, 0.376, 0.61), (0.155, 0, 0), (0, 0.016, 0), (0, 0, 0.032), 'LEATHER', 0.3, 0.5, 0.75, cape_w(Vector((0, 0.37, 0.61))), bev=0.28)
for sx in (-1, 1):
    P.cyl_along((sx * 0.115, 0.384, 0.61), (sx * 0.115, 0.404, 0.61), 0.022, 0.018, 16, 'BRASS', 0.15, 0.65, Vector((0, 0, 1)), True, 0.0, cape_w(Vector((sx * 0.12, 0.38, 0.61))))
NEW.append(P.build(recalc=False))

# ---------- 2. Smooth Sculpted Outlaw Head: Rounded Skull + Soft Plump Hair Locks + Sleek Rounded Eyes + Smooth Bandana
P = Part('Cow_Skull', HEADW, sharp_deg=65)
HC = Vector((0.0, -0.02, 1.63))
RA, RB_F, RB_B, RC, PW = 0.442, 0.438, 0.442, 0.382, 2.25
NS, NR = 40, 16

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
    ymid = 0.5 * (P.v[rows[NR // 2][j]].y + P.v[rows[NR // 2][j2]].y)
    blk_col = 'VOID' if ymid < -0.06 else 'HAIR'
    P.tri(tp, rows[0][j], rows[0][j2], 'HAIR')
    P.tri(bt, rows[-1][j2], rows[-1][j], blk_col)
    for i in range(NR - 2):
        zc = 0.5 * (P.v[rows[i][j]].z + P.v[rows[i + 1][j]].z)
        b = 'VOID' if (ymid < -0.08 and zc > 1.44) else 'HAIR'
        P.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j2], rows[i][j2], b)
NEW.append(P.build())

# Plump Smooth-Curved Outlaw Hair Locks (soft rounded locks like KayKit hair!)
P = Part('Cow_HairLocks', HEADW, sharp_deg=65)
for sx in (-1, 1):
    P.smooth_lock((sx * 0.42, -0.15, 1.72), (sx * 0.48, -0.20, 1.41), 0.135, 0.105, (sx * 0.035, -0.02, -0.01), 12, 7, 'HAIR', None, 0.28, 0.78, Vector((sx, 0, 0)), HEADW)
    P.smooth_lock((sx * 0.43,  0.05, 1.70), (sx * 0.52,  0.16, 1.39), 0.165, 0.120, (sx * 0.035,  0.02, -0.01), 12, 7, 'HAIR', None, 0.28, 0.78, Vector((sx, 0, 0)), HEADW)
    P.smooth_lock((sx * 0.34,  0.29, 1.66), (sx * 0.42,  0.46, 1.37), 0.185, 0.130, (sx * 0.020,  0.04, -0.01), 12, 7, 'HAIR', None, 0.28, 0.78, Vector((0, 1, 0)), HEADW)
for x0 in (-0.17, 0.0, 0.17):
    P.smooth_lock((x0, 0.37, 1.64), (x0 * 1.18, 0.54, 1.34), 0.205, 0.140, (0, 0.04, -0.01), 12, 7, 'HAIR', None, 0.28, 0.78, Vector((0, 1, 0)), HEADW)
NEW.append(P.build())

# Smooth Sleek Rounded-Corner Glowing Amber "Deadeye" Eyes (strictly planar per eye so 100% clean, with soft curved silhouette!)
P = Part('Cow_Eyes', HEADW, sharp_deg=60)
for sx in (-1, 1):
    def eye_plane(u, v_up):
        x = sx * (0.080 + (0.328 - 0.080) * u)
        y = -0.466 + 0.048 * u + 0.010 * v_up
        z = 1.608 + 0.042 * u + 0.070 * v_up
        return Vector((x, y, z))
    # Smooth 12-point fierce rounded-eye contour + center fan
    contour_uv = [
        (0.02, 0.18), (0.00, 0.45), (0.06, 0.82), (0.18, 0.98),
        (0.52, 1.03), (0.86, 1.00), (0.98, 0.86), (1.00, 0.55),
        (0.94, 0.18), (0.80, 0.02), (0.46, -0.02), (0.14, 0.02),
    ]
    c_id = P.vert(eye_plane(0.50, 0.52), 0.06)
    r_ids = [P.vert(eye_plane(u, v), 0.12 + 0.30 * (1.0 - v)) for u, v in contour_uv]
    for k in range(len(r_ids)):
        k2 = (k + 1) % len(r_ids)
        if sx > 0:
            P.tri(r_ids[k], c_id, r_ids[k2], 'GLOW')
        else:
            P.tri(r_ids[k2], c_id, r_ids[k], 'GLOW')
NEW.append(P.build(recalc=True))

# Smooth Molded Crimson Outlaw Bandana Mask (48 radial segments x 9 smooth vertical rings + rolled top collar!)
P = Part('Cow_Bandana', None, sharp_deg=56)
NA_B = 48
def bandana_ring(s):
    # s in 0..1 from top nose-bridge rim down to gold kerchief tip
    pts = []
    for i in range(NA_B):
        ang = 2.0 * math.pi * i / NA_B
        sa, ca = math.sin(ang), math.cos(ang)  # ca: +1 back, -1 front
        frontness = max(0.0, -ca)
        # Smooth interpolation of radius & height so jaw curves like soft cloth!
        rx_top, ry_top = 0.456, 0.456
        rx_bot, ry_bot = 0.332 + 0.028 * frontness, 0.335 + 0.048 * frontness
        # Gentle organic inward curve along s
        curve = s ** 1.15
        belly = math.sin(math.pi * s) * 0.016
        rx = rx_top + (rx_bot - rx_top) * curve + belly
        ry = ry_top + (ry_bot - ry_top) * curve + belly
        z_top = 1.488 + 0.098 * (frontness ** 1.65) - 0.014 * (abs(sa) ** 2)
        z_bot = 1.215 - 0.165 * (frontness ** 2.2)
        z = z_top + (z_bot - z_top) * (s ** 1.05)
        y_extra = (-0.042 * (1.0 - 0.2 * s)) * (frontness ** (3.6 - 1.4 * s))
        fv = 0.20 + 0.44 * s + 0.14 * (1.0 - frontness) * (1.0 - s)
        if s >= 0.86:
            fv = 0.26 + 0.18 * (s - 0.86) / 0.14
        k_ch = max(0.0, (s - 0.55) / 0.45) * 0.22
        w = {'head': 1.0 - k_ch, 'chest': k_ch} if k_ch > 0 else HEADW
        pts.append((Vector((rx * sa, ry * ca + y_extra, z)), fv, w))
    return pts

b_s_list = [0.0, 0.14, 0.30, 0.48, 0.66, 0.85, 0.86, 1.0]
b_blks   = ['CRIMSON', 'CRIMSON', 'CRIMSON', 'CRIMSON', 'CRIMSON', 'BRASS', 'BRASS']
b_rings = [bandana_ring(s) for s in b_s_list]
# Smooth rolled top rim inward
top_roll1 = [(co * Vector((0.96, 0.96, 1.0)) + Vector((0, 0.006, 0.008)), 0.32, HEADW) for co, _, _ in b_rings[0]]
top_roll2 = [(co * Vector((0.87, 0.87, 1.0)) + Vector((0, 0.015, -0.012)), 0.78, HEADW) for co, _, _ in b_rings[0]]
P.ring_loft([top_roll2, top_roll1] + b_rings, ['CRIMSON', 'CRIMSON'] + b_blks)

# Smooth pillowed rear knot + two soft curved cloth tails
P.box_oriented((0.0, 0.42, 1.38), (0.066, 0, 0), (0, 0.052, 0), (0, 0, 0.056), 'CRIMSON', 0.24, 0.46, 0.76, HEADW, bev=0.34)
for sx, dx, dz in ((-1, -0.18, -0.23), (1, 0.15, -0.19)):
    P.smooth_lock((sx * 0.04, 0.45, 1.37), (sx * 0.04 + dx, 0.69, 1.37 + dz), 0.098, 0.046, (sx * 0.02, 0.03, 0.02),
                  12, 7, 'CRIMSON', 'BRASS', 0.26, 0.34, Vector((0, 0, 1)), HEADW)
NEW.append(P.build())

# ---------- 3. SMOOTH SCULPTED WESTERN CATTLEMAN HAT (56 radial segments, rolled smooth brim, creamy curved twin-peak crown!)
P = Part('Cow_Hat', HEADW, sharp_deg=55)
HAT_M = Matrix.Translation((0.0, -0.025, 1.79)) @ Matrix.Rotation(math.radians(-5.0), 4, 'X') @ Matrix.Rotation(math.radians(2.5), 4, 'Y')
def hp(x, y, z):
    return HAT_M @ Vector((x, y, z))

NH = 56
def brim_pt(ang, rad_share, z_off=0.0):
    sa, ca = math.sin(ang), math.cos(ang)
    rx0, ry0 = 0.485, 0.525
    rx1, ry1 = 0.95, 0.90
    rx = rx0 + (rx1 - rx0) * rad_share
    ry = ry0 + (ry1 - ry0) * rad_share
    side_curl = 0.26 * (abs(sa) ** 1.85) * (rad_share ** 1.45)
    front_dip = -0.105 * (max(0.0, -ca) ** 1.7) * (rad_share ** 1.25)
    back_lift = 0.06 * (max(0.0, ca) ** 1.7) * (rad_share ** 1.3)
    z = side_curl + front_dip + back_lift + z_off
    return hp(rx * sa, ry * ca, z)

brim_specs = [
    # (rad_share, z_off, fv, block_to_next)
    (-0.18, -0.030, 0.92, 'DARKLEATHER'),
    ( 0.00, -0.032, 0.86, 'HAT'),
    ( 0.28, -0.031, 0.82, 'HAT'),
    ( 0.56, -0.028, 0.78, 'HAT'),
    ( 0.82, -0.024, 0.73, 'HAT'),
    ( 0.95, -0.019, 0.68, 'BRASS'),
    ( 1.00, -0.006, 0.52, 'BRASS'),
    ( 1.022, 0.010, 0.34, 'BRASS'),
    ( 1.00,  0.026, 0.24, 'BRASS'),
    ( 0.94,  0.035, 0.28, 'HAT'),
    ( 0.76,  0.030, 0.35, 'HAT'),
    ( 0.50,  0.024, 0.43, 'HAT'),
    ( 0.24,  0.020, 0.50, 'HAT'),
    ( 0.00,  0.018, 0.56, None),
]
brim_rings = []
brim_blks = []
for r_sh, zo, fv, blk_next in brim_specs:
    ring = []
    for i in range(NH):
        ang = 2.0 * math.pi * i / NH
        if r_sh < 0:
            co = hp(0.35 * math.sin(ang), 0.38 * math.cos(ang), zo)
        else:
            co = brim_pt(ang, r_sh, zo)
        ring.append((co, fv, HEADW))
    brim_rings.append(ring)
    if blk_next:
        brim_blks.append(blk_next)
P.ring_loft(brim_rings, brim_blks)

def crown_ring(t, fv, inset=0.0):
    pts = []
    for i in range(NH):
        ang = 2.0 * math.pi * i / NH
        sa, ca = math.sin(ang), math.cos(ang)
        frontness = max(0.0, -ca)
        # Smooth sinusoidal Cattleman front pinch & twin top arches (C1 smooth everywhere!)
        pinch = (0.5 - 0.5 * math.cos(math.pi * frontness)) * (0.35 + 0.65 * (sa * sa))
        taper_x = 1.0 - 0.23 * (t ** 1.15) - 0.19 * (t ** 1.3) * pinch
        taper_y = 1.0 - 0.15 * (t ** 1.18)
        # Soft rounded dome roll near t=1.0!
        dome_in = 0.045 * max(0.0, (t - 0.82) / 0.18) ** 1.6
        rx = (0.49 * taper_x - dome_in) + inset
        ry = (0.53 * taper_y - dome_in) + inset
        twin_arch = 0.085 * (t ** 1.4) * (sa * sa) - 0.052 * (t ** 1.5) * (ca * ca)
        z = 0.015 + 0.555 * math.sin(0.5 * math.pi * min(1.0, t * 0.96)) / math.sin(0.5 * math.pi * 0.96) * t ** 0.15 if False else (0.015 + 0.55 * t + twin_arch - 0.018 * max(0.0, (t - 0.85) / 0.15) ** 2)
        pts.append((hp(rx * sa, ry * ca, z), fv, HEADW))
    return pts

# Smooth Crimson Hatband (with rounded top & bottom roll)
hb_r0 = crown_ring(0.01, 0.58, 0.012)
hb_r1 = crown_ring(0.04, 0.45, 0.019)
hb_r2 = crown_ring(0.19, 0.24, 0.018)
hb_r3 = crown_ring(0.22, 0.38, 0.010)
P.ring_loft([hb_r0, hb_r1, hb_r2, hb_r3], ['CRIMSON', 'CRIMSON', 'CRIMSON'])

# Smooth Multi-Ring Crown Body + Rounded Roll into Center Cattleman Crease
cr_rings = [
    crown_ring(0.21, 0.62, 0.0),
    crown_ring(0.38, 0.52, 0.0),
    crown_ring(0.56, 0.43, 0.0),
    crown_ring(0.74, 0.34, 0.0),
    crown_ring(0.89, 0.26, 0.0),
    crown_ring(0.97, 0.21, 0.0),
    crown_ring(1.00, 0.20, 0.0),
]
# Smooth roll inward across the twin ridges into the Cattleman center valley
for k_in, (r_scale, z_drop, fv_in) in enumerate(((0.72, 0.015, 0.25), (0.44, 0.055, 0.38), (0.20, 0.105, 0.55), (0.06, 0.130, 0.66))):
    ring = []
    for i in range(NH):
        ang = 2.0 * math.pi * i / NH
        sa, ca = math.sin(ang), math.cos(ang)
        frontness = max(0.0, -ca)
        rx = (0.35 * r_scale) * (1.0 - 0.22 * frontness)
        ry = 0.43 * (0.68 + 0.32 * r_scale)
        twin_arch = 0.085 * (sa * sa) * r_scale - 0.052 * (ca * ca) * r_scale
        z = 0.545 + twin_arch - z_drop - 0.02 * frontness * (1.0 - r_scale)
        ring.append((hp(rx * sa, ry * ca, z), fv_in, HEADW))
    cr_rings.append(ring)

P.ring_loft(cr_rings, 'HAT', cap_start=False, cap_end=True)

# Beveled Brass Hatband Buckle + Stitched Leather Cartridge Loops + 3 Smooth Rounded Brass/Steel Cartridges
P.box_oriented(hp(0.18, -0.534, 0.085), (HAT_M.to_3x3() @ Vector((0.066, 0.02, 0))), (HAT_M.to_3x3() @ Vector((-0.006, 0.022, 0))), (HAT_M.to_3x3() @ Vector((0, 0, 0.058))), 'BRASS', 0.15, 0.35, 0.70, HEADW, bev=0.28)
P.box_oriented(hp(0.18, -0.545, 0.085), (HAT_M.to_3x3() @ Vector((0.035, 0.01, 0))), (HAT_M.to_3x3() @ Vector((-0.005, 0.016, 0))), (HAT_M.to_3x3() @ Vector((0, 0, 0.032))), 'DARKLEATHER', 0.5, 0.6, 0.8, HEADW, bev=0.28)
for ang_deg in (-130, -144, -158):
    ar = math.radians(ang_deg)
    bx, by = 0.495 * math.sin(ar), 0.535 * math.cos(ar)
    tilt = Vector((-0.022 * math.cos(ar), 0.022 * math.sin(ar), 0.0))
    P.bullet_shell(
        hp(bx, by, 0.048),
        hp(bx * 0.962 + tilt.x, by * 0.962 + tilt.y, 0.192),
        hp(bx * 0.944 + tilt.x * 1.35, by * 0.944 + tilt.y * 1.35, 0.262),
        0.022, HEADW,
    )
    # Snug leather holder loop around each cartridge on the hatband
    P.cyl_along(
        hp(bx * 0.985 + tilt.x * 0.35, by * 0.985 + tilt.y * 0.35, 0.088),
        hp(bx * 0.975 + tilt.x * 0.55, by * 0.975 + tilt.y * 0.55, 0.132),
        0.026, 0.026, 14, 'DARKLEATHER', 0.35, 0.75, Vector((0, -1, 0)), True, 0.0, HEADW,
    )
NEW.append(P.build())

# ---------- 4. C-Infinity Smooth Flowing Western Serape Poncho (zero derivative kinks!) + Clean Sheriff Star
P = Part('Cow_Poncho', None, sharp_deg=58)
NP = 64
def poncho_w(co):
    ax = abs(co.x)
    arm_k = min(0.82, max(0.0, (ax - 0.22) / 0.28)) if co.z > 0.92 else min(0.35, max(0.0, (ax - 0.28) / 0.30))
    sp_k = min(0.45, max(0.0, (1.02 - co.z) / 0.30)) * (1.0 - arm_k)
    ch_k = max(0.0, 1.0 - arm_k - sp_k)
    ab = 'upperarm.l' if co.x >= 0 else 'upperarm.r'
    return {'chest': ch_k, 'spine': sp_k, ab: arm_k}

def poncho_pt(ang, s):
    sa, ca = math.sin(ang), math.cos(ang)
    # Pure C-infinity smooth trigonometric harmonics around 360 deg (zero |ca| or max(0,..) cusps!)
    f_w = 0.5 - 0.5 * ca   # 1 at front (ang=pi), 0 at back (ang=0)
    b_w = 0.5 + 0.5 * ca   # 1 at back, 0 at front
    l_w = 0.5 + 0.5 * sa   # 1 at left (+X), 0 at right (-X)
    r_w = 0.5 - 0.5 * sa   # 1 at right (-X), 0 at left (+X)
    nx, ny, nz = 0.31 * sa, 0.02 + 0.30 * ca, 1.235
    rx_ell = 0.55 * l_w + 0.49 * r_w
    ry_ell = 0.435 * f_w + 0.450 * b_w
    hx_out = rx_ell * sa + 0.035 * (f_w ** 2)
    hy_out = ry_ell * ca + 0.015 - 0.022 * (f_w ** 2) * l_w
    # Smooth asymmetric Western poncho hem: low V-drape front-left & back, higher cut over right gun-hand!
    hz_out = (
        0.90
        - 0.145 * (f_w ** 2)
        - 0.125 * (b_w ** 2)
        + 0.145 * (sa * sa) * (0.35 * l_w + 1.0 * r_w)
        - 0.035 * f_w * l_w
    )
    p = Vector((nx, ny, nz)).lerp(Vector((hx_out, hy_out, hz_out)), s)
    arch = math.sin(math.pi * min(1.0, s * 1.10))
    p.z += 0.088 * arch * (0.42 + 0.58 * (sa * sa))
    p.x += 0.048 * arch * sa
    p.y += 0.038 * arch * ca
    return p

p_s_list = [0.0, 0.18, 0.36, 0.55, 0.74, 0.75, 0.87, 0.88, 0.98, 1.0]
p_blks   = ['PONCHO', 'PONCHO', 'PONCHO', 'PONCHO', 'CREAM', 'CREAM', 'BRASS', 'BRASS', 'BRASS']
p_top_rings = []
for s in p_s_list:
    fv = 0.24 + 0.42 * s if s < 0.745 else (0.30 if s < 0.875 else 0.36)
    ring = []
    for i in range(NP):
        co = poncho_pt(2.0 * math.pi * i / NP, s)
        ring.append((co, fv, poncho_w(co)))
    p_top_rings.append(ring)

p_hem_mid, p_hem_bot, p_in_ring = [], [], []
for i in range(NP):
    ang = 2.0 * math.pi * i / NP
    co_out = poncho_pt(ang, 1.0)
    co_in  = poncho_pt(ang, 0.28)
    w_o = poncho_w(co_out)
    p_hem_mid.append((co_out + Vector((0.005 * math.sin(ang), 0.005 * math.cos(ang), -0.012)), 0.52, w_o))
    p_hem_bot.append((co_out + Vector((-0.015 * math.sin(ang), -0.015 * math.cos(ang), -0.024)), 0.68, w_o))
    p_in_ring.append((co_in + Vector((0, 0, -0.028)), 0.88, poncho_w(co_in)))

P.ring_loft(p_top_rings + [p_hem_mid, p_hem_bot, p_in_ring],
            p_blks + ['BRASS', 'BRASS', 'CRIMSON'])
NEW.append(P.build())

# Smooth Beveled 6-Pointed Brass Sheriff Star Badge seated cleanly on the smooth crimson poncho chest
P = Part('Cow_StarBadge', CHESTW, sharp_deg=50)
ang_st = math.radians(152)
p_st0 = poncho_pt(ang_st, 0.48)
p_st_u = poncho_pt(ang_st, 0.38) - poncho_pt(ang_st, 0.58)
p_st_r = poncho_pt(ang_st + 0.10, 0.48) - poncho_pt(ang_st - 0.10, 0.48)
sn = p_st_r.cross(p_st_u).normalized()
if sn.y > 0: sn = -sn
su = p_st_u.normalized()
sr = su.cross(sn).normalized()
sc = p_st0 + sn * 0.016
c_front = P.vert(sc + sn * 0.022, 0.10)
c_back  = P.vert(sc - sn * 0.010, 0.75)
star_ring = []
for i in range(12):
    ang = 2.0 * math.pi * i / 12.0
    rad = 0.088 if i % 2 == 0 else 0.040
    pt = sc + (su * math.cos(ang) + sr * math.sin(ang)) * rad
    star_ring.append(P.vert(pt, 0.18 if i % 2 == 0 else 0.55))
for i in range(12):
    i2 = (i + 1) % 12
    P.tri(star_ring[i], star_ring[i2], c_front, 'BRASS')
    P.tri(star_ring[i2], star_ring[i], c_back, 'BRASS')
    if i % 2 == 0:
        ang = 2.0 * math.pi * i / 12.0
        pt = sc + (su * math.cos(ang) + sr * math.sin(ang)) * 0.094
        P.cyl_along(pt - sn * 0.005, pt + sn * 0.012, 0.013, 0.010, 12, 'BRASS', 0.14, 0.55, su)
NEW.append(P.build(recalc=False))

# ---------- 5. Smooth Cross-Torso Bullet Bandolier
P = Part('Cow_Bandolier', None, sharp_deg=55)
NB = 36
b_ring_a, b_ring_b = [], []
for i in range(NB):
    ang = 2.0 * math.pi * i / NB
    sa, ca = math.sin(ang), math.cos(ang)
    z_mid = 0.88 + 0.27 * sa
    rx, ry = 0.355, 0.345 if ca < 0 else 0.340
    co = Vector((rx * sa, ry * ca, z_mid))
    if co.y < 0 and co.z < 0.98:
        co.y -= 0.024 * min(1.0, (0.98 - co.z) / 0.12) * min(1.0, -co.y / 0.15)
    nrm = Vector((sa, ca, 0.0)).normalized()
    w = {'chest': min(1.0, max(0.0, (z_mid - 0.72) / 0.35)), 'spine': min(1.0, max(0.0, (1.07 - z_mid) / 0.35))}
    b_ring_a.append((co + Vector((0, 0, 0.036)) + nrm * 0.012, 0.35, w))
    b_ring_b.append((co - Vector((0, 0, 0.036)) + nrm * 0.012, 0.65, w))
P.ring_loft([b_ring_a, b_ring_b], 'DARKLEATHER')
for ang_deg in (-168, -148, -128, -108):
    ang = math.radians(ang_deg)
    sa, ca = math.sin(ang), math.cos(ang)
    z_mid = 0.88 + 0.27 * sa
    co = Vector((0.355 * sa, 0.345 * ca - 0.024, z_mid))
    w = {'chest': min(1.0, max(0.0, (z_mid - 0.72) / 0.35)), 'spine': min(1.0, max(0.0, (1.07 - z_mid) / 0.35))}
    P.bullet_shell(co + Vector((0.018, -0.026, 0.042)), co + Vector((-0.012, -0.026, -0.022)), co + Vector((-0.024, -0.024, -0.048)), 0.018, w)
NEW.append(P.build())

# ---------- 6. Smooth Molded Leather Gunslinger Vambraces / Forearm Cuffs (24 radial segments!)
P = Part('Cow_Gauntlets', None, sharp_deg=55)
NG_ARM = 24
for sx, bn, wbn in ((-1, 'lowerarm.r', 'wrist.r'), (1, 'lowerarm.l', 'wrist.l')):
    w_fore = {bn: 0.85, wbn: 0.15}
    w_cuff = {bn: 1.0}
    r_wrist, r_m1, r_m2, r_flare, r_trim, r_in = [], [], [], [], [], []
    for j in range(NG_ARM):
        ang = 2.0 * math.pi * j / NG_ARM
        cy, cz = math.cos(ang), math.sin(ang)
        fv = 0.25 + 0.50 * (0.5 - 0.5 * cz)
        # Smooth cosine V-notch flare on top of cuff
        flare_x = sx * (0.455 - 0.042 * (max(0.0, cz) ** 1.6))
        r_wrist.append((Vector((sx * 0.72, 0.132 * cy, 1.107 + 0.132 * cz)), fv, w_fore))
        r_m1.append((Vector((sx * 0.64, 0.138 * cy, 1.107 + 0.138 * cz)), fv, w_cuff))
        r_m2.append((Vector((sx * 0.54, 0.148 * cy, 1.107 + 0.148 * cz)), fv, w_cuff))
        r_flare.append((Vector((flare_x, 0.162 * cy, 1.107 + 0.162 * cz)), fv * 0.85, w_cuff))
        r_trim.append((Vector((flare_x - sx * 0.022, 0.164 * cy, 1.107 + 0.164 * cz)), 0.28, w_cuff))
        r_in.append((Vector((flare_x - sx * 0.010, 0.148 * cy, 1.107 + 0.148 * cz)), 0.72, w_cuff))
    rings_g = [r_wrist, r_m1, r_m2, r_flare, r_trim, r_in]
    if sx < 0:
        rings_g = [[(p, f, w) for p, f, w in reversed(r)] for r in rings_g]
    P.ring_loft(rings_g, ['LEATHER', 'LEATHER', 'LEATHER', 'BRASS', 'BRASS'])
    P.cyl_along((sx * 0.60, 0.0, 1.245), (sx * 0.60, 0.0, 1.270), 0.025, 0.016, 16, 'BRASS', 0.15, 0.60, Vector((0, -1, 0)), True, 0.0, w_cuff)
NEW.append(P.build())

# ---------- 7. Smooth Gunfighter Belt + Beveled Longhorn Buckle + Smooth Molded Leather Holsters
P = Part('Cow_GunbeltHolsters', None, sharp_deg=55)
W_BELT = {'hips': 0.75, 'spine': 0.25}
NG = 40
gb_in_top, gb_top, gb_mid, gb_bot, gb_in_bot = [], [], [], [], []
for i in range(NG):
    ang = 2.0 * math.pi * i / NG
    sa, ca = math.sin(ang), math.cos(ang)
    z_c = 0.545 + 0.045 * sa - 0.015 * (0.5 - 0.5 * ca)
    rx, ry = 0.405, 0.355
    gb_in_top.append((Vector((rx * 0.90 * sa, ry * 0.90 * ca, z_c + 0.044)), 0.85, W_BELT))
    gb_top.append((Vector((rx * 0.99 * sa, ry * 0.99 * ca, z_c + 0.048)), 0.30, W_BELT))
    gb_mid.append((Vector((rx * 1.02 * sa, ry * 1.02 * ca, z_c)), 0.48, W_BELT))
    gb_bot.append((Vector((rx * 1.01 * sa, ry * 1.01 * ca, z_c - 0.048)), 0.68, W_BELT))
    gb_in_bot.append((Vector((rx * 0.92 * sa, ry * 0.92 * ca, z_c - 0.044)), 0.85, W_BELT))
P.ring_loft([gb_in_top, gb_top, gb_mid, gb_bot, gb_in_bot], ['DARKLEATHER', 'LEATHER', 'LEATHER', 'DARKLEATHER'])

# Smooth Beveled Brass Longhorn Belt Buckle + Curved Smooth Bull Horns
bc = Vector((0.0, -0.368, 0.535))
P.box_oriented(bc, (0.115, 0, 0), (0, 0.024, 0), (0, 0, 0.072), 'BRASS', 0.15, 0.35, 0.72, W_BELT, bev=0.28)
P.box_oriented(bc + Vector((0, -0.012, 0)), (0.075, 0, 0), (0, 0.016, 0), (0, 0, 0.044), 'DARKLEATHER', 0.5, 0.6, 0.8, W_BELT, bev=0.28)
P.cyl_along(bc + Vector((0, -0.024, -0.02)), bc + Vector((0, -0.032, 0.02)), 0.032, 0.024, 14, 'BRASS', 0.15, 0.55, Vector((0, 0, 1)), True, 0.0, W_BELT)
for sx in (-1, 1):
    P.smooth_lock(bc + Vector((sx * 0.018, -0.028, 0.014)), bc + Vector((sx * 0.138, -0.035, 0.058)), 0.036, 0.030, (sx * 0.02, -0.008, -0.012),
                  12, 6, 'CREAM', None, 0.16, 0.55, Vector((0, 0, 1)), W_BELT)

# Smooth Molded Thigh Holsters (22 radial segments)
NHOL = 22
for sx, lbone in ((-1, 'upperleg.r'), (1, 'upperleg.l')):
    wh = {lbone: 0.78, 'hips': 0.22}
    hx0 = sx * 0.335
    h_in, h_rim, h_u, h_m, h_l, h_bot = [], [], [], [], [], []
    for j in range(NHOL):
        ang = 2.0 * math.pi * j / NHOL
        ca, sa = math.cos(ang), math.sin(ang)
        fv = 0.28 + 0.45 * (0.5 - 0.5 * sx * ca)
        h_in.append((Vector((hx0 + 0.052 * ca, -0.02 + 0.082 * sa, 0.520)), 0.88, wh))
        h_rim.append((Vector((hx0 + 0.068 * ca, -0.02 + 0.098 * sa, 0.538)), 0.32, wh))
        h_u.append((Vector((hx0 + sx * 0.008 + 0.072 * ca, -0.016 + 0.100 * sa, 0.475)), fv, wh))
        h_m.append((Vector((hx0 + sx * 0.015 + 0.064 * ca, -0.010 + 0.086 * sa, 0.385)), fv * 1.04, wh))
        h_l.append((Vector((hx0 + sx * 0.012 + 0.050 * ca, -0.004 + 0.066 * sa, 0.305)), fv * 1.08, wh))
        h_bot.append((Vector((hx0 + sx * 0.010 + 0.036 * ca, 0.00 + 0.046 * sa, 0.255)), 0.72, wh))
    P.ring_loft([h_in, h_rim, h_u, h_m, h_l, h_bot], ['DARKLEATHER', 'LEATHER', 'LEATHER', 'LEATHER', 'LEATHER'], cap_start=False, cap_end=True)

    st_a, st_b = [], []
    for j in range(24):
        ang = 2.0 * math.pi * j / 24.0
        cx = sx * 0.171 + 0.136 * math.cos(ang)
        cy = 0.126 * math.sin(ang)
        st_a.append((Vector((cx, cy, 0.385)), 0.45, {lbone: 1.0}))
        st_b.append((Vector((cx, cy, 0.352)), 0.65, {lbone: 1.0}))
    P.ring_loft([st_a, st_b], 'DARKLEATHER')
    P.cyl_along((hx0 + sx * 0.068, -0.01, 0.42), (hx0 + sx * 0.082, -0.01, 0.42), 0.022, 0.017, 14, 'BRASS', 0.15, 0.60, Vector((0, 0, 1)), True, 0.0, wh)

    if sx > 0:
        gc0 = Vector((hx0 + 0.01, -0.01, 0.51))
        gc1 = Vector((hx0 + 0.03, 0.08, 0.61))
        gc2 = Vector((hx0 + 0.04, 0.15, 0.68))
        P.cyl_along(gc0, gc1, 0.052, 0.046, 18, 'STEEL', 0.25, 0.70, Vector((1, 0, 0)), True, 0.0, wh)
        P.cyl_along(gc1, gc2, 0.044, 0.052, 16, 'HAT', 0.22, 0.68, Vector((1, 0, 0)), True, 0.3, wh)
        P.cyl_along(gc2, gc2 + Vector((0.005, 0.018, 0.018)), 0.050, 0.036, 16, 'BRASS', 0.15, 0.55, Vector((1, 0, 0)), True, 0.3, wh)
        P.box_oriented(gc0 + Vector((0.0, -0.055, 0.075)), (0.014, 0, 0), (0, 0.028, 0.012), (0, -0.012, 0.032), 'BRASS', 0.15, 0.40, 0.70, wh, bev=0.28)
NEW.append(P.build())

# ---------- 8. Smooth Curved Batwing Chaps & Cowboy Boot Spurs
P = Part('Cow_ChapsAndSpurs', None, sharp_deg=55)
for sx, ul, ll, ft in ((-1, 'upperleg.r', 'lowerleg.r', 'foot.r'), (1, 'upperleg.l', 'lowerleg.l', 'foot.l')):
    z_levels = [
        (0.47, 0.110, 0.305, {ul: 0.80, 'hips': 0.20}),
        (0.41, 0.116, 0.324, {ul: 0.88, ll: 0.12}),
        (0.34, 0.120, 0.338, {ul: 0.65, ll: 0.35}),
        (0.27, 0.120, 0.345, {ul: 0.25, ll: 0.75}),
        (0.20, 0.112, 0.334, {ll: 0.95, ul: 0.05}),
        (0.14, 0.100, 0.310, {ll: 1.0}),
    ]
    # Smooth rounded 12-point oval-airfoil cross-section around the outer chap wing!
    chap_rings = []
    for z, wy, x_out, w in z_levels:
        cx_mid = sx * (0.19 + (x_out - 0.19) * 0.55)
        rx_c = (x_out - 0.19) * 0.52
        ring = []
        for j in range(12):
            ang = 2.0 * math.pi * j / 12.0
            ca, sa = math.cos(ang), math.sin(ang)
            # Outer wing rounded, inner edge tucked
            px = cx_mid + sx * rx_c * ca
            py = 0.01 + wy * sa * (0.35 if ca > 0.4 else 0.95)
            fv = 0.28 + 0.44 * (0.5 - 0.5 * ca)
            ring.append((Vector((px, py, z)), fv, w))
        if sx < 0:
            ring = list(reversed(ring))
        chap_rings.append(ring)
    P.ring_loft(chap_rings, 'LEATHER', cap_start=True, cap_end=True)

    for zc, xc, wc in ((0.43, 0.308, {ul: 1.0}), (0.32, 0.336, {ul: 0.5, ll: 0.5}), (0.21, 0.340, {ll: 1.0})):
        P.cyl_along((sx * xc, 0.01, zc), (sx * (xc + 0.018), 0.01, zc), 0.025, 0.018, 16, 'BRASS', 0.15, 0.60, Vector((0, 0, 1)), True, 0.0, wc)

    wf = {ft: 1.0}
    lx = sx * 0.171
    for sy_s in (-1, 1):
        P.box_oriented((lx + sy_s * 0.115, 0.06, 0.058), (0.012, 0, 0), (0, 0.075, 0), (0, 0, 0.016), 'BRASS', 0.2, 0.45, 0.7, wf, bev=0.30)
    P.box_oriented((lx, 0.138, 0.058), (0.12, 0, 0), (0, 0.014, 0), (0, 0, 0.016), 'BRASS', 0.2, 0.45, 0.7, wf, bev=0.30)
    P.box_oriented((lx, 0.175, 0.058), (0.014, 0, 0), (0, 0.036, 0), (0, 0, 0.013), 'BRASS', 0.2, 0.45, 0.7, wf, bev=0.30)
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
NEW.append(P.build())

# ---------- 9. SMOOTH SLEEK "SUNFIRE PEACEMAKER" REVOLVER (ergonomic curved grip, smooth 36-seg fluted cylinder, sleek barrel!)
def build_revolver(part, origin, w_gun):
    O = Vector(origin)
    def gp(gx, gu, gr):
        return O + Vector((-gx, -gu, gr))

    # 1. Smooth Ergonomic Rounded Walnut Grip (18 segments x 6 smooth curved sections) + Rounded Brass Butt-Cap
    grip_secs = [
        (-0.008,  0.045, 0.034, 0.045),
        (-0.020, -0.010, 0.037, 0.048),
        (-0.038, -0.070, 0.040, 0.052),
        (-0.062, -0.135, 0.044, 0.057),
        (-0.088, -0.190, 0.048, 0.062),
        (-0.104, -0.222, 0.050, 0.065),
    ]
    g_rings = []
    for gx, gu, hw_r, hw_x in grip_secs:
        ring = []
        for j in range(18):
            ang = 2.0 * math.pi * j / 18.0
            ca, sa = math.cos(ang), math.sin(ang)
            fv = 0.24 + 0.48 * (0.5 - 0.5 * sa)
            ring.append((gp(gx + hw_x * ca, gu, hw_r * sa), fv, w_gun))
        g_rings.append(ring)
    part.ring_loft(g_rings, 'HAT', cap_start=True, cap_end=False)

    butt_r1, butt_r2 = [], []
    for j in range(18):
        ang = 2.0 * math.pi * j / 18.0
        ca, sa = math.cos(ang), math.sin(ang)
        butt_r1.append((gp(-0.112 + 0.063 * ca, -0.242, 0.048 * sa), 0.24, w_gun))
        butt_r2.append((gp(-0.116 + 0.048 * ca, -0.254, 0.036 * sa), 0.35, w_gun))
    part.ring_loft([g_rings[-1], butt_r1, butt_r2], 'BRASS', cap_start=False, cap_end=True)

    # 2. Sleek Streamlined Gunmetal Receiver Frame + Brass Backstrap, Hammer & Curved Trigger Guard
    part.cyl_along(gp(0.010, 0.085, 0.0), gp(0.068, 0.085, 0.0), 0.072, 0.078, 24, 'STEEL', 0.22, 0.68, Vector((0, -1, 0)), True, 0.0, w_gun)
    part.box_oriented(gp(0.180, 0.166, 0.0), Vector((-0.142, 0, 0)), Vector((0, -0.013, 0)), Vector((0, 0, 0.026)), 'STEEL', 0.18, 0.40, 0.68, w_gun, bev=0.32)
    part.box_oriented(gp(0.180, -0.004, 0.0), Vector((-0.142, 0, 0)), Vector((0, -0.014, 0)), Vector((0, 0, 0.028)), 'BRASS', 0.22, 0.45, 0.72, w_gun, bev=0.32)
    part.box_oriented(gp(0.312, 0.082, 0.0), Vector((-0.024, 0, 0)), Vector((0, -0.082, 0)), Vector((0, 0, 0.036)), 'STEEL', 0.22, 0.44, 0.72, w_gun, bev=0.32)
    # Sleek Curved Brass Hammer Spur
    part.smooth_lock(gp(0.005, 0.140, 0.0), gp(-0.062, 0.188, 0.0), 0.028, 0.024, (0.015, -0.018, 0.0), 12, 5, 'BRASS', None, 0.14, 0.55, Vector((0, 0, 1)), w_gun)

    tg_pts = [(0.02, -0.022), (0.032, -0.068), (0.065, -0.092), (0.125, -0.092), (0.160, -0.065), (0.172, -0.022)]
    for (x0, u0), (x1, u1) in zip(tg_pts, tg_pts[1:]):
        part.cyl_along(gp(x0, u0, 0.0), gp(x1, u1, 0.0), 0.014, 0.014, 12, 'BRASS', 0.20, 0.65, Vector((0, 0, 1)), True, 0.0, w_gun)
    part.box_oriented(gp(0.085, -0.048, 0.0), Vector((-0.012, -0.008, 0)), Vector((0.008, -0.024, 0)), Vector((0, 0, 0.009)), 'STEEL', 0.25, 0.5, 0.75, w_gun, bev=0.30)

    # 3. Smooth 36-Segment Fluted 6-Shot Revolving Cylinder + 6 Glowing Amber Chambers
    NC = 36
    cyl_b0, cyl_r0, cyl_r1, cyl_b1 = [], [], [], []
    for j in range(NC):
        ang = 2.0 * math.pi * j / NC
        # Smooth sinusoidal 6-flute scallop!
        rad = 0.079 + 0.0055 * math.cos(6.0 * ang)
        cu, cr = math.cos(ang), math.sin(ang)
        fv = 0.18 + 0.56 * (0.5 - 0.5 * cu)
        cyl_b0.append((gp(0.068, 0.080 + cu * rad * 0.88, cr * rad * 0.88), fv, w_gun))
        cyl_r0.append((gp(0.078, 0.080 + cu * rad, cr * rad), fv, w_gun))
        cyl_r1.append((gp(0.278, 0.080 + cu * rad, cr * rad), fv, w_gun))
        cyl_b1.append((gp(0.288, 0.080 + cu * rad * 0.88, cr * rad * 0.88), fv, w_gun))
    part.ring_loft([cyl_b0, cyl_r0, cyl_r1, cyl_b1], 'STEEL', cap_start=True, cap_end=True)

    for k_c in range(6):
        ang = 2.0 * math.pi * k_c / 6.0 + math.pi / 6.0
        cu, cr = math.cos(ang) * 0.052, math.sin(ang) * 0.052
        part.cyl_along(gp(0.280, 0.080 + cu, cr), gp(0.295, 0.080 + cu, cr), 0.016, 0.014, 14, 'GLOW', 0.10, 0.45, Vector((0, -1, 0)), True, 0.0, w_gun)

    # 4. Sleek Smooth Rounded Heavy Barrel (24 segments) + Ejector Housing + Brass Muzzle Crown + Glowing Bore & Heat Strip
    part.cyl_along(gp(0.32, 0.125, 0.0), gp(0.705, 0.125, 0.0), 0.045, 0.042, 24, 'STEEL', 0.15, 0.72, Vector((0, -1, 0)), True, 0.0, w_gun)
    part.cyl_along(gp(0.692, 0.125, 0.0), gp(0.740, 0.125, 0.0), 0.047, 0.044, 24, 'BRASS', 0.15, 0.65, Vector((0, -1, 0)), True, 0.0, w_gun)
    part.cyl_along(gp(0.735, 0.125, 0.0), gp(0.746, 0.125, 0.0), 0.024, 0.021, 16, 'GLOW', 0.05, 0.35, Vector((0, -1, 0)), True, 0.0, w_gun)

    part.cyl_along(gp(0.32, 0.068, 0.0), gp(0.65, 0.068, 0.0), 0.028, 0.025, 18, 'STEEL', 0.28, 0.78, Vector((0, -1, 0)), True, 0.0, w_gun)
    part.cyl_along(gp(0.65, 0.068, 0.0), gp(0.686, 0.068, 0.0), 0.030, 0.022, 18, 'BRASS', 0.18, 0.60, Vector((0, -1, 0)), True, 0.0, w_gun)

    part.box_oriented(gp(0.51, 0.172, 0.0), Vector((-0.17, 0, 0)), Vector((0, -0.010, 0)), Vector((0, 0, 0.017)), 'STEEL', 0.15, 0.35, 0.60, w_gun, bev=0.30)
    part.box_oriented(gp(0.69, 0.190, 0.0), Vector((-0.026, 0, 0)), Vector((0, -0.022, 0)), Vector((0, 0, 0.010)), 'BRASS', 0.12, 0.30, 0.60, w_gun, bev=0.30)
    for sz in (-1, 1):
        part.box_oriented(gp(0.51, 0.125, sz * 0.043), Vector((-0.145, 0, 0)), Vector((0, -0.007, 0)), Vector((0, 0, 0.005)), 'GLOW', 0.10, 0.25, 0.45, w_gun, bev=0.30)

P_gun = Part('Cow_Revolver', {'handslot.r': 1.0}, sharp_deg=52)
build_revolver(P_gun, (-0.84, 0.01, 1.105), {'handslot.r': 1.0})
NEW.append(P_gun.build())

# ---------- Join into ONE smooth SkinnedMesh "Cowboy_Body" on Rig_Medium & export Cowboy.glb
bpy.ops.object.select_all(action='DESELECT')
allm = [o for o in bpy.data.objects if o.type == 'MESH']
body = OB['Body']
with bpy.context.temp_override(active_object=body, selected_editable_objects=allm, selected_objects=allm, object=body):
    bpy.ops.object.join()

body.name = 'Cowboy_Body'
body.data.name = 'Cowboy_Body'
arm.name = 'Rig_Medium'

body.data.validate(verbose=False)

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
P_standalone = Part('revolver_peacemaker', None, sharp_deg=52)
build_revolver(P_standalone, (0.04, 0.01, 0.055), None)
for i, v in enumerate(P_standalone.v):
    P_standalone.v[i] = Vector((-v.x, -v.y, v.z))
gun_ob = P_standalone.build()
gun_ob.data.validate(verbose=False)
bpy.ops.export_scene.gltf(
    filepath=GUN_OUT,
    export_format='GLB',
    export_animations=False,
    export_skins=False,
    export_yup=True,
    export_image_format='AUTO',
)
print('saved standalone weapon', GUN_OUT)
