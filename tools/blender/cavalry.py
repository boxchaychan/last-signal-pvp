# ROYAL CAVALRY KNIGHT: Real KayKit Knight 2.0 + Real Quaternius Warhorse (100% Free CC0 Kitbash)
# Combines:
#   - art/tribe3d/animals/Horse.glb (real Quaternius rigged & animated warhorse, welded & smooth-subdivided)
#   - art/tribe3d/people/Knight.glb (real KayKit Knight 2.0 armor, helmet, visor, crimson cape, official texture)
#   - art/incoming/kaykit/adventurers_2.0/assets/shield_badge_color.gltf (real KayKit Royal Heater Shield)
#   - Custom fitted war saddle, matching royal crimson/gold saddlecloth, leather bridle & KayKit-matched jousting lance
# Exports ONE unified rigged GLB with 6 animations (Idle, Gallop, Charge, Attack, Hit, Death) built on
# Quaternius's real horse animations + layered knight jousting animation!
# Run:
#   blender --background --python tools/blender/cavalry.py -- [art/tribe3d/people/CavalryKnight.glb]
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = next((a for a in argv if a.endswith('.glb')), 'art/tribe3d/people/CavalryKnight.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)

HORSE_PATH  = 'art/tribe3d/animals/Horse.glb'
KNIGHT_PATH = 'art/tribe3d/people/Knight.glb'
SHIELD_PATH = 'art/incoming/kaykit/adventurers_2.0/assets/shield_badge_color.gltf'

HORSE_SCALE  = 0.54  # majestic destrier warhorse: back z = 3.5*0.54 = 1.89m, half-width x = 0.56*0.54 = 0.30m
KNIGHT_SCALE = 0.80  # heroic KayKit Knight proportion riding a big powerful warhorse!

# ==============================================================================
# 1. IMPORT REAL QUATERNIUS WARHORSE (weld split faces -> silky smooth subsurf!)
# ==============================================================================
bpy.ops.import_scene.gltf(filepath=HORSE_PATH)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o, do_unlink=True)

horse_arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
horse_arm.name = 'Cavalry_Rig'
horse_mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name == 'Horse')

# Rich chestnut warhorse satin-matte materials matching KayKit Knight's studio look!
HORSE_MAT_COLORS = {
    'Main':       ((0.34, 0.13, 0.050, 1.0), 0.60, 0.04),  # rich warhorse chestnut
    'Main_Dark':  ((0.17, 0.065, 0.025, 1.0), 0.62, 0.04), # deep shading
    'Main_Light': ((0.54, 0.27, 0.110, 1.0), 0.58, 0.04),  # warm highlights
    'Hair':       ((0.055, 0.032, 0.022, 1.0), 0.66, 0.02),# deep espresso mane & tail
    'Hooves':     ((0.075, 0.070, 0.080, 1.0), 0.45, 0.12),# satin dark hooves
    'Muzzle':     ((0.15, 0.085, 0.060, 1.0), 0.64, 0.02), # soft dark muzzle
    'Eye_White':  ((0.92, 0.90, 0.86, 1.0), 0.28, 0.0),
    'Eye_Black':  ((0.02, 0.02, 0.025, 1.0), 0.12, 0.05),
}
for m in horse_mesh.data.materials:
    if m and m.name in HORSE_MAT_COLORS and m.use_nodes:
        col, rough, met = HORSE_MAT_COLORS[m.name]
        bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            bsdf.inputs['Base Color'].default_value = col
            bsdf.inputs['Roughness'].default_value = rough
            bsdf.inputs['Metallic'].default_value = met

# CRITICAL: Quaternius Horse.glb ships with disconnected flat-shaded faces!
# Weld vertices by distance BEFORE smooth shading + Catmull-Clark Subsurf so the horse is 100% solid & silky!
bpy.ops.object.select_all(action='DESELECT')
horse_mesh.select_set(True)
bpy.context.view_layer.objects.active = horse_mesh
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.004)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')

for p in horse_mesh.data.polygons:
    p.use_smooth = True

sub = horse_mesh.modifiers.new('SmoothSubsurf', 'SUBSURF')
sub.levels = 1
sub.render_levels = 1
bpy.ops.object.modifier_move_to_index(modifier='SmoothSubsurf', index=0)
bpy.ops.object.modifier_apply(modifier='SmoothSubsurf')

# Limit vertex weights cleanly to 4 per vertex so glTF export never clips or distorts hooves!
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')

# Scale Horse Armature to majestic KayKit warhorse scale
horse_arm.scale = (HORSE_SCALE, HORSE_SCALE, HORSE_SCALE)
bpy.context.view_layer.update()

torso2_world = horse_arm.matrix_world @ horse_arm.data.bones['Torso2'].head_local
head_bone_world = horse_arm.matrix_world @ horse_arm.data.bones['Head'].head_local
print('Torso2 world:', tuple(round(x, 3) for x in torso2_world), 'Head world:', tuple(round(x, 3) for x in head_bone_world))

# ==============================================================================
# 2. IMPORT REAL KAYKIT KNIGHT 2.0
# ==============================================================================
pre_objs = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=KNIGHT_PATH)
knight_objs = [o for o in bpy.data.objects if o not in pre_objs]
for o in list(knight_objs):
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o, do_unlink=True)
        knight_objs.remove(o)

knight_arm = next(o for o in knight_objs if o.type == 'ARMATURE')
knight_meshes = [o for o in knight_objs if o.type == 'MESH']

for o in knight_meshes:
    for m in o.data.materials:
        if m and m.use_nodes:
            bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf:
                bsdf.inputs['Roughness'].default_value = 0.60

# Seat Knight cleanly on top of the warhorse saddle!
# Scaled horse back top: y ≈ -0.05..+0.25, z ≈ 1.88, half-width x ≈ 0.30
# Knight hips are at local z = 0.41 -> 0.41 * 0.80 = 0.33, so knight_arm.z = 1.54 seats hips at z = 1.87!
knight_arm.scale = (KNIGHT_SCALE, KNIGHT_SCALE, KNIGHT_SCALE)
knight_arm.location = (0.0, 0.08, 1.54)
bpy.context.view_layer.update()

bpy.context.view_layer.objects.active = knight_arm
bpy.ops.object.mode_set(mode='POSE')
for pb in knight_arm.pose.bones:
    pb.rotation_mode = 'XYZ'

def set_pose(bname, rx=0, ry=0, rz=0):
    if bname in knight_arm.pose.bones:
        knight_arm.pose.bones[bname].rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ')

# Legs straddling the majestic warhorse barrel cleanly + bent down into stirrups!
set_pose('upperleg.l', rx=-24, ry=10,  rz=-42)
set_pose('lowerleg.l', rx=42,  ry=0,   rz=12)
set_pose('foot.l',     rx=-10, ry=0,   rz=0)
set_pose('upperleg.r', rx=-24, ry=-10, rz=42)
set_pose('lowerleg.r', rx=42,  ry=0,   rz=-12)
set_pose('foot.r',     rx=-10, ry=0,   rz=0)

# Heroic upright-leaning riding posture
set_pose('spine',      rx=4,   ry=0,  rz=0)
set_pose('chest',      rx=3,   ry=0,  rz=0)
set_pose('head',       rx=-5,  ry=0,  rz=0)

# Left arm: held neatly outward-forward carrying the Royal Heater Shield!
set_pose('upperarm.l', rx=16,  ry=32, rz=-34)
set_pose('lowerarm.l', rx=0,   ry=0,  rz=-36)
set_pose('hand.l',     rx=0,   ry=0,  rz=0)

# Right arm: held cleanly at side-forward couching the Royal Jousting Lance!
set_pose('upperarm.r', rx=16,  ry=-26, rz=38)
set_pose('lowerarm.r', rx=0,   ry=0,   rz=28)
set_pose('hand.r',     rx=0,   ry=0,   rz=0)

bpy.context.view_layer.update()

RIDER_BONE_MAP = [
    ('rider_hips',      'Torso2',          'hips'),
    ('rider_spine',     'rider_hips',      'spine'),
    ('rider_chest',     'rider_spine',     'chest'),
    ('rider_head',      'rider_chest',     'head'),
    ('rider_arm_l',     'rider_chest',     'upperarm.l'),
    ('rider_forearm_l', 'rider_arm_l',     'lowerarm.l'),
    ('rider_hand_l',    'rider_forearm_l', 'hand.l'),
    ('rider_arm_r',     'rider_chest',     'upperarm.r'),
    ('rider_forearm_r', 'rider_arm_r',     'lowerarm.r'),
    ('rider_hand_r',    'rider_forearm_r', 'hand.r'),
]

knight_posed_bones = {}
for new_n, _, orig_n in RIDER_BONE_MAP:
    pb = knight_arm.pose.bones[orig_n]
    h_w = knight_arm.matrix_world @ pb.head
    t_w = knight_arm.matrix_world @ pb.tail
    knight_posed_bones[new_n] = (h_w.copy(), t_w.copy())

handslot_l_mat = (knight_arm.matrix_world @ knight_arm.pose.bones['handslot.l'].matrix).copy()
handslot_r_mat = (knight_arm.matrix_world @ knight_arm.pose.bones['handslot.r'].matrix).copy()
foot_l_pos = (knight_arm.matrix_world @ knight_arm.pose.bones['foot.l'].head).copy()
foot_r_pos = (knight_arm.matrix_world @ knight_arm.pose.bones['foot.r'].head).copy()

bpy.ops.object.mode_set(mode='OBJECT')

VG_REMAP = {
    'root': 'rider_hips', 'hips': 'rider_hips',
    'upperleg.l': 'rider_hips', 'lowerleg.l': 'rider_hips', 'foot.l': 'rider_hips', 'toes.l': 'rider_hips',
    'upperleg.r': 'rider_hips', 'lowerleg.r': 'rider_hips', 'foot.r': 'rider_hips', 'toes.r': 'rider_hips',
    'spine': 'rider_spine', 'chest': 'rider_chest', 'head': 'rider_head',
    'upperarm.l': 'rider_arm_l', 'lowerarm.l': 'rider_forearm_l',
    'wrist.l': 'rider_hand_l', 'hand.l': 'rider_hand_l', 'handslot.l': 'rider_hand_l',
    'upperarm.r': 'rider_arm_r', 'lowerarm.r': 'rider_forearm_r',
    'wrist.r': 'rider_hand_r', 'hand.r': 'rider_hand_r', 'handslot.r': 'rider_hand_r',
}

for km in knight_meshes:
    bpy.ops.object.select_all(action='DESELECT')
    km.select_set(True)
    bpy.context.view_layer.objects.active = km
    for mod in list(km.modifiers):
        if mod.type == 'ARMATURE':
            bpy.ops.object.modifier_apply(modifier=mod.name)
    mw = km.matrix_world.copy()
    km.parent = None
    km.matrix_world = mw
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    old_weights = {}
    for v in km.data.vertices:
        for g in v.groups:
            gn = km.vertex_groups[g.group].name
            tgt = VG_REMAP.get(gn, 'rider_hips')
            old_weights.setdefault(tgt, {})[v.index] = old_weights.get(tgt, {}).get(v.index, 0.0) + g.weight
    km.vertex_groups.clear()
    for tgt, vmap in old_weights.items():
        vg = km.vertex_groups.new(name=tgt)
        for vi, wt in vmap.items():
            vg.add([vi], min(1.0, wt), 'REPLACE')

bpy.data.objects.remove(knight_arm, do_unlink=True)

# ==============================================================================
# 3. IMPORT REAL KAYKIT ROYAL HEATER SHIELD (checkered red/white face outward-forward!)
# ==============================================================================
pre_objs = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=SHIELD_PATH)
shield_objs = [o for o in bpy.data.objects if o not in pre_objs and o.type == 'MESH']
for so in shield_objs:
    so.parent = None
    # Face checkered red/white front cleanly outward-left-forward (-Y / +X)!
    sh_pos = handslot_l_mat.to_translation() + Vector((0.08, -0.06, -0.02))
    sh_rot = Euler((math.radians(-6), math.radians(-8), math.radians(35)), 'XYZ').to_matrix().to_4x4()
    so.matrix_world = Matrix.Translation(sh_pos) @ sh_rot @ Matrix.Diagonal((0.76, 0.76, 0.76, 1.0))
    bpy.ops.object.select_all(action='DESELECT')
    so.select_set(True)
    bpy.context.view_layer.objects.active = so
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    so.vertex_groups.clear()
    vg = so.vertex_groups.new(name='rider_hand_l')
    vg.add(list(range(len(so.data.vertices))), 1.0, 'REPLACE')
    for m in so.data.materials:
        if m and m.use_nodes:
            bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
            if bsdf:
                bsdf.inputs['Roughness'].default_value = 0.58

# ==============================================================================
# 4. COHESIVE ROYAL CRIMSON, GOLD & SILVER SADDLE, SADDLECLOTH, BRIDLE & LANCE
#    (Matches real KayKit Knight's crimson cape & red/white checkered shield!)
# ==============================================================================
def mk_mat(name, rgba, rough=0.55, met=0.10):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = met
    return m

M_CRIMSON = mk_mat('Cavalry_Crimson',   (0.42, 0.015, 0.015, 1.0), rough=0.64, met=0.02)
M_GOLD    = mk_mat('Cavalry_Gold',      (0.84, 0.56, 0.10, 1.0), rough=0.38, met=0.45)
M_SILVER  = mk_mat('Cavalry_Silver',    (0.74, 0.78, 0.84, 1.0), rough=0.44, met=0.38)
M_LEATHER = mk_mat('Cavalry_Leather',   (0.20, 0.09, 0.045, 1.0), rough=0.68, met=0.04)
M_CREAM   = mk_mat('Cavalry_Cream',     (0.92, 0.88, 0.80, 1.0), rough=0.68, met=0.0)

class SculptPart:
    def __init__(self, name, bone_weights):
        self.name = name; self.dw = bone_weights
        self.v, self.f, self.fm, self.w, self.mats = [], [], [], [], []
    def mat_idx(self, mat):
        if mat not in self.mats: self.mats.append(mat)
        return self.mats.index(mat)
    def vert(self, co, w=None):
        self.v.append(Vector(co)); self.w.append(w if w is not None else self.dw)
        return len(self.v) - 1
    def face(self, ids, mat):
        clean = []
        for i in ids:
            if i not in clean: clean.append(i)
        if len(clean) >= 3:
            self.f.append(tuple(clean)); self.fm.append(self.mat_idx(mat))
    def ring_loft(self, rings, mat, cap_s=False, cap_e=False, closed=True):
        r_ids = [[self.vert(*pt) for pt in r] for r in rings]
        n = len(r_ids[0])
        for i in range(len(r_ids) - 1):
            A, B = r_ids[i], r_ids[i + 1]
            m = mat[i] if isinstance(mat, (list, tuple)) else mat
            for j in range(n if closed else n - 1):
                j2 = (j + 1) % n
                self.face((A[j], B[j], B[j2], A[j2]), m)
        if cap_s:
            m0 = mat[0] if isinstance(mat, (list, tuple)) else mat
            ci = self.vert(sum((self.v[i] for i in r_ids[0]), Vector()) / n, self.w[r_ids[0][0]])
            for j in range(n): self.face((r_ids[0][(j + 1) % n], r_ids[0][j], ci), m0)
        if cap_e:
            m1 = mat[-1] if isinstance(mat, (list, tuple)) else mat
            ci = self.vert(sum((self.v[i] for i in r_ids[-1]), Vector()) / n, self.w[r_ids[-1][0]])
            for j in range(n): self.face((r_ids[-1][j], r_ids[-1][(j + 1) % n], ci), m1)
    def tube(self, pts, sides, mat, up_hint=Vector((0, 0, 1)), cap_s=True, cap_e=True):
        rings = []
        for i, (p, rx, rz, w) in enumerate(pts):
            p = Vector(p)
            T = (Vector(pts[1][0]) - p) if i == 0 else ((p - Vector(pts[-2][0])) if i == len(pts) - 1 else (Vector(pts[i + 1][0]) - Vector(pts[i - 1][0])))
            T.normalize()
            U = up_hint - T * up_hint.dot(T)
            if U.length < 1e-4: U = Vector((1, 0, 0)) - T * T.x
            U.normalize()
            S = T.cross(U).normalized()
            rings.append([(p + U * (rz * math.cos(2 * math.pi * j / sides)) + S * (rx * math.sin(2 * math.pi * j / sides)), w) for j in range(sides)])
        self.ring_loft(rings, mat, cap_s=cap_s, cap_e=cap_e)
    def ellipsoid(self, center, rx, ry, rz, ns, nr, mat, w=None, rot=None):
        C = Vector(center); R = rot if rot is not None else Matrix.Identity(3)
        rows = []
        for i in range(1, nr):
            ph = math.pi * i / nr
            rows.append([self.vert(C + R @ Vector((math.sin(ph)*math.cos(2*math.pi*j/ns)*rx, math.sin(ph)*math.sin(2*math.pi*j/ns)*ry, math.cos(ph)*rz)), w) for j in range(ns)])
        tp = self.vert(C + R @ Vector((0, 0, rz)), w)
        bt = self.vert(C + R @ Vector((0, 0, -rz)), w)
        for j in range(ns):
            j2 = (j + 1) % ns
            self.face((tp, rows[0][j], rows[0][j2]), mat)
            self.face((bt, rows[-1][j2], rows[-1][j]), mat)
            for i in range(nr - 2):
                self.face((rows[i][j], rows[i + 1][j], rows[i + 1][j2], rows[i][j2]), mat)
    def build(self):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        for m in self.mats: me.materials.append(m)
        for p, mi in zip(me.polygons, self.fm):
            p.material_index = mi; p.use_smooth = True
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
        groups = {}
        for i, w in enumerate(self.w):
            for bn, wt in w.items():
                if wt <= 0: continue
                if bn not in groups: groups[bn] = ob.vertex_groups.new(name=bn)
                groups[bn].add([i], wt, 'REPLACE')
        return ob

tack_objs = []
S = HORSE_SCALE / 0.40  # scale factor relative to 0.40 -> 1.35

# 4A. ROYAL CRIMSON & GOLD SADDLECLOTH + CONTOURED LEATHER WAR SADDLE (fitted to scaled Horse Torso2!)
P = SculptPart('Horse_SaddleTack', {'Torso2': 1.0})
sc_out, sc_in = [], []
for iy in range(11):
    ty = iy / 10.0
    y = (-0.34 + 0.78 * ty) * S
    w_y = {'Torso2': 0.85, 'Torso': 0.15} if ty > 0.55 else {'Torso2': 1.0}
    ro, ri = [], []
    for ix in range(25):
        u = -1.0 + 2.0 * ix / 24.0
        ang = math.radians(104.0 * u)
        arch_x = (0.285 * S) * math.sin(ang)
        arch_z = (1.16 * S) + (0.288 * S) * math.cos(ang) - (0.03 * S) * (abs(u) ** 2.2)
        p_o = Vector((arch_x, y, arch_z))
        nrm = Vector((math.sin(ang), 0.0, math.cos(ang))).normalized()
        ro.append((p_o, w_y))
        ri.append((p_o - nrm * (0.020 * S), w_y))
    sc_out.append(ro)
    sc_in.append(ri)

P.ring_loft(sc_out, [M_GOLD] + [M_CRIMSON] * 8 + [M_GOLD], cap_s=False, cap_e=False, closed=False)
P.ring_loft(list(reversed(sc_in)), [M_CREAM] * 10, cap_s=False, cap_e=False, closed=False)
for side_idx in (0, 24):
    P.tube([(r[side_idx][0], 0.020 * S, 0.020 * S, r[side_idx][1]) for r in sc_out], 12, M_GOLD, up_hint=Vector((0, 0, 1)))

# Contoured Leather War Saddle Seat + Curved Silver/Gold Pommel & Low-Profile Cantle (clean under Knight cape!)
P.ellipsoid((0.0, 0.06 * S, 1.40 * S), 0.25 * S, 0.29 * S, 0.072 * S, 24, 10, M_LEATHER, {'Torso2': 1.0})
pom = [(Vector((0.22 * S * math.sin(math.radians(64*u)), (-0.17 + 0.06*(1-math.cos(math.radians(64*u)))) * S, (1.42 + 0.12*math.cos(math.radians(64*u))) * S)), 0.030 * S, 0.040 * S, {'Torso2': 1.0}) for u in (-1 + 2*i/12 for i in range(13))]
P.tube(pom, 14, M_SILVER, up_hint=Vector((0, 0, 1)))
P.tube([(p + Vector((0, -0.008 * S, 0.026 * S)), 0.015 * S, 0.015 * S, w) for p, _, _, w in pom], 10, M_GOLD, up_hint=Vector((0, 0, 1)))
can = [(Vector((0.23 * S * math.sin(math.radians(66*u)), (0.31 - 0.07*(1-math.cos(math.radians(66*u)))) * S, (1.42 + 0.11*math.cos(math.radians(66*u))) * S)), 0.032 * S, 0.042 * S, {'Torso2': 1.0}) for u in (-1 + 2*i/12 for i in range(13))]
P.tube(can, 14, M_SILVER, up_hint=Vector((0, 0, 1)))
P.tube([(p + Vector((0, 0.008 * S, 0.028 * S)), 0.016 * S, 0.016 * S, w) for p, _, _, w in can], 10, M_GOLD, up_hint=Vector((0, 0, 1)))

# Leather Girth Strap + Stirrup Leathers & Gold Stirrups under Knight's boots
girth = [(Vector((0.252 * S * math.sin(2*math.pi*i/28), 0.02 * S, (1.13 + 0.285 * math.cos(2*math.pi*i/28)) * S)), 0.022 * S, 0.014 * S, {'Torso2': 1.0}) for i in range(29)]
P.tube(girth, 10, M_LEATHER, up_hint=Vector((0, 1, 0)), cap_s=False, cap_e=False)
for sx, fpos in ((1, foot_l_pos), (-1, foot_r_pos)):
    st_top = Vector((sx * 0.24 * S, 0.02 * S, 1.38 * S))
    st_bot = Vector((fpos.x, fpos.y, fpos.z - 0.04))
    P.tube([(st_top, 0.014, 0.014, {'Torso2': 1.0}), (st_bot + Vector((0, 0, 0.05)), 0.014, 0.014, {'Torso2': 1.0})], 10, M_LEATHER, up_hint=Vector((0, -1, 0)))
    P.ellipsoid(st_bot, 0.075, 0.030, 0.016, 14, 6, M_GOLD, {'Torso2': 1.0})
tack_objs.append(P.build())

# 4B. SLEEK LEATHER BRIDLE + GOLD BIT RINGS (fitted cleanly to Horse Head bone!)
P = SculptPart('Horse_Bridle', {'Head': 1.0})
nb_c = head_bone_world + Vector((0.0, -0.25 * S, -0.14 * S))
nb_pts = [(nb_c + Vector((0.106 * S * math.sin(2*math.pi*i/24), 0.045 * S * math.cos(2*math.pi*i/24), 0.098 * S * math.cos(2*math.pi*i/24))), 0.014 * S, 0.014 * S, {'Head': 1.0}) for i in range(25)]
P.tube(nb_pts, 10, M_LEATHER, up_hint=Vector((0, 1, 0)), cap_s=False, cap_e=False)
for sx in (-1, 1):
    P.ellipsoid(nb_c + Vector((sx * 0.108 * S, 0.0, -0.02 * S)), 0.018 * S, 0.030 * S, 0.030 * S, 14, 8, M_GOLD, {'Head': 1.0})
    P.tube([
        (nb_c + Vector((sx * 0.102 * S, 0.01 * S, -0.01 * S)), 0.010 * S, 0.010 * S, {'Head': 1.0}),
        (head_bone_world + Vector((sx * 0.106 * S, -0.04 * S, 0.06 * S)), 0.010 * S, 0.010 * S, {'Head': 1.0}),
    ], 10, M_LEATHER, up_hint=Vector((0, 0, 1)))
brow = [(head_bone_world + Vector((0.110 * S * math.sin(math.radians(78*u)), (-0.12 - 0.045*math.cos(math.radians(78*u))) * S, (0.085 + 0.03*math.cos(math.radians(78*u))) * S)), 0.014 * S, 0.014 * S, {'Head': 1.0}) for u in (-1 + 2*i/12 for i in range(13))]
P.tube(brow, 10, M_GOLD, up_hint=Vector((0, 0, 1)))
tack_objs.append(P.build())

# 4C. ROYAL CRIMSON & SILVER JOUSTING LANCE WITH CONICAL VAMPLATE & FLUTTERING PENNANT (on rider_hand_r!)
P = SculptPart('Knight_JoustingLance', {'rider_hand_r': 1.0})
lance_origin = handslot_r_mat.to_translation() + Vector((-0.02, -0.04, 0.02))
# Rest orientation: held proudly forward & slightly elevated (-14 deg X tilts -Y UPWARD!)
LN_M = Matrix.Translation(lance_origin) @ Matrix.Rotation(math.radians(-14), 4, 'X') @ Matrix.Rotation(math.radians(3), 4, 'Z')
def lnp(x, y, z):
    return LN_M @ Vector((x, y, z))

P.tube([(lnp(0, 0.44, 0), 0.030, 0.030, {'rider_hand_r': 1.0}), (lnp(0, 0.34, 0), 0.048, 0.048, {'rider_hand_r': 1.0})], 18, M_GOLD)
P.tube([(lnp(0, 0.34, 0), 0.044, 0.044, {'rider_hand_r': 1.0}), (lnp(0, -0.08, 0), 0.036, 0.036, {'rider_hand_r': 1.0})], 18, M_LEATHER)

v_specs = [(-0.08, 0.155, M_GOLD), (-0.11, 0.162, M_GOLD), (-0.14, 0.150, M_SILVER), (-0.28, 0.105, M_SILVER), (-0.40, 0.072, M_GOLD), (-0.44, 0.068, M_GOLD)]
v_rings = [[(lnp(r * math.sin(2*math.pi*j/28), ly, r * math.cos(2*math.pi*j/28)), {'rider_hand_r': 1.0}) for j in range(28)] for ly, r, _ in v_specs]
P.ring_loft(v_rings, [s[2] for s in v_specs[:-1]], cap_s=True, cap_e=False)

N_SH = 14
sh_rings = []
for i in range(N_SH):
    t = i / (N_SH - 1)
    ly = -0.44 - 1.68 * t
    rad = 0.064 * (1.0 - 0.65 * t)
    sh_rings.append([(lnp(rad * math.sin(2*math.pi*j/24), ly, rad * math.cos(2*math.pi*j/24)), {'rider_hand_r': 1.0}) for j in range(24)])
P.ring_loft(sh_rings, [M_CRIMSON if i % 3 == 1 else M_SILVER for i in range(N_SH - 1)], cap_s=False, cap_e=True)
P.tube([(lnp(0, -2.10, 0), 0.030, 0.030, {'rider_hand_r': 1.0}), (lnp(0, -2.18, 0), 0.040, 0.040, {'rider_hand_r': 1.0})], 16, M_GOLD)
P.tube([(lnp(0, -2.18, 0), 0.036, 0.036, {'rider_hand_r': 1.0}), (lnp(0, -2.48, 0), 0.004, 0.004, {'rider_hand_r': 1.0})], 14, M_SILVER)

# Fluttering Royal Crimson & Gold Pennant Banner
pen_rings = []
for i in range(12):
    t = i / 11.0
    ly = -2.06 + 0.09 * t
    lz = -0.04 - 0.46 * t
    lx = 0.042 * math.sin(2.4 * math.pi * t) * (0.2 + 0.8 * t)
    hw = 0.090 * (1.0 - 0.50 * t)
    pen_rings.append([
        (lnp(lx - 0.008, ly - hw, lz), {'rider_hand_r': 1.0}),
        (lnp(lx + 0.008, ly - hw, lz), {'rider_hand_r': 1.0}),
        (lnp(lx + 0.008, ly + hw, lz), {'rider_hand_r': 1.0}),
        (lnp(lx - 0.008, ly + hw, lz), {'rider_hand_r': 1.0}),
    ])
P.ring_loft(pen_rings, [M_GOLD] + [M_CRIMSON] * 8 + [M_GOLD, M_GOLD], cap_s=True, cap_e=True)
tack_objs.append(P.build())

# ==============================================================================
# 5. ADD RIDER BONES INTO HORSE ARMATURE (PARENTED TO Torso2) & BIND ALL MESHES!
# ==============================================================================
arm_inv = horse_arm.matrix_world.inverted()
bpy.ops.object.select_all(action='DESELECT')
horse_arm.select_set(True)
bpy.context.view_layer.objects.active = horse_arm
bpy.ops.object.mode_set(mode='EDIT')

for new_n, par_n, _ in RIDER_BONE_MAP:
    h_w, t_w = knight_posed_bones[new_n]
    eb = horse_arm.data.edit_bones.new(new_n)
    eb.head = arm_inv @ h_w
    eb.tail = arm_inv @ t_w
    if (eb.tail - eb.head).length < 0.05:
        eb.tail = eb.head + Vector((0, 0, 0.25))
    eb.parent = horse_arm.data.edit_bones[par_n]

bpy.ops.object.mode_set(mode='OBJECT')

for ob in knight_meshes + shield_objs + tack_objs:
    mw = ob.matrix_world.copy()
    ob.parent = horse_arm
    ob.matrix_world = mw
    mod = ob.modifiers.new('Armature', 'ARMATURE')
    mod.object = horse_arm

knight_body = next((o for o in knight_meshes if o.name == 'Knight_Body'), knight_meshes[0])
knight_body.name = 'Cavalry_Body'

# ==============================================================================
# 6. BUILD 6 POLISHED CAVALRY ANIMATIONS FROM REAL QUATERNIUS HORSE ACTIONS!
# ==============================================================================
# CRITICAL: Keep all 50 original Quaternius horse bones in QUATERNION mode so real horse animations play 100% intact!
# Only set XYZ mode on our 10 added rider_* bones.
rider_names = {n for n, _, _ in RIDER_BONE_MAP}
for pb in horse_arm.pose.bones:
    if pb.name in rider_names:
        pb.rotation_mode = 'XYZ'

def layer_rider_anim(act, n_frames, rider_fn):
    old_act = horse_arm.animation_data.action
    horse_arm.animation_data.action = act
    for f in range(1, n_frames + 1):
        t = (f - 1) / max(1, n_frames - 1)
        ph = 2.0 * math.pi * t
        for new_n, _, _ in RIDER_BONE_MAP:
            horse_arm.pose.bones[new_n].rotation_euler = Euler((0, 0, 0), 'XYZ')
        rider_fn(t, ph)
        for new_n, _, _ in RIDER_BONE_MAP:
            horse_arm.pose.bones[new_n].keyframe_insert(data_path='rotation_euler', frame=f)
    horse_arm.animation_data.action = old_act

def r_rot(name, rx=0, ry=0, rz=0):
    horse_arm.pose.bones[name].rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ')

def clone_action(src_name, dst_name):
    src = bpy.data.actions[src_name]
    dst = src.copy()
    dst.name = dst_name
    fr0, fr1 = int(round(dst.frame_range[0])), int(round(dst.frame_range[1]))
    return dst, max(2, fr1 - fr0 + 1)

# Subtle natural rider motion layered on Quaternius's real horse animations (keeping lance proudly level/up!)
act_idle, n_idle = clone_action('Idle', 'Cavalry_Idle')
layer_rider_anim(act_idle, n_idle, lambda t, ph: (
    r_rot('rider_spine', rx=2.0 * math.sin(ph)),
    r_rot('rider_head',  rx=-1.5 * math.sin(ph), rz=4.0 * math.sin(ph * 0.5)),
    r_rot('rider_arm_r', rx=2.5 * math.sin(ph)),
    r_rot('rider_arm_l', rx=-2.0 * math.sin(ph)),
))

act_gallop, n_gal = clone_action('Gallop', 'Cavalry_Gallop')
layer_rider_anim(act_gallop, n_gal, lambda t, ph: (
    r_rot('rider_spine', rx=6.0 + 3.5 * math.sin(ph)),
    r_rot('rider_chest', rx=3.0 + 2.5 * math.cos(ph)),
    r_rot('rider_head',  rx=-7.0 - 2.5 * math.sin(ph)),
    r_rot('rider_arm_r', rx=4.0 * math.sin(ph)),
    r_rot('rider_arm_l', rx=-4.0 * math.sin(ph)),
))

act_charge, n_chg = clone_action('Gallop', 'Cavalry_Charge')
layer_rider_anim(act_charge, n_chg, lambda t, ph: (
    r_rot('rider_spine', rx=10.0 + 3.0 * math.sin(ph)),
    r_rot('rider_chest', rx=5.0, rz=-6.0),
    r_rot('rider_head',  rx=-12.0, rz=6.0),
    r_rot('rider_arm_r', rx=4.0 * math.sin(ph)),  # couched cleanly horizontal forward!
    r_rot('rider_arm_l', rx=8.0, rz=10.0),
))

act_atk, n_atk = clone_action('Attack_Headbutt', 'Cavalry_Attack')
def rider_attack(t, ph):
    if t < 0.35:
        u = math.sin(0.5 * math.pi * (t / 0.35))
        r_rot('rider_spine', rx=-6 * u, rz=-12 * u)
        r_rot('rider_arm_r', rz=-14 * u)
        r_rot('rider_arm_l', rx=10 * u)
    elif t < 0.65:
        u = math.sin(0.5 * math.pi * ((t - 0.35) / 0.30))
        r_rot('rider_spine', rx=-6 + 18 * u, rz=-12 + 24 * u)
        r_rot('rider_head',  rx=-10 * u)
        r_rot('rider_arm_r', rz=-14 + 20 * u)
        r_rot('rider_arm_l', rx=10 + 10 * u)
    else:
        u = 1.0 - (t - 0.65) / 0.35
        r_rot('rider_spine', rx=12 * u, rz=12 * u)
        r_rot('rider_head',  rx=-10 * u)
        r_rot('rider_arm_r', rz=6 * u)
        r_rot('rider_arm_l', rx=20 * u)
layer_rider_anim(act_atk, n_atk, rider_attack)

act_hit, n_hit = clone_action('Idle_HitReact1', 'Cavalry_Hit')
layer_rider_anim(act_hit, n_hit, lambda t, ph: (
    r_rot('rider_spine', rx=-15.0 * math.sin(math.pi * t)),
    r_rot('rider_head',  rx=-12.0 * math.sin(math.pi * t)),
    r_rot('rider_arm_l', rx=18.0 * math.sin(math.pi * t)),
    r_rot('rider_arm_r', rx=12.0 * math.sin(math.pi * t)),
))

act_death, n_dth = clone_action('Death', 'Cavalry_Death')
layer_rider_anim(act_death, n_dth, lambda t, ph: (
    r_rot('rider_spine', rx=22.0 * min(1.0, t * 1.4), ry=16.0 * min(1.0, t * 1.4)),
    r_rot('rider_head',  rx=18.0 * min(1.0, t * 1.4)),
    r_rot('rider_arm_r', rx=24.0 * min(1.0, t * 1.4)),
    r_rot('rider_arm_l', rx=20.0 * min(1.0, t * 1.4)),
))

KEEP_MAP = [
    (act_idle,   'Idle'),
    (act_gallop, 'Gallop'),
    (act_charge, 'Charge'),
    (act_atk,    'Attack'),
    (act_hit,    'Hit'),
    (act_death,  'Death'),
]
keep_set = {a for a, _ in KEEP_MAP}
for a in list(bpy.data.actions):
    if a not in keep_set:
        bpy.data.actions.remove(a)
for a, clean_name in KEEP_MAP:
    a.name = clean_name

if horse_arm.animation_data:
    horse_arm.animation_data.action = None
    for tr in list(horse_arm.animation_data.nla_tracks):
        horse_arm.animation_data.nla_tracks.remove(tr)
else:
    horse_arm.animation_data_create()

for a, clean_name in KEEP_MAP:
    tr = horse_arm.animation_data.nla_tracks.new()
    tr.name = clean_name
    st = tr.strips.new(clean_name, int(round(a.frame_range[0])), a)
    st.name = clean_name

for pb in horse_arm.pose.bones:
    pb.location = (0, 0, 0)
    pb.rotation_euler = Euler((0, 0, 0), 'XYZ')
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.scale = (1, 1, 1)

os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    export_apply=False,
    export_yup=True,
    export_skins=True,
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_nla_strips=True,
    export_bake_animation=True,
    export_materials='EXPORT',
)
total_tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
print(f'saved {OUT} tris {total_tris} bones {len(horse_arm.data.bones)} anims {len(KEEP_MAP)}')
