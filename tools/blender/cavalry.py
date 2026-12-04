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
bsdf.inputs['Roughness'].default_value = 0.56  # clean satin-vinyl / brushed-metal KayKit finish
bsdf.inputs['Metallic'].default_value = 0.12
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
# PART A: ARMORED KAYKIT WARHORSE (DESTRIER)
# ==============================================================================
# 1. Horse Muscular Barrel Torso + Royal Sapphire Caparison Barding + Armored Peytral Chestplate + High-Backed War Saddle
P = Part('Horse_BodyBarding', HB, sharp_deg=56)
# Chunky muscular horse barrel: y = -0.82 (chest) .. +0.84 (rump), z = 0.72..1.32, x = +-0.42
barrel_sec = [
    (-0.84, 1.04, 0.24, 0.24),
    (-0.68, 1.06, 0.39, 0.34),
    (-0.42, 1.04, 0.43, 0.33),
    ( 0.00, 1.00, 0.40, 0.30),  # slight saddle dip in middle back
    ( 0.44, 1.05, 0.43, 0.33),
    ( 0.72, 1.06, 0.38, 0.31),
    ( 0.86, 1.02, 0.20, 0.20),
]
b_rings = []
for y, zc, rx, rz in barrel_sec:
    ring = []
    for j in range(32):
        ang = 2.0 * math.pi * j / 32.0
        ca, sa = math.cos(ang), math.sin(ang)  # ca=Z, sa=X
        # Slightly flatter top back, fuller belly
        pz = zc + rz * ca * (0.92 if ca > 0 else 1.06)
        px = rx * sa
        fv = 0.16 + 0.66 * (0.5 - 0.5 * ca)
        ring.append((Vector((px, y, pz)), fv, HB))
    b_rings.append(ring)
P.ring_loft(b_rings, 'HORSE', cap_start=True, cap_end=True)

# Flowing Royal Sapphire Caparison (Horse Barding Skirt) draped cleanly over front chest & rear flanks!
# Front Caparison Skirt (drapes over horse chest y = -0.25 .. -0.92, z = 1.28 down to 0.54 with gold scalloped border!)
def caparison_skirt(y_center, y_rad, x_rad, z_top, z_bot, front_mode=True, n_ang=48):
    s_steps = [0.0, 0.22, 0.50, 0.78, 0.80, 0.96, 1.0]
    blks = ['ROYAL', 'ROYAL', 'ROYAL', 'GOLD', 'GOLD', 'GOLD']
    rings = []
    for s in s_steps:
        ring = []
        for i in range(n_ang):
            ang = math.radians(-108 + 216 * i / (n_ang - 1))
            sa, ca = math.sin(ang), math.cos(ang)
            dir_y = -1.0 if front_mode else 1.0
            # Generous outward arch over horse flanks so horse body NEVER pokes through!
            rx = x_rad * (0.98 + 0.14 * s)
            ry = y_rad * (0.92 + 0.16 * s)
            px = rx * sa
            py = y_center + dir_y * ry * max(-0.22, ca)
            scallop = 0.032 * math.cos(6.0 * ang) * (s ** 1.5)
            # Soft shoulder curve near top (s=0..0.22)
            pz = z_top + (z_bot - z_top) * (s ** 1.15) + scallop
            fv = 0.22 + 0.45 * s if s < 0.79 else 0.28 + 0.25 * (s - 0.79) / 0.21
            ring.append((Vector((px, py, pz)), fv, HB))
        rings.append(ring)
    P.ring_loft(rings, blks, cap_start=False, cap_end=False, closed=False)
    in_rings = [[(co * Vector((0.96, 1.0, 1.0)) + Vector((0, 0.022 if front_mode else -0.022, 0.008)), 0.65, HB) for co, _, _ in r] for r in (rings[-1], rings[2])]
    P.ring_loft(in_rings, 'CREAM', cap_start=False, cap_end=False, closed=False)

caparison_skirt(-0.34, 0.63, 0.50, 1.28, 0.54, front_mode=True)
caparison_skirt( 0.34, 0.62, 0.50, 1.28, 0.56, front_mode=False)

# Armored Silver-and-Gold Peytral (Horse Chestplate) over the front caparison + Gold Heraldic Medallion!
P.super_ellipsoid((0.0, -0.78, 1.04), 0.38, 0.18, 0.22, 2.2, 24, 10, 'SILVER', HB)
P.cyl_along((0.0, -0.94, 1.04), (0.0, -0.99, 1.04), 0.11, 0.085, 18, 'GOLD', 0.12, 0.55, Vector((0, 0, 1)), True, 0.0, HB)
P.cyl_along((0.0, -0.985, 1.04), (0.0, -1.005, 1.04), 0.055, 0.045, 14, 'GLOW', 0.05, 0.35, Vector((0, 0, 1)), True, 0.0, HB)

# High-Backed Armored Knight War Saddle (leather seat + tall silver-and-gold pommel & cantle!)
P.box_oriented((0.0, 0.04, 1.26), (0.36, 0, 0), (0, 0.34, 0), (0, 0, 0.065), 'DARKLEATHER', 0.30, 0.55, 0.80, HB, bev=0.32)
# Front Pommel Arch
P.box_oriented((0.0, -0.26, 1.38), (0.30, 0, 0), (0, 0.06, 0), (0, 0, 0.12), 'SILVER', 0.18, 0.45, 0.72, HB, bev=0.30)
P.box_oriented((0.0, -0.26, 1.48), (0.31, 0, 0), (0, 0.068, 0), (0, 0, 0.026), 'GOLD', 0.12, 0.35, 0.65, HB, bev=0.32)
# High Rear Cantle Arch (cradles knight's lower back!)
P.box_oriented((0.0, 0.36, 1.44), (0.32, 0, 0), (0, 0.07, 0), (0, 0, 0.17), 'SILVER', 0.18, 0.45, 0.72, HB, bev=0.30)
P.box_oriented((0.0, 0.36, 1.59), (0.33, 0, 0), (0, 0.078, 0), (0, 0, 0.028), 'GOLD', 0.12, 0.35, 0.65, HB, bev=0.32)
NEW.append(P.build())

# 2. Arched Warhorse Neck + Layered Steel Crinet Plates + Sculpted Flowing Mane
P = Part('Horse_NeckMane', None, sharp_deg=56)
neck_path = [
    (Vector((0.0, -0.56, 1.12)), 0.28, 0.30, {'horse_body': 0.75, 'horse_neck': 0.25}),
    (Vector((0.0, -0.70, 1.32)), 0.24, 0.26, {'horse_body': 0.25, 'horse_neck': 0.75}),
    (Vector((0.0, -0.82, 1.54)), 0.20, 0.23, HN),
    (Vector((0.0, -0.94, 1.74)), 0.17, 0.20, {'horse_neck': 0.75, 'horse_head': 0.25}),
]
P.tube_path(neck_path, 24, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)

# 3 Layered Steel & Gold Neck Armor Plates (Crinet) wrapping the arched neck
for t_p, py, pz, rx, ry in ((0.2, -0.66, 1.28, 0.27, 0.26), (0.5, -0.76, 1.46, 0.24, 0.23), (0.8, -0.86, 1.63, 0.21, 0.20)):
    w_p = {'horse_body': 0.2, 'horse_neck': 0.8} if t_p < 0.3 else HN
    P.super_ellipsoid((0.0, py, pz), rx, ry, 0.075, 2.2, 22, 8, 'SILVER', w_p, Matrix.Rotation(math.radians(32), 3, 'X'))
    P.super_ellipsoid((0.0, py, pz - 0.045), rx * 1.02, ry * 1.02, 0.022, 2.2, 22, 6, 'GOLD', w_p, Matrix.Rotation(math.radians(32), 3, 'X'))

# Smooth Plump Flowing Golden-Cream Warhorse Mane along top crest of neck
mane_pts = [
    (Vector((0.0, -0.92, 1.88)), 0.08, 0.10, HH),
    (Vector((0.0, -0.76, 1.76)), 0.10, 0.13, HN),
    (Vector((0.0, -0.62, 1.56)), 0.11, 0.14, HN),
    (Vector((0.0, -0.50, 1.35)), 0.09, 0.12, {'horse_neck': 0.6, 'horse_body': 0.4}),
    (Vector((0.0, -0.42, 1.18)), 0.05, 0.06, HB),
]
P.tube_path(mane_pts, 16, 'MANE', up_hint=Vector((0, 1, 0)), cap_start=True, cap_end=True)
NEW.append(P.build())

# 3. Sculpted KayKit Warhorse Head + Armored Silver/Gold Chamfron + Pointed Ears + Leather Bridle
P = Part('Horse_HeadArmor', HH, sharp_deg=54)
head_path = [
    (Vector((0.0, -0.88, 1.78)), 0.19, 0.21, HH),
    (Vector((0.0, -1.08, 1.74)), 0.18, 0.20, HH),
    (Vector((0.0, -1.32, 1.62)), 0.13, 0.15, HH),
    (Vector((0.0, -1.52, 1.52)), 0.11, 0.12, HH),  # soft chunky muzzle
]
P.tube_path(head_path, 24, 'HORSE', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)

# Armored Silver-Steel Chamfron (Horse Faceplate) with Gold Rim & Forehead Horn Crest!
cham_path = [
    (Vector((0.0, -0.94, 1.86)), 0.17, 0.12, HH),
    (Vector((0.0, -1.16, 1.80)), 0.15, 0.10, HH),
    (Vector((0.0, -1.38, 1.67)), 0.11, 0.08, HH),
]
P.tube_path(cham_path, 18, 'SILVER', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
# Proud Gold Forehead Spike / Crest on the Chamfron!
P.cyl_along((0.0, -1.12, 1.86), (0.0, -1.24, 2.04), 0.042, 0.008, 14, 'GOLD', 0.12, 0.55, Vector((0, -1, 0)), True, 0.0, HH)
# Pointed Warhorse Ears
for sx in (-1, 1):
    P.cyl_along((sx * 0.12, -0.90, 1.88), (sx * 0.16, -0.92, 2.12), 0.055, 0.014, 12, 'HORSE', 0.20, 0.65, Vector((0, -1, 0)), True, 0.0, HH)
    # Expressive glossy dark eyes under armor brow
    P.super_ellipsoid((sx * 0.165, -1.10, 1.74), 0.032, 0.036, 0.032, 2.0, 14, 8, 'VOID', HH)
# Leather Bridle & Bit Rings
P.cyl_along((0.0, -1.38, 1.58), (0.0, -1.43, 1.55), 0.132, 0.128, 20, 'DARKLEATHER', 0.35, 0.72, Vector((0, 0, 1)), False, 0.0, HH, False)
for sx in (-1, 1):
    P.cyl_along((sx * 0.12, -1.40, 1.56), (sx * 0.15, -1.40, 1.56), 0.036, 0.036, 14, 'GOLD', 0.15, 0.55, Vector((0, 0, 1)), True, 0.0, HH)
NEW.append(P.build())

# 4. Four Articulated Chunky Warhorse Legs (Smooth thighs, armored steel greaves, feathered fetlocks & gold-shod hooves!)
P = Part('Horse_Legs', None, sharp_deg=54)
leg_specs = [
    ('fl',  1, -0.52, -0.53, -0.55, -0.59, 0.96, 0.48, 0.14),
    ('fr', -1, -0.52, -0.53, -0.55, -0.59, 0.96, 0.48, 0.14),
    ('bl',  1,  0.54,  0.60,  0.56,  0.52, 0.98, 0.50, 0.14),
    ('br', -1,  0.54,  0.60,  0.56,  0.52, 0.98, 0.50, 0.14),
]
for tag, sx, y_hip, y_knee, y_fet, y_hoof, z_hip, z_knee, z_fet in leg_specs:
    bu, bl, bh = f'leg_{tag}_u', f'leg_{tag}_l', f'hoof_{tag}'
    x = sx * 0.25
    # Upper muscular leg (shoulder/haunch -> knee)
    u_pts = [
        (Vector((x, y_hip, z_hip + 0.04)), 0.145, 0.165, {'horse_body': 0.4, bu: 0.6}),
        (Vector((x, 0.5 * (y_hip + y_knee), 0.5 * (z_hip + z_knee))), 0.115, 0.125, {bu: 1.0}),
        (Vector((x, y_knee, z_knee)), 0.095, 0.100, {bu: 0.5, bl: 0.5}),
    ]
    P.tube_path(u_pts, 18, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Armored Silver-and-Gold Knee Cop
    P.super_ellipsoid((x, y_knee - 0.03, z_knee), 0.098, 0.095, 0.088, 2.2, 16, 8, 'SILVER', {bu: 0.5, bl: 0.5})
    # Lower leg (knee -> fetlock) with armored shin plate
    l_pts = [
        (Vector((x, y_knee, z_knee)), 0.088, 0.092, {bu: 0.3, bl: 0.7}),
        (Vector((x, 0.5 * (y_knee + y_fet), 0.5 * (z_knee + z_fet))), 0.082, 0.085, {bl: 1.0}),
        (Vector((x, y_fet, z_fet + 0.02)), 0.105, 0.112, {bl: 0.65, bh: 0.35}),  # plump feathered fetlock!
    ]
    P.tube_path(l_pts, 18, 'HORSE', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Gold ankle ring above hoof
    P.cyl_along((x, y_fet, z_fet + 0.045), (x, y_fet, z_fet + 0.085), 0.098, 0.095, 16, 'GOLD', 0.15, 0.55, Vector((0, -1, 0)), True, 0.0, {bl: 0.7, bh: 0.3})
    # Chunky Dark Hoof planted cleanly at z = 0.0
    P.cyl_along((x, y_fet, z_fet + 0.01), (x, y_hoof, 0.004), 0.096, 0.112, 18, 'HOOF', 0.25, 0.75, Vector((0, -1, 0)), True, 0.0, {bh: 1.0})
    P.cyl_along((x, y_hoof, 0.002), (x, y_hoof, 0.024), 0.115, 0.113, 18, 'GOLD', 0.15, 0.55, Vector((0, -1, 0)), True, 0.0, {bh: 1.0})
NEW.append(P.build())

# 5. Silky Smooth S-Wave Flowing Warhorse Tail (12 spline points!)
P = Part('Horse_Tail', None, sharp_deg=65)
tail_pts = []
for i in range(12):
    t = i / 11.0
    ty = 0.78 + 0.74 * t
    tz = 1.13 - 0.80 * (t ** 1.25) + 0.08 * math.sin(math.pi * t)
    rad = 0.135 * math.sin(math.pi * (0.16 + 0.80 * t)) * (1.0 - 0.22 * t)
    w = {'horse_body': 0.5, 'horse_tail_1': 0.5} if t < 0.12 else ({'horse_tail_1': 1.0 - max(0.0, (t - 0.35) / 0.25), 'horse_tail_2': max(0.0, (t - 0.35) / 0.25)} if t < 0.60 else {'horse_tail_2': 1.0})
    tail_pts.append((Vector((0.0, ty, tz)), rad, rad * 1.06, w))
P.tube_path(tail_pts, 20, 'MANE', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
NEW.append(P.build())

# ==============================================================================
# PART B: ROYAL JOUSTING KNIGHT RIDER (SMOOTH KAYKIT CHIBI PROPORTIONS!)
# ==============================================================================
# 6. Rider Seated Armored Legs + Stirrups + Armored Torso + Layered Tassets + Flowing Knight Cape
P = Part('Knight_BodyLegs', None, sharp_deg=54)
# Seated Armored Legs straddling the horse in stirrups
for sx, lbn in ((-1, 'rider_leg_r'), (1, 'rider_leg_l')):
    wl = {lbn: 1.0}
    # Armored thigh -> knee -> shin -> sabaton boot
    leg_p = [
        (Vector((sx * 0.30,  0.02, 1.28)), 0.125, 0.135, {'rider_hips': 0.4, lbn: 0.6}),
        (Vector((sx * 0.42, -0.06, 1.08)), 0.115, 0.120, wl),
        (Vector((sx * 0.45, -0.14, 0.86)), 0.102, 0.105, wl),
        (Vector((sx * 0.44, -0.14, 0.68)), 0.095, 0.098, wl),
    ]
    P.tube_path(leg_p, 18, 'SILVER', up_hint=Vector((0, -1, 0)), cap_start=True, cap_end=True)
    # Gold Knee Cop
    P.super_ellipsoid((sx * 0.45, -0.16, 1.02), 0.088, 0.092, 0.085, 2.2, 16, 8, 'GOLD', wl)
    # Armored Sabaton Boot resting cleanly in Gold Stirrup
    P.super_ellipsoid((sx * 0.44, -0.22, 0.64), 0.105, 0.175, 0.085, 2.3, 18, 8, 'DARKSTEEL', wl)
    P.super_ellipsoid((sx * 0.44, -0.30, 0.64), 0.095, 0.105, 0.072, 2.2, 16, 8, 'SILVER', wl)
    # Leather stirrup strap & gold stirrup iron
    P.cyl_along((sx * 0.38, -0.02, 1.24), (sx * 0.46, -0.16, 0.68), 0.018, 0.018, 10, 'DARKLEATHER', 0.35, 0.72, Vector((0, -1, 0)), True, 0.0, wl)
    P.box_oriented((sx * 0.44, -0.17, 0.56), (0.115, 0, 0), (0, 0.032, 0), (0, 0, 0.016), 'GOLD', 0.15, 0.40, 0.70, wl, bev=0.30)

# Rider Hips & Belt + Royal Blue Tabard + Layered Armored Tassets
P.super_ellipsoid((0.0, 0.04, 1.38), 0.34, 0.28, 0.18, 2.4, 24, 10, 'DARKSTEEL', RH)
# Thick Leather & Gold Knight Belt
P.cyl_along((0.0, 0.04, 1.43), (0.0, 0.04, 1.54), 0.365, 0.355, 28, 'DARKLEATHER', 0.30, 0.72, Vector((0, 0, 1)), True, 0.0, {'rider_hips': 0.5, 'rider_chest': 0.5})
P.box_oriented((0.0, -0.32, 1.48), (0.11, 0, 0), (0, 0.032, 0), (0, 0, 0.072), 'GOLD', 0.12, 0.35, 0.68, {'rider_hips': 0.5, 'rider_chest': 0.5}, bev=0.28)
# Sculpted Silver Breastplate + Royal Blue Heraldic Tabard Front
P.super_ellipsoid((0.0, 0.03, 1.74), 0.38, 0.31, 0.30, 2.35, 28, 12, 'SILVER', RC)
# Royal Blue Surcoat Sash & Gold Trim across breastplate
P.box_oriented((0.0, -0.26, 1.72), (0.20, 0, 0), (0, 0.075, 0), (0, 0, 0.22), 'ROYAL', 0.20, 0.45, 0.75, RC, bev=0.30)
P.box_oriented((0.0, -0.325, 1.74), (0.040, 0, 0), (0, 0.024, 0), (0, 0, 0.16), 'GOLD', 0.12, 0.35, 0.65, RC, bev=0.30)
P.box_oriented((0.0, -0.325, 1.78), (0.125, 0, 0), (0, 0.024, 0), (0, 0, 0.036), 'GOLD', 0.12, 0.35, 0.65, RC, bev=0.30)
# Armored Gorget Collar with Gold Rim
P.cyl_along((0.0, 0.02, 1.94), (0.0, 0.02, 2.06), 0.33, 0.28, 28, 'SILVER', 0.18, 0.62, Vector((0, 0, 1)), True, 0.0, RC)
P.cyl_along((0.0, 0.02, 2.02), (0.0, 0.02, 2.07), 0.30, 0.29, 28, 'GOLD', 0.14, 0.55, Vector((0, 0, 1)), True, 0.0, RC)

# Flowing Royal Sapphire Knight Cape streaming behind shoulders (weighted to rider_chest -> rider_cape_1 -> rider_cape_2!)
cape_rows = [
    (0.00, 0.28, 1.94, 0.30, {'rider_chest': 0.85, 'rider_cape_1': 0.15}),
    (0.25, 0.45, 1.70, 0.38, {'rider_chest': 0.20, 'rider_cape_1': 0.80}),
    (0.55, 0.66, 1.44, 0.46, {'rider_cape_1': 0.55, 'rider_cape_2': 0.45}),
    (0.85, 0.88, 1.18, 0.52, {'rider_cape_2': 1.0}),
    (1.00, 1.00, 1.06, 0.54, {'rider_cape_2': 1.0}),
]
c_out_rings, c_in_rings = [], []
for s, cy, cz, hw, cw in cape_rows:
    ro, ri = [], []
    for j in range(14):
        u = -1.0 + 2.0 * j / 13.0
        px = hw * u
        py = cy - 0.07 * (u * u) * (1.0 - 0.3 * s)
        pz = cz + 0.04 * math.cos(math.pi * u) * s
        fv = 0.22 + 0.46 * s if s < 0.88 else 0.26
        ro.append((Vector((px, py, pz)), fv, cw))
        ri.append((Vector((px, py - 0.028, pz - 0.012)), 0.55, cw))
    c_out_rings.append(ro)
    c_in_rings.append(list(reversed(ri)))
P.ring_loft(c_out_rings, ['ROYAL', 'ROYAL', 'ROYAL', 'GOLD'], cap_start=False, cap_end=False, closed=False)
P.ring_loft(list(reversed(c_in_rings)), ['CREAM', 'CREAM', 'CREAM', 'CREAM'], cap_start=False, cap_end=False, closed=False)
NEW.append(P.build())

# 7. ICONIC BIG KAYKIT CHIBI WINGED GREAT HELM + GLOWING AZURE EYES + ROYAL CROWN + FLOWING HORSEHAIR PLUME!
P = Part('Knight_GreatHelm', RHD, sharp_deg=52)
HC = Vector((0.0, 0.01, 2.40))
# Big bold KayKit chibi armored helm shell (radius ~0.46 -> unmistakable chunky KayKit silhouette!)
helm_secs = [
    (2.04, 0.36, 0.37, 'SILVER', 0.72),
    (2.14, 0.44, 0.45, 'SILVER', 0.55),
    (2.30, 0.47, 0.48, 'SILVER', 0.42),
    (2.48, 0.46, 0.47, 'SILVER', 0.32),
    (2.64, 0.41, 0.42, 'SILVER', 0.24),
    (2.76, 0.31, 0.32, 'SILVER', 0.18),
    (2.83, 0.17, 0.18, 'GOLD',   0.14),
]
h_rings = []
for z, rx, ry, _, fv in helm_secs:
    ring = []
    for j in range(36):
        ang = 2.0 * math.pi * j / 36.0
        sa, ca = math.sin(ang), math.cos(ang)  # ca=-1 front, ca=+1 back
        # Subtle knightly pointed front prow ridge!
        prow = 0.055 * (max(0.0, -ca) ** 2.4)
        px = rx * sa
        py = 0.01 + (ry + prow) * ca
        ring.append((Vector((px, py, z)), fv, RHD))
    h_rings.append(ring)
P.ring_loft(h_rings, ['SILVER', 'SILVER', 'SILVER', 'SILVER', 'SILVER', 'GOLD'], cap_start=True, cap_end=True)

# Dark Recessed Visor Band + Gold Trim Frame + Glowing Sky-Azure Knight Eyes!
P.box_oriented((0.0, -0.445, 2.38), (0.31, 0, 0), (0, 0.055, 0), (0, 0, 0.095), 'VOID', 0.5, 0.7, 0.9, RHD, bev=0.28)
P.box_oriented((0.0, -0.455, 2.485), (0.33, 0, 0), (0, 0.058, 0), (0, 0, 0.022), 'GOLD', 0.12, 0.32, 0.60, RHD, bev=0.30)
P.box_oriented((0.0, -0.455, 2.275), (0.33, 0, 0), (0, 0.058, 0), (0, 0, 0.022), 'GOLD', 0.12, 0.32, 0.60, RHD, bev=0.30)
# Vertical center visor nose-bar (iconic Crusader/Paladin Great Helm!)
P.box_oriented((0.0, -0.495, 2.34), (0.032, 0, 0), (0, 0.035, 0), (0, 0, 0.24), 'GOLD', 0.12, 0.32, 0.62, RHD, bev=0.30)

# Two Crisp Glowing Sky-Azure Eyes proud & unmistakable in front of the dark visor slit!
for sx in (-1, 1):
    def v_eye(u, v):
        x = sx * (0.072 + 0.215 * u)
        y = -0.508 + 0.004 * u  # cleanly in front of VOID box (front face y=-0.500) across entire eye width!
        z = 2.346 + 0.022 * u + 0.062 * v
        return Vector((x, y, z))
    c_id = P.vert(v_eye(0.5, 0.5), 0.04, RHD)
    c_uv = [(0.02, 0.18), (0.04, 0.85), (0.20, 1.00), (0.85, 0.98), (0.98, 0.75), (0.94, 0.18), (0.78, 0.02), (0.16, 0.02)]
    r_ids = [P.vert(v_eye(u, v), 0.08 + 0.24 * (1.0 - v), RHD) for u, v in c_uv]
    for k in range(len(r_ids)):
        k2 = (k + 1) % len(r_ids)
        P.tri(r_ids[k], c_id, r_ids[k2], 'GLOW') if sx > 0 else P.tri(r_ids[k2], c_id, r_ids[k], 'GLOW')

# Royal Gold Brow Crown Band with Front Crest Peak
P.cyl_along((0.0, 0.01, 2.54), (0.0, 0.01, 2.62), 0.455, 0.435, 32, 'GOLD', 0.12, 0.52, Vector((0, 0, 1)), False, 0.0, RHD, False)
P.cyl_along((0.0, -0.43, 2.58), (0.0, -0.46, 2.78), 0.055, 0.012, 12, 'GOLD', 0.10, 0.50, Vector((0, -1, 0)), True, 0.0, RHD)

# Twin Swept Silver-and-Gold Winged Helm Crests on Left & Right of Helmet!
for sx in (-1, 1):
    for wf, dz, dy, L in ((0, 0.12, 0.04, 0.36), (1, 0.00, 0.09, 0.32), (2, -0.11, 0.13, 0.26)):
        p0 = Vector((sx * 0.42, 0.02 + dy * 0.4, 2.52 + dz * 0.4))
        p1 = Vector((sx * (0.46 + L * 0.55), 0.14 + dy, 2.66 + dz + 0.10))
        p2 = Vector((sx * (0.48 + L), 0.32 + dy * 1.4, 2.76 + dz + 0.14))
        w_pts = [(p0, 0.028, 0.052, RHD), (p1, 0.026, 0.058, RHD), (p2, 0.012, 0.022, RHD)]
        P.tube_path(w_pts, 12, 'CREAM' if wf < 2 else 'GOLD', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)

# Silky Smooth Arching Royal Sapphire Horsehair Helm Plume (14 cubic-bezier points!)
P.cyl_along((0.0, 0.01, 2.80), (0.0, 0.02, 2.94), 0.075, 0.092, 20, 'GOLD', 0.14, 0.55, Vector((0, -1, 0)), True, 0.0, RHD)
P0, P1, P2, P3 = Vector((0, 0.02, 2.93)), Vector((0, 0.16, 3.30)), Vector((0, 0.68, 3.16)), Vector((0, 0.78, 2.34))
plume_pts = []
for i in range(14):
    t = i / 13.0
    mt = 1.0 - t
    pt = (mt**3) * P0 + 3 * (mt**2) * t * P1 + 3 * mt * (t**2) * P2 + (t**3) * P3
    rad = 0.132 * math.sin(math.pi * (0.18 + 0.78 * t)) * (1.0 - 0.20 * t)
    plume_pts.append((pt, rad, rad * 1.05, RHD))
P.tube_path(plume_pts, 20, 'ROYAL', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
NEW.append(P.build())

# 8. Heroic Layered Pauldrons, Armored Arms & Gauntlets
P = Part('Knight_ArmsPauldrons', None, sharp_deg=54)
for sx, abn, hbn in ((-1, 'rider_arm_r', 'rider_hand_r'), (1, 'rider_arm_l', 'rider_hand_l')):
    wa, wh = {abn: 1.0}, {hbn: 1.0}
    # Big Bold Rounded Knight Pauldron (Shoulder Armor) with Thick Gold Rim!
    P.super_ellipsoid((sx * 0.42, -0.02, 1.88), 0.21, 0.22, 0.19, 2.2, 22, 10, 'SILVER', {'rider_chest': 0.35, abn: 0.65})
    P.super_ellipsoid((sx * 0.45, -0.02, 1.77), 0.22, 0.23, 0.045, 2.2, 22, 6, 'GOLD', {'rider_chest': 0.25, abn: 0.75})
    # Upper Arm -> Elbow -> Forearm Gauntlet -> Armored Fist
    arm_p = [
        (Vector((sx * 0.38, -0.02, 1.84)), 0.105, 0.105, wa),
        (Vector((sx * 0.48, -0.14, 1.66)), 0.095, 0.095, wa),
        (Vector((sx * 0.51, -0.24, 1.55)), 0.102, 0.102, {abn: 0.5, hbn: 0.5}),
        (Vector((sx * 0.52, -0.44, 1.55)), 0.105, 0.105, wh),
    ]
    P.tube_path(arm_p, 16, 'SILVER', up_hint=Vector((0, 0, 1)), cap_start=True, cap_end=True)
    # Armored Gauntlet Fist
    P.super_ellipsoid((sx * 0.52, -0.52, 1.55), 0.108, 0.115, 0.105, 2.3, 18, 8, 'DARKSTEEL', wh)
    P.cyl_along((sx * 0.52, -0.42, 1.55), (sx * 0.52, -0.46, 1.55), 0.112, 0.114, 18, 'GOLD', 0.14, 0.55, Vector((0, 0, 1)), True, 0.0, wh)
NEW.append(P.build())

# 9. LEFT ARM WEAPON: ROYAL HERALDIC HEATER SHIELD (Beveled Sapphire Shield + Thick Gold Rim + Raised Cross & Crown!)
P = Part('Knight_RoyalShield', RHL, sharp_deg=50)
# Positioned on left outer forearm (x = +0.66, y = -0.42, z = 1.58), slightly angled forward-outward
SH_M = Matrix.Translation((0.66, -0.42, 1.58)) @ Matrix.Rotation(math.radians(-26), 4, 'Z') @ Matrix.Rotation(math.radians(8), 4, 'X')
def shp(x, y, z):
    return SH_M @ Vector((x, y, z))

# Classic curved Heater Shield contour (18 smooth perimeter points in YZ local plane, X = outward normal!)
sh_contour = [
    ( 0.00,  0.34), ( 0.14,  0.34), ( 0.25,  0.32), ( 0.27,  0.22),
    ( 0.26,  0.08), ( 0.22, -0.08), ( 0.15, -0.24), ( 0.07, -0.36),
    ( 0.00, -0.44), (-0.07, -0.36), (-0.15, -0.24), (-0.22, -0.08),
    (-0.26,  0.08), (-0.27,  0.22), (-0.25,  0.32), (-0.14,  0.34),
]
# Gently curved shield face (bulges slightly outward along +X near center)
sh_back  = [(shp(-0.025, y, z), 0.78, RHL) for y, z in sh_contour]
sh_rim_o = [(shp( 0.032, y * 1.03, z * 1.03), 0.22, RHL) for y, z in sh_contour]
sh_rim_i = [(shp( 0.045, y * 0.86, z * 0.86), 0.26, RHL) for y, z in sh_contour]
sh_face  = [(shp( 0.030, y * 0.84, z * 0.84), 0.35, RHL) for y, z in sh_contour]
P.ring_loft([sh_back, sh_rim_o, sh_rim_i, sh_face], ['GOLD', 'GOLD', 'ROYAL'], cap_start=True, cap_end=True)
# Raised Gold Cross Emblem on Shield Front!
P.box_oriented(shp(0.052, 0.0, -0.02), (SH_M.to_3x3() @ Vector((0.020, 0, 0))), (SH_M.to_3x3() @ Vector((0, 0.044, 0))), (SH_M.to_3x3() @ Vector((0, 0, 0.26))), 'GOLD', 0.12, 0.35, 0.65, RHL, bev=0.28)
P.box_oriented(shp(0.052, 0.0,  0.07), (SH_M.to_3x3() @ Vector((0.020, 0, 0))), (SH_M.to_3x3() @ Vector((0, 0.175, 0))), (SH_M.to_3x3() @ Vector((0, 0, 0.044))), 'GOLD', 0.12, 0.35, 0.65, RHL, bev=0.28)
P.cyl_along(shp(0.056, 0.0, 0.07), shp(0.082, 0.0, 0.07), 0.056, 0.042, 16, 'GLOW', 0.06, 0.38, SH_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHL)
NEW.append(P.build())

# 10. RIGHT HAND WEAPON: HUGE ROYAL JOUSTING LANCE WITH CONICAL VAMPLATE & FLUTTERING PENNANT BANNER!
P = Part('Knight_JoustingLance', RHR, sharp_deg=50)
# Rest orientation: held proudly forward & slightly elevated (+20 deg pitch up) in right gauntlet (-0.52, -0.52, 1.55)
# In Charge & Attack animations, rider_hand_r pitches down 20 deg so the lance couches DEAD HORIZONTAL STRAIGHT AHEAD!
LN_M = Matrix.Translation((-0.52, -0.52, 1.55)) @ Matrix.Rotation(math.radians(20), 4, 'X')
def lnp(x, y, z):
    # local -Y = forward along lance shaft toward tip!
    return LN_M @ Vector((x, y, z))

# Rear counterbalance butt & grip (-Y goes from +0.55 behind hand to -2.45 at lance tip!)
P.cyl_along(lnp(0, 0.56, 0), lnp(0, 0.44, 0), 0.045, 0.072, 18, 'GOLD', 0.14, 0.55, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)
P.cyl_along(lnp(0, 0.44, 0), lnp(0, 0.12, 0), 0.068, 0.052, 18, 'DARKLEATHER', 0.30, 0.72, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)
P.cyl_along(lnp(0, 0.12, 0), lnp(0, -0.10, 0), 0.050, 0.052, 18, 'LEATHER', 0.30, 0.70, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)

# Iconic Conical Gold-Trimmed Jousting Vamplate (Hand-Guard Cone right in front of the gauntlet!)
v_specs = [
    (-0.10, 0.220, 'GOLD',   0.20),
    (-0.14, 0.228, 'GOLD',   0.16),
    (-0.17, 0.215, 'SILVER', 0.25),
    (-0.32, 0.160, 'SILVER', 0.35),
    (-0.46, 0.115, 'GOLD',   0.22),
    (-0.50, 0.102, 'GLOW',   0.12),
    (-0.54, 0.098, 'GOLD',   0.22),
]
v_rings = []
v_blks = []
for idx_v, (ly, rad, blk, fv) in enumerate(v_specs):
    ring = []
    for j in range(28):
        ang = 2.0 * math.pi * j / 28.0
        ca, sa = math.cos(ang), math.sin(ang)
        ring.append((lnp(rad * sa, ly, rad * ca), fv + 0.35 * (0.5 - 0.5 * ca), RHR))
    v_rings.append(ring)
    if idx_v < len(v_specs) - 1:
        v_blks.append(blk)
P.ring_loft(v_rings, v_blks, cap_start=True, cap_end=False)

# Long Spiraled Fluted Tournament Lance Shaft (smooth 24-sided tapered shaft alternating Royal Blue & Silver rings!)
sh_rings = []
sh_blks = []
N_SH = 14
for i in range(N_SH):
    t = i / (N_SH - 1)
    ly = -0.54 - 1.66 * t  # -0.54 -> -2.20
    rad = 0.094 * (1.0 - 0.62 * t)
    ring = []
    for j in range(24):
        ang = 2.0 * math.pi * j / 24.0
        # Gentle 6-flute spiral tournament lance texture!
        flute = 1.0 + 0.065 * math.cos(6.0 * ang + 8.0 * t)
        ca, sa = math.cos(ang), math.sin(ang)
        ring.append((lnp(rad * flute * sa, ly, rad * flute * ca), 0.18 + 0.56 * (0.5 - 0.5 * ca), RHR))
    sh_rings.append(ring)
    if i < N_SH - 1:
        sh_blks.append('ROYAL' if (i % 3 == 1) else 'SILVER')
P.ring_loft(sh_rings, sh_blks, cap_start=False, cap_end=True)

# Gleaming Steel & Gold Lancehead Tip (-2.20 -> -2.58)
P.cyl_along(lnp(0, -2.18, 0), lnp(0, -2.26, 0), 0.044, 0.056, 16, 'GOLD', 0.12, 0.50, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)
P.cyl_along(lnp(0, -2.25, 0), lnp(0, -2.58, 0), 0.052, 0.004, 12, 'SILVER', 0.10, 0.55, LN_M.to_3x3() @ Vector((0, 0, 1)), True, 0.0, RHR)

# Fluttering Royal Blue & Gold Swallowtail Pennant Banner below the lance tip!
pen_rings = []
for i in range(8):
    t = i / 7.0
    ly = -2.14 + 0.10 * t
    lz = -0.05 - 0.58 * t
    lx_wave = 0.055 * math.sin(2.4 * math.pi * t)
    hw_y = 0.11 * (1.0 - 0.45 * t)
    pen_rings.append([
        (lnp(lx_wave - 0.012, ly - hw_y, lz), 0.22 + 0.40 * t, RHR),
        (lnp(lx_wave + 0.012, ly - hw_y, lz), 0.22 + 0.40 * t, RHR),
        (lnp(lx_wave + 0.012, ly + hw_y, lz), 0.32 + 0.40 * t, RHR),
        (lnp(lx_wave - 0.012, ly + hw_y, lz), 0.32 + 0.40 * t, RHR),
    ])
P.ring_loft(pen_rings, ['GOLD', 'ROYAL', 'ROYAL', 'ROYAL', 'ROYAL', 'GOLD', 'GOLD'], cap_start=True, cap_end=True)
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
