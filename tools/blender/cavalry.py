# ROYAL CAVALRY KNIGHT ("อัศวินทหารม้าอาชาศึก"): Smooth KayKit-style Armored Warhorse + Jousting Lancer Knight
# Complete unified 28-bone rig (Cavalry_Rig: articulated warhorse 4 legs/neck/head/tail + knight rider torso/head/arms/legs/cape)
# with 6 built-in animations embedded in the GLB: Idle, Gallop, Charge, Attack, Hit, Death.
# Smooth sculpted vinyl/clay finish (high segment counts, beveled edges, smooth normals with sharp colour/crease seams).
# Run:
#   blender --background --python tools/blender/cavalry.py -- [art/tribe3d/people/CavalryKnight.glb]
import bpy, bmesh, math, sys, os, tempfile
import numpy as np
from mathutils import Vector, Matrix, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = next((a for a in argv if a.endswith('.glb')), 'art/tribe3d/people/CavalryKnight.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------- 1024x1024 ramp palette (8 x 4 blocks, top = light, bottom = shadow) + emissive map
# Three cohesive royal-fantasy colour families:
#   1. Polished Silver-Steel Armour & Pearl-Ivory Warhorse
#   2. Royal Sapphire-Blue Barding Caparison, Cape & Pennant + Crisp Cream Lining
#   3. Warm Royal Gold Trim & Rich Saddle Leather
#   + ONE focused glow: Sky-Azure Knight Visor Eyes & Lance Rune
W = H = 1024
BW, BH = W // 8, H // 4
def hx(h):
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (1, 3, 5)], dtype=np.float32)

RAMPS = {
    'HORSE':       (0, 0, [(0.0, '#9c582e'), (0.40, '#6e3618'), (0.78, '#421d0b'), (1.0, '#220d04')], None),  # rich chestnut warhorse
    'MANE':        (1, 0, [(0.0, '#3e2820'), (0.45, '#241510'), (1.0, '#0f0806')], None),                      # deep espresso mane & tail
    'HOOF':        (2, 0, [(0.0, '#3a343c'), (0.50, '#1f1b22'), (1.0, '#0c0a0e')], None),
    'GOLD':        (3, 0, [(0.0, '#ffe078'), (0.38, '#d99528'), (0.75, '#92580e'), (1.0, '#522c04')], None),
    'CREAM':       (4, 0, [(0.0, '#fff7e6'), (0.50, '#dfcea8'), (1.0, '#96825e')], None),
    'LEATHER':     (5, 0, [(0.0, '#6e3b1e'), (0.45, '#462210'), (1.0, '#200d05')], None),
    'DARKLEATHER': (6, 0, [(0.0, '#3d261c'), (0.50, '#22140e'), (1.0, '#0e0704')], None),
    'VOID':        (7, 0, [(0.0, '#161924'), (0.50, '#0a0c12'), (1.0, '#030406')], None),
    'SILVER':      (0, 1, [(0.0, '#e8eff8'), (0.38, '#a6b6cc'), (0.72, '#5e6e86'), (1.0, '#2c3648')], None),
    'DARKSTEEL':   (1, 1, [(0.0, '#667488'), (0.45, '#3b4556'), (1.0, '#181e28')], None),
    'ROYAL':       (2, 1, [(0.0, '#2b5cd6'), (0.38, '#173ca0'), (0.75, '#0c2266'), (1.0, '#051038')], None),  # deep royal sapphire
    'ROYALLIGHT':  (3, 1, [(0.0, '#5688f2'), (0.45, '#2858c8'), (1.0, '#143080')], None),
    'CRIMSON':     (4, 1, [(0.0, '#d8382e'), (0.45, '#961c18'), (1.0, '#480a08')], None),
    'GLOW':        (5, 1, [(0.0, '#e8fcff'), (0.45, '#64e2ff'), (1.0, '#14a2e8')],
                          [(0.0, '#d8faff'), (0.45, '#4ed8ff'), (1.0, '#1088d8')]),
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

base = np.ones((H, W, 4), dtype=np.float32)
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

IMG = mkimg('cavalry_texture', base)
EMI = mkimg('cavalry_glow', emis)
mat = bpy.data.materials.new('cavalry')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
t1 = nt.nodes.new('ShaderNodeTexImage'); t1.image = IMG
t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = EMI
nt.links.new(t1.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(t2.outputs['Color'], bsdf.inputs['Emission Color'])
bsdf.inputs['Emission Strength'].default_value = 1.0
bsdf.inputs['Roughness'].default_value = 0.50  # plush satin-vinyl KayKit clay finish
bsdf.inputs['Metallic'].default_value = 0.14
if 'Specular IOR Level' in bsdf.inputs:
    bsdf.inputs['Specular IOR Level'].default_value = 0.45
mat.use_backface_culling = False

def uvof(block, fv):
    c, r = RAMPS[block][:2] if isinstance(block, str) else block
    return ((c + 0.5) / 8.0, 1.0 - (r + min(0.985, max(0.015, fv))) / 4.0)

# ---------- 1. Build Unified 28-Bone Cavalry Skeleton (Cavalry_Rig)
arm_data = bpy.data.armatures.new('Cavalry_Rig')
arm = bpy.data.objects.new('Cavalry_Rig', arm_data)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')

BONES_DEF = [
    # (name, parent, head, tail) — Blender Z-up, -Y = forward, +X = left, -X = right
    ('root',         None,          ( 0.00,  0.00, 0.00), ( 0.00,  0.00, 0.35)),
    ('horse_body',   'root',        ( 0.00,  0.00, 1.06), ( 0.00, -0.58, 1.06)),
    ('horse_neck',   'horse_body',  ( 0.00, -0.58, 1.18), ( 0.00, -0.94, 1.72)),
    ('horse_head',   'horse_neck',  ( 0.00, -0.94, 1.72), ( 0.00, -1.46, 1.54)),
    ('horse_tail_1', 'horse_body',  ( 0.00,  0.76, 1.12), ( 0.00,  1.12, 0.88)),
    ('horse_tail_2', 'horse_tail_1',( 0.00,  1.12, 0.88), ( 0.00,  1.38, 0.52)),
    # Front-Left & Front-Right articulated legs
    ('leg_fl_u',     'horse_body',  ( 0.25, -0.52, 0.94), ( 0.25, -0.53, 0.48)),
    ('leg_fl_l',     'leg_fl_u',    ( 0.25, -0.53, 0.48), ( 0.25, -0.55, 0.14)),
    ('hoof_fl',      'leg_fl_l',    ( 0.25, -0.55, 0.14), ( 0.25, -0.64, 0.02)),
    ('leg_fr_u',     'horse_body',  (-0.25, -0.52, 0.94), (-0.25, -0.53, 0.48)),
    ('leg_fr_l',     'leg_fr_u',    (-0.25, -0.53, 0.48), (-0.25, -0.55, 0.14)),
    ('hoof_fr',      'leg_fr_l',    (-0.25, -0.55, 0.14), (-0.25, -0.64, 0.02)),
    # Back-Left & Back-Right articulated legs
    ('leg_bl_u',     'horse_body',  ( 0.25,  0.54, 0.96), ( 0.25,  0.60, 0.50)),
    ('leg_bl_l',     'leg_bl_u',    ( 0.25,  0.60, 0.50), ( 0.25,  0.56, 0.14)),
    ('hoof_bl',      'leg_bl_l',    ( 0.25,  0.56, 0.14), ( 0.25,  0.47, 0.02)),
    ('leg_br_u',     'horse_body',  (-0.25,  0.54, 0.96), (-0.25,  0.60, 0.50)),
    ('leg_br_l',     'leg_br_u',    (-0.25,  0.60, 0.50), (-0.25,  0.56, 0.14)),
    ('hoof_br',      'leg_br_l',    (-0.25,  0.56, 0.14), (-0.25,  0.47, 0.02)),
    # Mounted Knight Rider sub-rig (seated cleanly in the war saddle at z=1.24)
    ('rider_hips',   'horse_body',  ( 0.00,  0.04, 1.24), ( 0.00,  0.04, 1.48)),
    ('rider_leg_l',  'rider_hips',  ( 0.34,  0.00, 1.22), ( 0.44, -0.14, 0.64)),
    ('rider_leg_r',  'rider_hips',  (-0.34,  0.00, 1.22), (-0.44, -0.14, 0.64)),
    ('rider_chest',  'rider_hips',  ( 0.00,  0.04, 1.48), ( 0.00,  0.04, 1.98)),
    ('rider_head',   'rider_chest', ( 0.00,  0.02, 2.00), ( 0.00,  0.02, 2.60)),
    ('rider_cape_1', 'rider_chest', ( 0.00,  0.30, 1.88), ( 0.00,  0.60, 1.46)),
    ('rider_cape_2', 'rider_cape_1',( 0.00,  0.60, 1.46), ( 0.00,  0.90, 1.06)),
    ('rider_arm_r',  'rider_chest', (-0.34, -0.02, 1.86), (-0.50, -0.22, 1.54)),
    ('rider_hand_r', 'rider_arm_r', (-0.50, -0.22, 1.54), (-0.52, -0.60, 1.56)),
    ('rider_arm_l',  'rider_chest', ( 0.34, -0.02, 1.86), ( 0.50, -0.24, 1.56)),
    ('rider_hand_l', 'rider_arm_l', ( 0.50, -0.24, 1.56), ( 0.52, -0.46, 1.56)),
]

ebones = {}
for name, parent, hd, tl in BONES_DEF:
    eb = arm_data.edit_bones.new(name)
    eb.head = Vector(hd)
    eb.tail = Vector(tl)
    if parent:
        eb.parent = ebones[parent]
    ebones[name] = eb

bpy.ops.object.mode_set(mode='OBJECT')
for pb in arm.pose.bones:
    pb.rotation_mode = 'XYZ'

# ---------- Smooth Sculpted Part Builder (identical smooth-vinyl + sharp-seam recipe as Cowboy v6!)
class Part:
    def __init__(self, name, dw, sharp_deg=54.0):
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
    def box_oriented(self, center, ax_x, ax_y, ax_z, block, fv_top=0.22, fv_side=0.50, fv_bot=0.80, w=None, bev=0.24):
        c = Vector(center); x = Vector(ax_x); y = Vector(ax_y); z = Vector(ax_z)
        b = min(0.36, max(0.08, bev))
        s = 1.0 - b
        oct_pts = [(-1, -s), (-s, -1), (s, -1), (1, -s), (1, s), (s, 1), (-s, 1), (-1, s)]
        rings = []
        for kz, rk, fv in ((-1.0, 1.0 - 0.55 * b, fv_bot), (-s, 1.0, fv_side * 1.12), (s, 1.0, fv_side * 0.90), (1.0, 1.0 - 0.55 * b, fv_top)):
            ring = []
            for kx, ky in oct_pts:
                ring.append((c + x * (kx * rk) + y * (ky * rk) + z * kz, min(0.95, max(0.08, fv)), w))
            rings.append(ring)
        self.ring_loft(rings, block, cap_start=True, cap_end=True)
    def cyl_along(self, p0, p1, r0, r1, sides, block, f0=0.22, f1=0.74, up_hint=Vector((0, 0, 1)), caps=True, twist=0.0, w=None, bevel_caps=True):
        p0, p1 = Vector(p0), Vector(p1)
        axis = (p1 - p0)
        L = axis.length
        if L < 1e-6: return
        T = axis.normalized()
        U = up_hint - T * up_hint.dot(T)
        if U.length < 1e-4:
            U = Vector((1, 0, 0)) - T * T.x
        U.normalize()
        S = T.cross(U).normalized()
        sides = max(sides, 12)
        if bevel_caps and caps and min(r0, r1) > 0.008 and L > 0.016:
            bd = min(0.20 * L, 0.24 * min(r0, r1))
            stops = [(p0, r0 * 0.78), (p0 + T * bd, r0), (p1 - T * bd, r1), (p1, r1 * 0.78)]
        else:
            stops = [(p0, r0), (p1, r1)]
        rings = []
        for p, rad in stops:
            ring = []
            for j in range(sides):
                ang = twist + 2.0 * math.pi * j / sides
                ca, sa = math.cos(ang), math.sin(ang)
                nrm = U * ca + S * sa
                fv = f0 + (f1 - f0) * (0.5 - 0.5 * ca)
                ring.append((p + nrm * rad, fv, w))
            rings.append(ring)
        return self.ring_loft(rings, block, cap_start=caps and r0 > 1e-4, cap_end=caps and r1 > 1e-4)
    def super_ellipsoid(self, center, rx, ry, rz, pw, ns, nr, block, w=None, rot=None):
        C = Vector(center)
        R = rot if rot is not None else Matrix.Identity(3)
        rows = []
        for i in range(1, nr):
            ph = math.pi * i / nr
            row = []
            for j in range(ns):
                th = 2.0 * math.pi * j / ns
                dx, dy, dz = math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph)
                s = (abs(dx) ** pw + abs(dy) ** pw + abs(dz) ** pw) ** (-1.0 / pw)
                p = C + R @ Vector((dx * rx * s, dy * ry * s, dz * rz * s))
                fv = min(0.92, max(0.14, 0.18 + 0.68 * (1.0 - dz) * 0.5))
                row.append(self.vert(p, fv, w))
            rows.append(row)
        tp = self.vert(C + R @ Vector((0, 0, rz)), 0.16, w)
        bt = self.vert(C + R @ Vector((0, 0, -rz)), 0.90, w)
        for j in range(ns):
            j2 = (j + 1) % ns
            self.tri(tp, rows[0][j], rows[0][j2], block)
            self.tri(bt, rows[-1][j2], rows[-1][j], block)
            for i in range(nr - 2):
                self.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j2], rows[i][j2], block)
    def tube_path(self, pts_r_w, sides, block, up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True, f0=0.20, f1=0.76):
        # pts_r_w: list of (Vector pos, rx, rz, weight_dict or None)
        rings = []
        n_pts = len(pts_r_w)
        for i, (p, rx, rz, w) in enumerate(pts_r_w):
            p = Vector(p)
            if i == 0:
                T = (Vector(pts_r_w[1][0]) - p).normalized()
            elif i == n_pts - 1:
                T = (p - Vector(pts_r_w[-2][0])).normalized()
            else:
                T = (Vector(pts_r_w[i + 1][0]) - Vector(pts_r_w[i - 1][0])).normalized()
            U = up_hint - T * up_hint.dot(T)
            if U.length < 1e-4:
                U = Vector((1, 0, 0)) - T * T.x
            U.normalize()
            S = T.cross(U).normalized()
            ring = []
            for j in range(sides):
                ang = 2.0 * math.pi * j / sides
                ca, sa = math.cos(ang), math.sin(ang)
                fv = f0 + (f1 - f0) * (0.5 - 0.5 * ca)
                ring.append((p + U * (rz * ca) + S * (rx * sa), fv, w))
            rings.append(ring)
        return self.ring_loft(rings, block, cap_start=cap_start, cap_end=cap_end)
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
                if self.fb[f0.index] != self.fb[f1.index] or e.calc_face_angle(0) > thr:
                    e.smooth = False
        bm.to_mesh(me); bm.free()
        me.materials.append(mat)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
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
HB = {'horse_body': 1.0}
HN = {'horse_neck': 1.0}
HH = {'horse_head': 1.0}
RH = {'rider_hips': 1.0}
RC = {'rider_chest': 1.0}
RHD = {'rider_head': 1.0}
RAL = {'rider_arm_l': 1.0}
RHL = {'rider_hand_l': 1.0}
RAR = {'rider_arm_r': 1.0}
RHR = {'rider_hand_r': 1.0}

# ==============================================================================
# PART A: ARMORED KAYKIT WARHORSE (DESTRIER) — ULTRA-SMOOTH SCULPTED VINYL
# ==============================================================================
# 1. Horse Muscular Barrel Torso + Tailored Royal Sapphire Caparison + Sculpted Crest Medallion + Curved War Saddle
P = Part('Horse_BodyBarding', HB, sharp_deg=64)
barrel_sec = [
    (-0.84, 1.04, 0.22, 0.22),
    (-0.74, 1.06, 0.35, 0.32),
    (-0.56, 1.06, 0.41, 0.34),
    (-0.30, 1.03, 0.42, 0.33),
    ( 0.02, 1.00, 0.39, 0.30),  # soft saddle dip in middle back
    ( 0.36, 1.04, 0.42, 0.33),
    ( 0.64, 1.06, 0.39, 0.32),
    ( 0.80, 1.04, 0.29, 0.26),
    ( 0.88, 1.01, 0.14, 0.15),
]
b_rings = []
for y, zc, rx, rz in barrel_sec:
    ring = []
    for j in range(36):
        ang = 2.0 * math.pi * j / 36.0
        ca, sa = math.cos(ang), math.sin(ang)  # ca=Z, sa=X
        pz = zc + rz * ca * (0.92 if ca > 0 else 1.06)
        px = rx * sa
        fv = 0.16 + 0.66 * (0.5 - 0.5 * ca)
        ring.append((Vector((px, y, pz)), fv, HB))
    b_rings.append(ring)
P.ring_loft(b_rings, 'HORSE', cap_start=True, cap_end=True)

# Tailored Royal Sapphire Caparison (thick solid cloth barding with softly rounded side hems & rolled gold border!)
def caparison_skirt(y_center, y_rad, x_rad, z_top, z_bot, front_mode=True, n_ang=56):
    # Smoothly rounded cloth shell with subtle inward tuck at top and outward graceful flare + rolled bottom hem!
    s_steps = [0.0, 0.12, 0.30, 0.54, 0.76, 0.80, 0.90, 0.98, 1.0]
    blks = ['ROYAL', 'ROYAL', 'ROYAL', 'ROYAL', 'GOLD', 'GOLD', 'GOLD', 'GOLD']
    outer_rings, inner_rings = [], []
    dir_y = -1.0 if front_mode else 1.0
    for s in s_steps:
        ro, ri = [], []
        # Rounded side-edge lift near +-106 deg so the side split curves gracefully instead of a boxy vertical cut!
        for i in range(n_ang):
            u = -1.0 + 2.0 * i / (n_ang - 1)  # -1..+1
            ang = math.radians(104.0 * u)
            sa, ca = math.sin(ang), math.cos(ang)
            edge_t = max(0.0, (abs(u) - 0.72) / 0.28)  # 0 in middle, 1 at side hems
            # Smooth inward rounding at top (s=0..0.12) and subtle flare downward
            top_round = 0.93 + 0.07 * min(1.0, s / 0.16)
            flare = 1.0 + 0.14 * (s ** 1.2)
            hem_roll = 0.014 * math.sin(math.pi * max(0.0, (s - 0.80) / 0.20))
            rx = x_rad * top_round * flare + hem_roll
            ry = y_rad * top_round * (0.94 + 0.16 * (s ** 1.15)) + hem_roll
            px = rx * sa
            py = y_center + dir_y * ry * max(-0.20, ca)
            # Gentle scalloped bottom + gracefully curved raised corners at side split!
            scallop = 0.028 * math.cos(6.0 * ang) * (s ** 1.6)
            corner_lift = 0.11 * (edge_t ** 2.2) * (s ** 1.4)
            pz = z_top + (z_bot - z_top) * (s ** 1.12) + scallop + corner_lift
            fv = (0.20 + 0.44 * s) if s < 0.79 else (0.24 + 0.28 * (s - 0.79) / 0.21)
            p_out = Vector((px, py, pz))
            # Thick double-sided cloth wall (0.026 thick) so edges never look paper-thin!
            n_rad = Vector((sa, dir_y * max(0.0, ca), 0.0))
            if n_rad.length > 1e-4:
                n_rad.normalize()
            p_in = p_out - n_rad * 0.026 + Vector((0, 0, 0.004))
            ro.append((p_out, fv, HB))
            ri.append((p_in, 0.62, HB))
        outer_rings.append(ro)
        inner_rings.append(ri)
    P.ring_loft(outer_rings, blks, cap_start=False, cap_end=False, closed=False)
    P.ring_loft(list(reversed(inner_rings)), ['CREAM'] * len(blks), cap_start=False, cap_end=False, closed=False)
    # Close the bottom hem & side hems seamlessly into a plush thick cloth shell!
    bot_o = [P.vert(*pt) for pt in outer_rings[-1]]
    bot_i = [P.vert(*pt) for pt in inner_rings[-1]]
    for i in range(n_ang - 1):
        P.quad(bot_o[i], bot_i[i], bot_i[i + 1], bot_o[i + 1], 'GOLD')
    for side_idx, flip in ((0, True), (n_ang - 1, False)):
        so = [P.vert(*r[side_idx]) for r in outer_rings]
        si = [P.vert(*r[side_idx]) for r in inner_rings]
        for k in range(len(s_steps) - 1):
            blk = blks[k]
            if flip:
                P.quad(so[k], si[k], si[k + 1], so[k + 1], blk)
            else:
                P.quad(si[k], so[k], so[k + 1], si[k + 1], blk)

caparison_skirt(-0.34, 0.63, 0.50, 1.29, 0.54, front_mode=True)
caparison_skirt( 0.34, 0.62, 0.50, 1.29, 0.56, front_mode=False)

# Sleek Sculpted Royal Chest Medallion & Curved Gold-Trimmed Peytral Crest (replaces boxy chest blob!)
# Curved silver chestplate arc conforming cleanly outside front caparison
pey_rings = []
for s in (0.0, 0.35, 0.70, 1.0):
    ring = []
    for i in range(21):
        u = -1.0 + 2.0 * i / 20.0
        ang = math.radians(52.0 * u)
        rad_x = 0.52 * (1.0 - 0.14 * (u * u))
        rad_y = 0.65
        px = rad_x * math.sin(ang)
        py = -0.34 - rad_y * math.cos(ang) - 0.025 * math.sin(math.pi * s)
        pz = 1.15 - 0.24 * s + 0.045 * (u * u)
        ring.append((Vector((px, py, pz)), 0.18 + 0.45 * s, HB))
    pey_rings.append(ring)
P.ring_loft(pey_rings, ['GOLD', 'SILVER', 'GOLD'], cap_start=False, cap_end=False, closed=False)
# Central Royal Sunburst Medallion with Glowing Sky-Azure Gem!
P.super_ellipsoid((0.0, -0.995, 1.03), 0.125, 0.048, 0.125, 2.2, 24, 10, 'GOLD', HB)
P.super_ellipsoid((0.0, -1.028, 1.03), 0.082, 0.036, 0.082, 2.0, 20, 8, 'SILVER', HB)
P.super_ellipsoid((0.0, -1.052, 1.03), 0.052, 0.028, 0.052, 2.0, 18, 8, 'GLOW', HB)

# Plush Curved Medieval War Saddle (smooth contoured leather seat + arched silver-and-gold pommel & cantle!)
P.super_ellipsoid((0.0, 0.04, 1.27), 0.38, 0.36, 0.095, 2.3, 28, 10, 'DARKLEATHER', HB)
# Curved Arched Front Pommel
pom_pts = []
for i in range(13):
    u = -1.0 + 2.0 * i / 12.0
    ang = math.radians(68.0 * u)
    px = 0.33 * math.sin(ang)
    py = -0.25 + 0.09 * (1.0 - math.cos(ang))
    pz = 1.32 + 0.17 * math.cos(ang)
    pom_pts.append((Vector((px, py, pz)), 0.048, 0.068, HB))
P.tube_path(pom_pts, 16, 'SILVER', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
pom_gold = [(p + Vector((0, -0.012, 0.042)), 0.026, 0.028, HB) for p, _, _, _ in pom_pts]
P.tube_path(pom_gold, 14, 'GOLD', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
# High Curved Arched Rear Cantle (smoothly cradles knight's lower back!)
can_pts = []
for i in range(15):
    u = -1.0 + 2.0 * i / 14.0
    ang = math.radians(74.0 * u)
    px = 0.35 * math.sin(ang)
    py = 0.37 - 0.11 * (1.0 - math.cos(ang))
    pz = 1.34 + 0.25 * math.cos(ang)
    can_pts.append((Vector((px, py, pz)), 0.055, 0.088, HB))
P.tube_path(can_pts, 18, 'SILVER', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
can_gold = [(p + Vector((0, 0.014, 0.056)), 0.028, 0.030, HB) for p, _, _, _ in can_pts]
P.tube_path(can_gold, 14, 'GOLD', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
NEW.append(P.build())

# 2. Arched Warhorse Neck + Clean Non-Clipping Layered Crinet Plates + Lush Curved Sculpted Mane
P = Part('Horse_NeckMane', None, sharp_deg=62)
neck_path = [
    (Vector((0.0, -0.54, 1.10)), 0.27, 0.29, {'horse_body': 0.80, 'horse_neck': 0.20}),
    (Vector((0.0, -0.66, 1.28)), 0.23, 0.25, {'horse_body': 0.30, 'horse_neck': 0.70}),
    (Vector((0.0, -0.78, 1.48)), 0.20, 0.22, HN),
    (Vector((0.0, -0.89, 1.66)), 0.175, 0.195, {'horse_neck': 0.80, 'horse_head': 0.20}),
    (Vector((0.0, -0.96, 1.78)), 0.16, 0.18, {'horse_neck': 0.40, 'horse_head': 0.60}),
]
P.tube_path(neck_path, 28, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)

# 3 Cleanly Oversized Sculpted Overlapping Crinet Armor Collars (sit +0.038 OUTSIDE neck -> ZERO clipping!)
for t_p, py, pz, rx, ry in ((0.2, -0.67, 1.30, 0.275, 0.285), (0.5, -0.78, 1.48, 0.242, 0.255), (0.8, -0.88, 1.65, 0.212, 0.225)):
    w_p = {'horse_body': 0.25, 'horse_neck': 0.75} if t_p < 0.3 else HN
    rot_c = Matrix.Rotation(math.radians(34), 3, 'X')
    P.super_ellipsoid((0.0, py, pz), rx, ry, 0.068, 2.2, 28, 10, 'SILVER', w_p, rot_c)
    P.super_ellipsoid((0.0, py - 0.012, pz - 0.042), rx * 1.03, ry * 1.03, 0.022, 2.2, 28, 8, 'GOLD', w_p, rot_c)

# Lush Sculpted Flowing Espresso Warhorse Mane (smooth sweeping curved locks along neck crest!)
mane_pts = []
for i in range(12):
    t = i / 11.0
    my = -0.94 + 0.56 * t
    mz = 1.94 - 0.74 * (t ** 1.12) + 0.045 * math.sin(math.pi * t)
    rad = 0.125 * math.sin(math.pi * (0.14 + 0.82 * t))
    wm = HH if t < 0.15 else (HN if t < 0.75 else {'horse_neck': 0.5, 'horse_body': 0.5})
    mane_pts.append((Vector((0.0, my, mz)), rad * 0.82, rad * 1.18, wm))
P.tube_path(mane_pts, 20, 'MANE', up_hint=Vector((0, 1, 0)), cap_start=True, cap_end=True)
NEW.append(P.build())

# 3. Smooth Organic KayKit Warhorse Head + Clean Hovering Chanfron Armor + Rounded Ears & Bridle
P = Part('Horse_HeadArmor', HH, sharp_deg=60)
head_path = [
    (Vector((0.0, -0.86, 1.79)), 0.175, 0.195, HH),
    (Vector((0.0, -1.02, 1.78)), 0.185, 0.205, HH),  # rounded cheeks & cranium
    (Vector((0.0, -1.18, 1.70)), 0.155, 0.175, HH),  # tapered bridge of nose
    (Vector((0.0, -1.36, 1.60)), 0.122, 0.142, HH),  # sleek snout
    (Vector((0.0, -1.51, 1.52)), 0.112, 0.122, HH),  # soft rounded muzzle
    (Vector((0.0, -1.56, 1.50)), 0.078, 0.086, HH),  # plush rounded nose tip (no flat blunt cap!)
]
P.tube_path(head_path, 28, 'HORSE', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
# Soft sculpted rounded cheeks & cute nostrils
for sx in (-1, 1):
    P.super_ellipsoid((sx * 0.125, -1.02, 1.72), 0.088, 0.105, 0.095, 2.0, 16, 8, 'HORSE', HH)
    P.super_ellipsoid((sx * 0.056, -1.525, 1.525), 0.022, 0.028, 0.020, 2.0, 12, 6, 'DARKLEATHER', HH)

# Clean Sculpted Silver-and-Gold Chanfron (Faceplate Shield hovering +0.032 ABOVE nose bridge -> ZERO z-fighting!)
cham_rings = []
cham_specs = [
    (-0.96, 1.985, 0.165, 0.038),
    (-1.08, 1.970, 0.168, 0.042),
    (-1.22, 1.885, 0.142, 0.036),
    (-1.36, 1.775, 0.108, 0.028),
    (-1.46, 1.685, 0.068, 0.020),
]
for py, pz, hw, arch in cham_specs:
    ring = []
    for i in range(15):
        u = -1.0 + 2.0 * i / 14.0
        ang = math.radians(65.0 * u)
        px = hw * math.sin(ang)
        z_pt = pz - arch * (1.0 - math.cos(ang)) + 0.014 * (1.0 - abs(u))
        ring.append((Vector((px, py, z_pt)), 0.16 + 0.42 * abs(u), HH))
    cham_rings.append(ring)
P.ring_loft(cham_rings, 'SILVER', cap_start=False, cap_end=False, closed=False)
# Thick beveled gold crest ridge down center of chanfron + proud curved gold horn!
crest_pts = [(Vector((0.0, py, pz + 0.022)), 0.024, 0.024, HH) for py, pz, _, _ in cham_specs]
P.tube_path(crest_pts, 14, 'GOLD', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
horn_pts = [
    (Vector((0.0, -1.10, 1.98)), 0.040, 0.040, HH),
    (Vector((0.0, -1.16, 2.06)), 0.028, 0.028, HH),
    (Vector((0.0, -1.24, 2.13)), 0.010, 0.010, HH),
]
P.tube_path(horn_pts, 16, 'GOLD', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)

# Smooth Curved Sculpted Warhorse Ears + Glossy Dark Eyes + Clean Leather Bridle
for sx in (-1, 1):
    ear_pts = [
        (Vector((sx * 0.12, -0.92, 1.90)), 0.050, 0.042, HH),
        (Vector((sx * 0.15, -0.94, 2.04)), 0.038, 0.032, HH),
        (Vector((sx * 0.16, -0.96, 2.14)), 0.014, 0.012, HH),
    ]
    P.tube_path(ear_pts, 16, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Glossy expressive dark eye with subtle silver brow guard
    P.super_ellipsoid((sx * 0.172, -1.12, 1.75), 0.034, 0.038, 0.034, 2.0, 16, 10, 'VOID', HH)
# Clean Leather Noseband & Gold Bit Rings (cleanly outside snout!)
P.cyl_along((0.0, -1.36, 1.595), (0.0, -1.41, 1.568), 0.144, 0.138, 24, 'DARKLEATHER', 0.30, 0.70, Vector((0, 0, 1)), False, 0.0, HH, False)
for sx in (-1, 1):
    P.super_ellipsoid((sx * 0.140, -1.40, 1.565), 0.024, 0.038, 0.038, 2.0, 16, 8, 'GOLD', HH)
NEW.append(P.build())

# 4. Four Articulated Smooth Warhorse Legs (Cleanly Fitted Knee Cops, Non-Clipping Gold Ankle Cuffs & Beveled Hooves!)
P = Part('Horse_Legs', None, sharp_deg=60)
leg_specs = [
    ('fl',  1, -0.52, -0.53, -0.55, -0.59, 0.96, 0.48, 0.14),
    ('fr', -1, -0.52, -0.53, -0.55, -0.59, 0.96, 0.48, 0.14),
    ('bl',  1,  0.54,  0.60,  0.56,  0.52, 0.98, 0.50, 0.14),
    ('br', -1,  0.54,  0.60,  0.56,  0.52, 0.98, 0.50, 0.14),
]
for tag, sx, y_hip, y_knee, y_fet, y_hoof, z_hip, z_knee, z_fet in leg_specs:
    bu, bl, bh = f'leg_{tag}_u', f'leg_{tag}_l', f'hoof_{tag}'
    x = sx * 0.25
    u_pts = [
        (Vector((x, y_hip, z_hip + 0.05)), 0.148, 0.168, {'horse_body': 0.4, bu: 0.6}),
        (Vector((x, 0.5 * (y_hip + y_knee), 0.5 * (z_hip + z_knee))), 0.114, 0.124, {bu: 1.0}),
        (Vector((x, y_knee, z_knee)), 0.092, 0.098, {bu: 0.5, bl: 0.5}),
    ]
    P.tube_path(u_pts, 24, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Smooth Rounded Silver Knee Cop
    P.super_ellipsoid((x, y_knee - 0.025, z_knee), 0.104, 0.102, 0.092, 2.2, 20, 10, 'SILVER', {bu: 0.5, bl: 0.5})
    l_pts = [
        (Vector((x, y_knee, z_knee)), 0.086, 0.090, {bu: 0.3, bl: 0.7}),
        (Vector((x, 0.5 * (y_knee + y_fet), 0.5 * (z_knee + z_fet))), 0.078, 0.082, {bl: 1.0}),
        (Vector((x, y_fet, z_fet + 0.03)), 0.092, 0.098, {bl: 0.65, bh: 0.35}),
    ]
    P.tube_path(l_pts, 24, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Cleanly Oversized Smooth Gold Ankle Cuff (r=0.108 outside r=0.092 leg -> ZERO z-fighting!)
    P.super_ellipsoid((x, y_fet, z_fet + 0.068), 0.106, 0.110, 0.030, 2.2, 22, 8, 'GOLD', {bl: 0.7, bh: 0.3})
    # Smooth Beveled Dark Hoof + Gold Horseshoe Rim planted cleanly at z = 0.0
    P.cyl_along((x, y_fet, z_fet + 0.02), (x, y_hoof, 0.006), 0.096, 0.114, 24, 'HOOF', 0.25, 0.75, Vector((0, -1, 0)), True, 0.0, {bh: 1.0})
    P.cyl_along((x, y_hoof, 0.002), (x, y_hoof, 0.024), 0.120, 0.118, 24, 'GOLD', 0.14, 0.52, Vector((0, -1, 0)), True, 0.0, {bh: 1.0})
NEW.append(P.build())

# 5. Lush Silky S-Wave Flowing Warhorse Tail (16 spline points, 24 sides!)
P = Part('Horse_Tail', None, sharp_deg=70)
tail_pts = []
for i in range(16):
    t = i / 15.0
    ty = 0.78 + 0.76 * t
    tz = 1.13 - 0.80 * (t ** 1.25) + 0.095 * math.sin(math.pi * t)
    rad = 0.142 * math.sin(math.pi * (0.14 + 0.82 * t)) * (1.0 - 0.22 * t)
    w = {'horse_body': 0.5, 'horse_tail_1': 0.5} if t < 0.12 else ({'horse_tail_1': 1.0 - max(0.0, (t - 0.35) / 0.25), 'horse_tail_2': max(0.0, (t - 0.35) / 0.25)} if t < 0.60 else {'horse_tail_2': 1.0})
    tail_pts.append((Vector((0.0, ty, tz)), rad, rad * 1.08, w))
P.tube_path(tail_pts, 24, 'MANE', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
NEW.append(P.build())

# ==============================================================================
# PART B: ROYAL JOUSTING KNIGHT RIDER (ULTRA-SMOOTH KAYKIT CHIBI SCULPT!)
# ==============================================================================
# 6. Rider Seated Armored Legs + Stirrups + Contoured Breastplate & Curved Tabard + Lush Flowing Cape
P = Part('Knight_BodyLegs', None, sharp_deg=62)
for sx, lbn in ((-1, 'rider_leg_r'), (1, 'rider_leg_l')):
    wl = {lbn: 1.0}
    leg_p = [
        (Vector((sx * 0.30,  0.02, 1.28)), 0.125, 0.135, {'rider_hips': 0.4, lbn: 0.6}),
        (Vector((sx * 0.42, -0.06, 1.08)), 0.115, 0.120, wl),
        (Vector((sx * 0.45, -0.14, 0.86)), 0.102, 0.105, wl),
        (Vector((sx * 0.44, -0.14, 0.68)), 0.095, 0.098, wl),
    ]
    P.tube_path(leg_p, 22, 'SILVER', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Smooth Rounded Gold Knee Cop
    P.super_ellipsoid((sx * 0.45, -0.16, 1.02), 0.090, 0.094, 0.088, 2.1, 20, 10, 'GOLD', wl)
    # Armored Sabaton Boot resting cleanly in Gold Stirrup
    P.super_ellipsoid((sx * 0.44, -0.22, 0.64), 0.105, 0.175, 0.086, 2.2, 22, 10, 'DARKSTEEL', wl)
    P.super_ellipsoid((sx * 0.44, -0.30, 0.64), 0.095, 0.105, 0.074, 2.1, 20, 10, 'SILVER', wl)
    P.cyl_along((sx * 0.38, -0.02, 1.24), (sx * 0.46, -0.16, 0.68), 0.018, 0.018, 12, 'DARKLEATHER', 0.35, 0.72, Vector((0, -1, 0)), True, 0.0, wl)
    P.super_ellipsoid((sx * 0.44, -0.17, 0.56), 0.118, 0.036, 0.020, 2.2, 16, 8, 'GOLD', wl)

# Rider Hips & Belt + Smooth Contoured Breastplate
P.super_ellipsoid((0.0, 0.04, 1.38), 0.34, 0.28, 0.18, 2.3, 28, 12, 'DARKSTEEL', RH)
P.cyl_along((0.0, 0.04, 1.43), (0.0, 0.04, 1.54), 0.365, 0.355, 32, 'DARKLEATHER', 0.30, 0.72, Vector((0, 0, 1)), True, 0.0, {'rider_hips': 0.5, 'rider_chest': 0.5})
P.super_ellipsoid((0.0, -0.325, 1.485), 0.105, 0.036, 0.068, 2.2, 18, 8, 'GOLD', {'rider_hips': 0.5, 'rider_chest': 0.5})
# Sculpted Silver Breastplate
P.super_ellipsoid((0.0, 0.03, 1.74), 0.38, 0.31, 0.30, 2.25, 32, 14, 'SILVER', RC)
# Smoothly Curved Royal Blue Surcoat Tabard hugging the chest curvature (replaces flat box!)
tab_rings = []
for s in (0.0, 0.25, 0.55, 0.82, 1.0):
    ring = []
    z = 1.94 - 0.40 * s
    z_fac = max(0.0, 1.0 - ((z - 1.74) / 0.31) ** 2) ** 0.5
    for i in range(15):
        u = -1.0 + 2.0 * i / 14.0
        ang = math.radians(34.0 * u)
        rx_t = 0.395 * z_fac
        ry_t = 0.332 * z_fac
        px = rx_t * math.sin(ang)
        py = 0.03 - ry_t * math.cos(ang) - 0.015
        ring.append((Vector((px, py, z)), 0.20 + 0.45 * s, RC))
    tab_rings.append(ring)
P.ring_loft(tab_rings, ['ROYAL', 'ROYAL', 'ROYAL', 'GOLD'], cap_start=False, cap_end=False, closed=False)
# Smooth Rounded Gold Heraldic Cross Emblem on chest tabard
P.cyl_along((0.0, -0.335, 1.61), (0.0, -0.335, 1.88), 0.030, 0.030, 16, 'GOLD', 0.12, 0.48, Vector((0, -1, 0)), True, 0.0, RC)
P.cyl_along((-0.115, -0.328, 1.78), (0.115, -0.328, 1.78), 0.028, 0.028, 16, 'GOLD', 0.12, 0.48, Vector((0, 0, 1)), True, 0.0, RC)
# Armored Gorget Collar with Gold Rim
P.cyl_along((0.0, 0.02, 1.94), (0.0, 0.02, 2.06), 0.33, 0.28, 32, 'SILVER', 0.18, 0.62, Vector((0, 0, 1)), True, 0.0, RC)
P.cyl_along((0.0, 0.02, 2.02), (0.0, 0.02, 2.07), 0.305, 0.295, 32, 'GOLD', 0.14, 0.55, Vector((0, 0, 1)), True, 0.0, RC)

# Plush Flowing Royal Sapphire Knight Cape (10 smooth rows x 20 cols, thick closed double-sided cloth!)
cape_s = [0.00, 0.12, 0.26, 0.42, 0.58, 0.72, 0.84, 0.90, 0.96, 1.00]
cape_blks = ['ROYAL', 'ROYAL', 'ROYAL', 'ROYAL', 'ROYAL', 'ROYAL', 'GOLD', 'GOLD', 'GOLD']
c_out_rings, c_in_rings = [], []
for s in cape_s:
    cy = 0.28 + 0.74 * s + 0.035 * math.sin(math.pi * s)
    cz = 1.94 - 0.88 * (s ** 1.08) + 0.04 * math.sin(math.pi * s)
    hw = 0.30 + 0.25 * (s ** 0.9)
    if s < 0.20:
        cw = {'rider_chest': 0.85 - 2.5 * s, 'rider_cape_1': 0.15 + 2.5 * s}
    elif s < 0.55:
        t_c = (s - 0.20) / 0.35
        cw = {'rider_cape_1': 1.0 - 0.55 * t_c, 'rider_cape_2': 0.55 * t_c}
    else:
        t_c = min(1.0, (s - 0.55) / 0.25)
        cw = {'rider_cape_1': 0.45 * (1.0 - t_c), 'rider_cape_2': 0.55 + 0.45 * t_c}
    ro, ri = [], []
    for j in range(20):
        u = -1.0 + 2.0 * j / 19.0
        px = hw * u
        wave = 0.026 * math.cos(2.5 * math.pi * u) * (s ** 1.4)
        py = cy - 0.075 * (u * u) * (1.0 - 0.25 * s) + wave
        pz = cz + 0.045 * math.cos(0.5 * math.pi * u) * s - 0.015 * abs(wave)
        fv = (0.20 + 0.44 * s) if s < 0.86 else 0.26
        ro.append((Vector((px, py, pz)), fv, cw))
        ri.append((Vector((px, py - 0.026, pz - 0.014)), 0.56, cw))
    c_out_rings.append(ro)
    c_in_rings.append(ri)
P.ring_loft(c_out_rings, cape_blks, cap_start=False, cap_end=False, closed=False)
P.ring_loft(list(reversed(c_in_rings)), ['CREAM'] * len(cape_blks), cap_start=False, cap_end=False, closed=False)
# Close cape bottom & side hems cleanly!
cbo = [P.vert(*pt) for pt in c_out_rings[-1]]
cbi = [P.vert(*pt) for pt in c_in_rings[-1]]
for j in range(19):
    P.quad(cbo[j], cbi[j], cbi[j + 1], cbo[j + 1], 'GOLD')
for side_idx, flip in ((0, True), (19, False)):
    so = [P.vert(*r[side_idx]) for r in c_out_rings]
    si = [P.vert(*r[side_idx]) for r in c_in_rings]
    for k in range(len(cape_s) - 1):
        blk = cape_blks[k]
        if flip:
            P.quad(so[k], si[k], si[k + 1], so[k + 1], blk)
        else:
            P.quad(si[k], so[k], so[k + 1], si[k + 1], blk)
NEW.append(P.build())

# 7. ULTRA-SMOOTH KAYKIT WINGED GREAT HELM + CURVED VISOR + FULL-WRAP CROWN + GRACEFUL 5-FEATHER WINGS + SILKY PLUME!
P = Part('Knight_GreatHelm', RHD, sharp_deg=60)
helm_secs = [
    (2.03, 0.34, 0.35, 0.74),
    (2.11, 0.42, 0.43, 0.58),
    (2.22, 0.46, 0.47, 0.46),
    (2.36, 0.47, 0.48, 0.38),
    (2.50, 0.46, 0.47, 0.30),
    (2.63, 0.42, 0.43, 0.23),
    (2.74, 0.34, 0.35, 0.18),
    (2.81, 0.22, 0.23, 0.15),
    (2.85, 0.12, 0.13, 0.13),
]
def helm_pt(ang, z, rx, ry, dr=0.0):
    sa, ca = math.sin(ang), math.cos(ang)  # ca=-1 front, ca=+1 back
    prow = 0.052 * (max(0.0, -ca) ** 2.4)
    return Vector(((rx + dr) * sa, 0.01 + (ry + prow + dr) * ca, z))

h_rings = []
for z, rx, ry, fv in helm_secs:
    ring = [(helm_pt(2.0 * math.pi * j / 44.0, z, rx, ry, 0.0), fv, RHD) for j in range(44)]
    h_rings.append(ring)
P.ring_loft(h_rings, ['SILVER', 'SILVER', 'SILVER', 'SILVER', 'SILVER', 'SILVER', 'SILVER', 'GOLD'], cap_start=True, cap_end=True)

# Clean Full-Wrap Royal Gold Brow Crown Band (hovers cleanly +0.016 OUTSIDE helm all 360 deg -> ZERO clipping!)
crown_rings = []
for z, rx, ry, dr, fv in ((2.52, 0.454, 0.464, 0.008, 0.35), (2.545, 0.448, 0.458, 0.020, 0.16), (2.595, 0.434, 0.444, 0.020, 0.14), (2.62, 0.425, 0.435, 0.008, 0.32)):
    crown_rings.append([(helm_pt(2.0 * math.pi * j / 44.0, z, rx, ry, dr), fv, RHD) for j in range(44)])
P.ring_loft(crown_rings, 'GOLD', cap_start=False, cap_end=False)
# Sleek Sculpted Front Crown Diamond Crest
crest_h = [
    (Vector((0.0, -0.505, 2.55)), 0.048, 0.028, RHD),
    (Vector((0.0, -0.505, 2.66)), 0.036, 0.024, RHD),
    (Vector((0.0, -0.495, 2.77)), 0.010, 0.010, RHD),
]
P.tube_path(crest_h, 14, 'GOLD', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)

# Smoothly Contoured Curved Visor Band hugging the front of the helmet (replaces boxy rectangles!)
visor_rings = []
for z, dr, fv in ((2.295, 0.024, 0.72), (2.345, 0.030, 0.85), (2.415, 0.030, 0.85), (2.465, 0.024, 0.72)):
    ring = []
    for i in range(21):
        ang = math.pi + math.radians(-42.0 + 84.0 * i / 20.0)
        ring.append((helm_pt(ang, z, 0.47, 0.48, dr), fv, RHD))
    visor_rings.append(ring)
P.ring_loft(visor_rings, 'VOID', cap_start=False, cap_end=False, closed=False)

# Smooth Curved Gold Upper & Lower Visor Trim Pipes (conforms smoothly to helmet curve!)
for z_rim in (2.285, 2.475):
    rim_pts = []
    for i in range(19):
        ang = math.pi + math.radians(-45.0 + 90.0 * i / 18.0)
        rim_pts.append((helm_pt(ang, z_rim, 0.47, 0.48, 0.032), 0.020, 0.022, RHD))
    P.tube_path(rim_pts, 14, 'GOLD', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
# Sleek Curved Vertical Gold Nasal Bar down center of visor
nasal_pts = [
    (Vector((0.0, -0.548, 2.21)), 0.026, 0.022, RHD),
    (Vector((0.0, -0.562, 2.38)), 0.028, 0.026, RHD),
    (Vector((0.0, -0.550, 2.55)), 0.024, 0.022, RHD),
]
P.tube_path(nasal_pts, 16, 'GOLD', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)

# Crisp Curved Glowing Sky-Azure Eyes conforming smoothly in front of the curved dark visor!
for sx in (-1, 1):
    def v_eye(u, v):
        ang = math.pi + sx * math.radians(10.0 + 25.0 * u)
        z = 2.345 + 0.020 * u + 0.068 * v
        return helm_pt(ang, z, 0.47, 0.48, 0.036)
    c_id = P.vert(v_eye(0.5, 0.5), 0.04, RHD)
    c_uv = [(0.02, 0.22), (0.06, 0.85), (0.22, 1.00), (0.84, 0.98), (0.98, 0.72), (0.94, 0.18), (0.76, 0.02), (0.18, 0.02)]
    r_ids = [P.vert(v_eye(u, v), 0.08 + 0.22 * (1.0 - v), RHD) for u, v in c_uv]
    for k in range(len(r_ids)):
        k2 = (k + 1) % len(r_ids)
        P.tri(r_ids[k], c_id, r_ids[k2], 'GLOW') if sx < 0 else P.tri(r_ids[k2], c_id, r_ids[k], 'GLOW')

# Graceful Swept 4-Feather Layered Winged Helm Crests (curved bezier feathers + sculpted gold wing sockets!)
for sx in (-1, 1):
    # Gold sculpted temple rosette socket
    P.super_ellipsoid((sx * 0.455, 0.04, 2.50), 0.055, 0.085, 0.085, 2.0, 16, 8, 'GOLD', RHD)
    for wf, dz, dy, L, blk in (
        (0,  0.14, 0.02, 0.42, 'CREAM'),
        (1,  0.04, 0.06, 0.37, 'CREAM'),
        (2, -0.05, 0.10, 0.31, 'CREAM'),
        (3, -0.14, 0.13, 0.24, 'GOLD'),
    ):
        A0 = Vector((sx * 0.45, 0.04 + dy * 0.3, 2.50 + dz * 0.35))
        A1 = Vector((sx * (0.48 + L * 0.45), 0.12 + dy * 0.8, 2.62 + dz * 0.85 + 0.12))
        A2 = Vector((sx * (0.46 + L * 0.92), 0.26 + dy * 1.3, 2.74 + dz + 0.18))
        A3 = Vector((sx * (0.44 + L),        0.38 + dy * 1.6, 2.72 + dz + 0.12))
        f_pts = []
        for i in range(9):
            t = i / 8.0
            mt = 1.0 - t
            pt = (mt**3) * A0 + 3 * (mt**2) * t * A1 + 3 * mt * (t**2) * A2 + (t**3) * A3
            w_th = 0.022 * math.sin(math.pi * (0.15 + 0.80 * t)) + 0.005
            w_wd = 0.054 * math.sin(math.pi * (0.18 + 0.78 * t)) + 0.008
            f_pts.append((pt, w_th, w_wd, RHD))
        P.tube_path(f_pts, 14, blk, up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)

# Silky Smooth Arching Royal Sapphire Horsehair Helm Plume (18 cubic-bezier points!)
P.super_ellipsoid((0.0, 0.01, 2.86), 0.088, 0.098, 0.068, 2.1, 20, 8, 'GOLD', RHD)
P0, P1, P2, P3 = Vector((0, 0.02, 2.91)), Vector((0, 0.16, 3.34)), Vector((0, 0.70, 3.18)), Vector((0, 0.80, 2.32))
plume_pts = []
for i in range(18):
    t = i / 17.0
    mt = 1.0 - t
    pt = (mt**3) * P0 + 3 * (mt**2) * t * P1 + 3 * mt * (t**2) * P2 + (t**3) * P3
    rad = 0.138 * math.sin(math.pi * (0.16 + 0.80 * t)) * (1.0 - 0.18 * t)
    plume_pts.append((pt, rad, rad * 1.06, RHD))
P.tube_path(plume_pts, 24, 'ROYAL', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
NEW.append(P.build())

# 8. Heroic Layered Smooth Pauldrons, Armored Arms & Gauntlets
P = Part('Knight_ArmsPauldrons', None, sharp_deg=60)
for sx, abn, hbn in ((-1, 'rider_arm_r', 'rider_hand_r'), (1, 'rider_arm_l', 'rider_hand_l')):
    wa, wh = {abn: 1.0}, {hbn: 1.0}
    P.super_ellipsoid((sx * 0.42, -0.02, 1.89), 0.215, 0.225, 0.195, 2.1, 26, 12, 'SILVER', {'rider_chest': 0.35, abn: 0.65})
    P.super_ellipsoid((sx * 0.45, -0.02, 1.77), 0.225, 0.235, 0.048, 2.1, 26, 8, 'GOLD', {'rider_chest': 0.25, abn: 0.75})
    # Royal blue shoulder medallion accent
    P.super_ellipsoid((sx * 0.59, -0.02, 1.90), 0.045, 0.072, 0.072, 2.0, 16, 8, 'GOLD', {'rider_chest': 0.30, abn: 0.70})
    arm_p = [
        (Vector((sx * 0.38, -0.02, 1.84)), 0.105, 0.105, wa),
        (Vector((sx * 0.48, -0.14, 1.66)), 0.095, 0.095, wa),
        (Vector((sx * 0.51, -0.24, 1.55)), 0.102, 0.102, {abn: 0.5, hbn: 0.5}),
        (Vector((sx * 0.52, -0.44, 1.55)), 0.105, 0.105, wh),
    ]
    P.tube_path(arm_p, 20, 'SILVER', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
    P.super_ellipsoid((sx * 0.52, -0.52, 1.55), 0.108, 0.115, 0.105, 2.2, 22, 10, 'DARKSTEEL', wh)
    P.cyl_along((sx * 0.52, -0.42, 1.55), (sx * 0.52, -0.46, 1.55), 0.114, 0.116, 22, 'GOLD', 0.14, 0.55, Vector((0, 0, 1)), True, 0.0, wh)
NEW.append(P.build())

# 9. LEFT ARM WEAPON: DOMED ROYAL HERALDIC HEATER SHIELD (Smooth Convex 3D Curvature + Raised Gold Cross & Gem!)
P = Part('Knight_RoyalShield', RHL, sharp_deg=56)
SH_M = Matrix.Translation((0.66, -0.42, 1.58)) @ Matrix.Rotation(math.radians(-26), 4, 'Z') @ Matrix.Rotation(math.radians(8), 4, 'X')
def shp(x, y, z):
    return SH_M @ Vector((x, y, z))

sh_contour = [
    ( 0.00,  0.34), ( 0.10,  0.34), ( 0.19,  0.33), ( 0.26,  0.30), ( 0.275, 0.22),
    ( 0.265, 0.10), ( 0.235,-0.04), ( 0.185,-0.18), ( 0.125,-0.30), ( 0.060,-0.39),
    ( 0.00, -0.44), (-0.060,-0.39), (-0.125,-0.30), (-0.185,-0.18), (-0.235,-0.04),
    (-0.265, 0.10), (-0.275, 0.22), (-0.26,  0.30), (-0.19,  0.33), (-0.10,  0.34),
]
def sh_dome(y, z):
    return 0.036 * max(0.0, 1.0 - (y / 0.30) ** 2 - ((z + 0.03) / 0.44) ** 2)

sh_back  = [(shp(-0.024 + 0.5 * sh_dome(y, z), y, z), 0.78, RHL) for y, z in sh_contour]
sh_rim_o = [(shp( 0.030 + sh_dome(y, z), y * 1.03, z * 1.03), 0.20, RHL) for y, z in sh_contour]
sh_rim_i = [(shp( 0.046 + sh_dome(y, z), y * 0.85, z * 0.85), 0.24, RHL) for y, z in sh_contour]
sh_face  = [(shp( 0.032 + sh_dome(y, z), y * 0.83, z * 0.83), 0.34, RHL) for y, z in sh_contour]
P.ring_loft([sh_back, sh_rim_o, sh_rim_i, sh_face], ['GOLD', 'GOLD', 'ROYAL'], cap_start=True, cap_end=True)
# Smooth Rounded Gold Cross Emblem conforming to domed shield face + Glowing Azure Gem Boss!
P.cyl_along(shp(0.066, 0.0, -0.28), shp(0.066, 0.0, 0.24), 0.034, 0.034, 16, 'GOLD', 0.12, 0.48, SH_M.to_3x3() @ Vector((1, 0, 0)), True, 0.0, RHL)
P.cyl_along(shp(0.066, -0.175, 0.07), shp(0.066, 0.175, 0.07), 0.032, 0.032, 16, 'GOLD', 0.12, 0.48, SH_M.to_3x3() @ Vector((1, 0, 0)), True, 0.0, RHL)
P.super_ellipsoid(shp(0.088, 0.0, 0.07), 0.032, 0.056, 0.056, 2.0, 18, 8, 'GLOW', RHL, SH_M.to_3x3())
NEW.append(P.build())

# 10. RIGHT HAND WEAPON: HUGE ROYAL JOUSTING LANCE WITH CONICAL VAMPLATE & SILKY S-WAVE PENNANT!
P = Part('Knight_JoustingLance', RHR, sharp_deg=56)
LN_M = Matrix.Translation((-0.52, -0.52, 1.55)) @ Matrix.Rotation(math.radians(20), 4, 'X')
def lnp(x, y, z):
    return LN_M @ Vector((x, y, z))

P.cyl_along(lnp(0, 0.56, 0), lnp(0, 0.44, 0), 0.045, 0.072, 22, 'GOLD', 0.14, 0.55, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)
P.cyl_along(lnp(0, 0.44, 0), lnp(0, 0.12, 0), 0.068, 0.052, 22, 'DARKLEATHER', 0.30, 0.72, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)
P.cyl_along(lnp(0, 0.12, 0), lnp(0, -0.10, 0), 0.050, 0.052, 22, 'LEATHER', 0.30, 0.70, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)

v_specs = [
    (-0.10, 0.220, 'GOLD',   0.20),
    (-0.14, 0.230, 'GOLD',   0.15),
    (-0.17, 0.218, 'SILVER', 0.24),
    (-0.32, 0.160, 'SILVER', 0.34),
    (-0.46, 0.115, 'GOLD',   0.20),
    (-0.50, 0.104, 'GLOW',   0.10),
    (-0.54, 0.098, 'GOLD',   0.20),
]
v_rings, v_blks = [], []
for idx_v, (ly, rad, blk, fv) in enumerate(v_specs):
    ring = []
    for j in range(32):
        ang = 2.0 * math.pi * j / 32.0
        ca, sa = math.cos(ang), math.sin(ang)
        ring.append((lnp(rad * sa, ly, rad * ca), fv + 0.35 * (0.5 - 0.5 * ca), RHR))
    v_rings.append(ring)
    if idx_v < len(v_specs) - 1:
        v_blks.append(blk)
P.ring_loft(v_rings, v_blks, cap_start=True, cap_end=False)

sh_rings, sh_blks = [], []
N_SH = 14
for i in range(N_SH):
    t = i / (N_SH - 1)
    ly = -0.54 - 1.66 * t
    rad = 0.094 * (1.0 - 0.62 * t)
    ring = []
    for j in range(28):
        ang = 2.0 * math.pi * j / 28.0
        flute = 1.0 + 0.055 * math.cos(6.0 * ang + 8.0 * t)
        ca, sa = math.cos(ang), math.sin(ang)
        ring.append((lnp(rad * flute * sa, ly, rad * flute * ca), 0.18 + 0.56 * (0.5 - 0.5 * ca), RHR))
    sh_rings.append(ring)
    if i < N_SH - 1:
        sh_blks.append('ROYAL' if (i % 3 == 1) else 'SILVER')
P.ring_loft(sh_rings, sh_blks, cap_start=False, cap_end=True)

P.cyl_along(lnp(0, -2.18, 0), lnp(0, -2.26, 0), 0.044, 0.056, 20, 'GOLD', 0.12, 0.50, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)
P.cyl_along(lnp(0, -2.25, 0), lnp(0, -2.58, 0), 0.052, 0.004, 16, 'SILVER', 0.10, 0.55, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)

# Silky 14-point S-wave Fluttering Royal Pennant Banner
pen_rings = []
N_PEN = 14
for i in range(N_PEN):
    t = i / (N_PEN - 1)
    ly = -2.14 + 0.12 * t
    lz = -0.05 - 0.60 * t
    lx_wave = 0.058 * math.sin(2.4 * math.pi * t) * (0.25 + 0.75 * t)
    hw_y = 0.115 * (1.0 - 0.48 * t)
    pen_rings.append([
        (lnp(lx_wave - 0.012, ly - hw_y, lz), 0.22 + 0.40 * t, RHR),
        (lnp(lx_wave + 0.012, ly - hw_y, lz), 0.22 + 0.40 * t, RHR),
        (lnp(lx_wave + 0.012, ly + hw_y, lz), 0.32 + 0.40 * t, RHR),
        (lnp(lx_wave - 0.012, ly + hw_y, lz), 0.32 + 0.40 * t, RHR),
    ])
pen_blks = ['GOLD'] + ['ROYAL'] * (N_PEN - 4) + ['GOLD', 'GOLD']
P.ring_loft(pen_rings, pen_blks, cap_start=True, cap_end=True)
NEW.append(P.build())

# ---------- Join into ONE smooth SkinnedMesh "Cavalry_Body" on Cavalry_Rig
bpy.ops.object.select_all(action='DESELECT')
allm = [o for o in bpy.data.objects if o.type == 'MESH']
body = allm[0]
with bpy.context.temp_override(active_object=body, selected_editable_objects=allm, selected_objects=allm, object=body):
    bpy.ops.object.join()

body.name = 'Cavalry_Body'
body.data.name = 'Cavalry_Body'
body.data.validate(verbose=False)

# ==============================================================================
# PART C: 6 BUILT-IN CAVALRY ANIMATIONS EMBEDDED RIGHT IN THE GLB!
# (Idle, Gallop, Charge, Attack, Hit, Death)
# ==============================================================================
bpy.context.scene.render.fps = 30
arm.animation_data_create()

def make_action(name, n_frames, pose_fn):
    act = bpy.data.actions.new(name=name)
    arm.animation_data.action = act
    if hasattr(arm.animation_data, 'action_slot') and act.slots:
        arm.animation_data.action_slot = act.slots[0]
    for f in range(n_frames + 1):
        t = f / float(n_frames)
        for pb in arm.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
        pose_fn(arm.pose.bones, t)
        for pb in arm.pose.bones:
            pb.keyframe_insert(data_path='location', frame=f)
            pb.keyframe_insert(data_path='rotation_euler', frame=f)
    # Push onto its own NLA track so glTF exporter exports ALL 6 clips cleanly!
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, act)
    st.name = name
    arm.animation_data.action = None

def rx(pb, deg): pb.rotation_euler.x = math.radians(deg)
def ry(pb, deg): pb.rotation_euler.y = math.radians(deg)
def rz(pb, deg): pb.rotation_euler.z = math.radians(deg)

# 1. Idle (2.0 s loop: proud warhorse breathing, gentle head nod, tail swish, cape sway)
def anim_idle(B, t):
    s = math.sin(2 * math.pi * t)
    s2 = math.sin(4 * math.pi * t)
    B['horse_body'].location.z = 0.025 * s
    rx(B['horse_neck'], 3.5 * s)
    rx(B['horse_head'], -4.0 * s)
    rx(B['horse_tail_1'], 8.0 * s)
    rz(B['horse_tail_1'], 10.0 * s2)
    rx(B['horse_tail_2'], 10.0 * s)
    rx(B['rider_chest'], -2.5 * s)
    rx(B['rider_head'], 2.0 * s)
    rx(B['rider_cape_1'], 6.0 + 4.0 * s)
    rx(B['rider_cape_2'], 8.0 + 6.0 * math.sin(2 * math.pi * t - 0.8))
    rx(B['rider_arm_r'], 2.0 * s)
    rx(B['rider_arm_l'], -1.5 * s)

# 2. Gallop (0.7 s loop: authentic 4-beat warhorse gallop, knees & hooves folding, body pitching & bouncing!)
def anim_gallop(B, t):
    w = 2 * math.pi * t
    B['horse_body'].location.z = 0.11 * math.sin(w)
    rx(B['horse_body'], 8.5 * math.cos(w))
    rx(B['horse_neck'], -10.0 - 9.0 * math.cos(w - 0.5))
    rx(B['horse_head'], 8.0 + 7.0 * math.cos(w - 0.8))
    # 4-beat gallop: front legs reach BOLDLY FORWARD (-Y) while hind legs kick BACKWARD (+Y) at peak stride!
    for tag, ph, amp_u, amp_l in (('fl', 0.0, -40, 38), ('fr', 0.45, -40, 38), ('bl', 3.05, -38, -32), ('br', 3.50, -38, -32)):
        su = math.sin(w + ph)
        sl = max(0.0, math.sin(w + ph))
        rx(B[f'leg_{tag}_u'], amp_u * su)
        rx(B[f'leg_{tag}_l'], amp_l * sl)
        rx(B[f'hoof_{tag}'], 16.0 * sl)
    rx(B['horse_tail_1'], 26.0 + 10.0 * math.sin(w - 0.6))
    rx(B['horse_tail_2'], 18.0 + 12.0 * math.sin(w - 1.2))
    rx(B['rider_chest'], -12.0 - 5.0 * math.cos(w))
    rx(B['rider_head'], 10.0 + 3.0 * math.cos(w))
    rx(B['rider_cape_1'], 28.0 + 10.0 * math.sin(w - 0.4))
    rx(B['rider_cape_2'], 22.0 + 14.0 * math.sin(w - 1.1))
    rx(B['rider_arm_r'], -6.0 + 4.0 * math.sin(w))
    rx(B['rider_arm_l'], -8.0 - 3.0 * math.sin(w))

# 3. Charge (0.6 s loop: FULL JOUSTING CHARGE — Knight leans low, couches Lance DEAD HORIZONTAL straight ahead, raises Shield!)
def anim_charge(B, t):
    w = 2 * math.pi * t
    B['horse_body'].location.z = 0.13 * math.sin(w)
    rx(B['horse_body'], 10.0 * math.cos(w))
    rx(B['horse_neck'], -18.0 - 8.0 * math.cos(w - 0.4))
    rx(B['horse_head'], 14.0 + 6.0 * math.cos(w - 0.7))
    for tag, ph, amp_u, amp_l in (('fl', 0.0, -44, 42), ('fr', 0.40, -44, 42), ('bl', 3.10, -42, -32), ('br', 3.50, -42, -32)):
        su = math.sin(w + ph)
        sl = max(0.0, math.sin(w + ph))
        rx(B[f'leg_{tag}_u'], amp_u * su)
        rx(B[f'leg_{tag}_l'], amp_l * sl)
        rx(B[f'hoof_{tag}'], 18.0 * sl)
    rx(B['horse_tail_1'], 34.0 + 10.0 * math.sin(w - 0.5))
    rx(B['horse_tail_2'], 26.0 + 14.0 * math.sin(w - 1.1))
    # Knight crouched low in jousting charge!
    rx(B['rider_chest'], -22.0 - 4.0 * math.cos(w))
    rx(B['rider_head'], 18.0 + 3.0 * math.cos(w))
    rx(B['rider_cape_1'], 38.0 + 10.0 * math.sin(w - 0.3))
    rx(B['rider_cape_2'], 28.0 + 15.0 * math.sin(w - 1.0))
    # Couched lance straight forward horizontal!
    rx(B['rider_arm_r'], -8.0)
    rx(B['rider_hand_r'], 10.0)
    # Shield drawn across front-left chest
    rz(B['rider_arm_l'], -16.0)
    rx(B['rider_arm_l'], -12.0)

# 4. Attack (0.9 s one-shot: Warhorse rears/lunges + Knight thrusts Jousting Lance powerfully forward!)
def anim_attack(B, t):
    # 0..0.35 wind-up (horse rears slightly, lance pulls back), 0.35..0.60 powerful thrust, 0.60..1.0 recover
    if t < 0.35:
        k = math.sin(0.5 * math.pi * t / 0.35)
        B['horse_body'].location.z = 0.16 * k
        rx(B['horse_body'], 18.0 * k)
        rx(B['leg_fl_u'], 48.0 * k); rx(B['leg_fr_u'], 42.0 * k)
        rx(B['leg_fl_l'], -55.0 * k); rx(B['leg_fr_l'], -48.0 * k)
        rx(B['horse_neck'], 10.0 * k)
        rx(B['rider_chest'], 10.0 * k)
        rx(B['rider_arm_r'], 18.0 * k)
        rx(B['rider_hand_r'], 8.0 * k)
    elif t < 0.62:
        k = (t - 0.35) / 0.27
        sk = math.sin(math.pi * k)
        B['horse_body'].location.z = 0.16 * (1.0 - k)
        B['horse_body'].location.y = -0.22 * sk
        rx(B['horse_body'], 18.0 * (1.0 - k) - 10.0 * sk)
        rx(B['leg_fl_u'], 48.0 * (1.0 - k) - 20.0 * sk); rx(B['leg_fr_u'], 42.0 * (1.0 - k) - 15.0 * sk)
        rx(B['leg_fl_l'], -55.0 * (1.0 - k)); rx(B['leg_fr_l'], -48.0 * (1.0 - k))
        rx(B['rider_chest'], -24.0 * sk)
        rx(B['rider_head'], 16.0 * sk)
        rx(B['rider_arm_r'], -22.0 * sk)
        B['rider_hand_r'].location.y = -0.26 * sk
        rx(B['rider_hand_r'], 22.0 * sk)
        rx(B['rider_cape_1'], 34.0 * sk)
    else:
        k = 1.0 - (t - 0.62) / 0.38
        rx(B['rider_chest'], -8.0 * k)
        rx(B['rider_cape_1'], 12.0 * k)

# 5. Hit (0.5 s one-shot: shield block recoil & horse tosses head)
def anim_hit(B, t):
    k = math.sin(math.pi * t)
    B['horse_body'].location.y = 0.14 * k
    rx(B['horse_body'], 8.0 * k)
    rx(B['horse_neck'], 16.0 * k)
    rx(B['horse_head'], 14.0 * k)
    rx(B['rider_chest'], 16.0 * k)
    rx(B['rider_head'], 12.0 * k)
    rz(B['rider_arm_l'], -24.0 * k)
    rx(B['rider_arm_r'], 15.0 * k)

# 6. Death (1.0 s one-shot: horse & knight topple cleanly to the side)
def anim_death(B, t):
    k = min(1.0, (t / 0.75) ** 1.5)
    B['horse_body'].location.z = -0.62 * k
    ry(B['horse_body'], 84.0 * k)
    rx(B['horse_neck'], -20.0 * k)
    rx(B['horse_head'], 18.0 * k)
    for tag in ('fl', 'fr', 'bl', 'br'):
        rx(B[f'leg_{tag}_u'], 25.0 * k)
        rx(B[f'leg_{tag}_l'], -30.0 * k)
    rx(B['rider_chest'], -18.0 * k)
    rx(B['rider_arm_r'], 28.0 * k)
    rx(B['rider_cape_1'], 22.0 * k)

make_action('Idle',   60, anim_idle)
make_action('Gallop', 21, anim_gallop)
make_action('Charge', 18, anim_charge)
make_action('Attack', 27, anim_attack)
make_action('Hit',    15, anim_hit)
make_action('Death',  30, anim_death)

# Reset pose to rest before export
for pb in arm.pose.bones:
    pb.location = (0, 0, 0)
    pb.rotation_euler = (0, 0, 0)

for im in list(bpy.data.images):
    if im not in (IMG, EMI):
        bpy.data.images.remove(im)

os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_skins=True,
    export_yup=True,
    export_image_format='AUTO',
)
tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print('saved', OUT, 'tris', tris, 'verts', len(body.data.vertices), 'bones', len(arm.data.bones), 'anims', len(arm.animation_data.nla_tracks))
