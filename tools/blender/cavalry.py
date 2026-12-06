# ROYAL CAVALRY KNIGHT: Real KayKit Knight 2.0 + Real Armored Quaternius Warhorse (100% Free CC0 Kitbash)
# Combines:
#   - art/tribe3d/animals/Horse.glb (real Quaternius rigged & animated warhorse, welded & smooth-subdivided)
#   - art/tribe3d/people/Knight.glb (real KayKit Knight 2.0 armor, helmet, visor, crimson cape, official texture)
#   - art/incoming/kaykit/adventurers_2.0/assets/shield_badge_color.gltf (real KayKit Royal Heater Shield)
#   - Tailor-fitted warhorse armor (Shrinkwrapped Chanfron faceplate, Chest Peytral barding with gold crest,
#     Crimson/Gold Saddlecloth, Contoured Leather Saddle, Leather Bridle + Reins)
#   - Royal Crimson Helmet Plume + Crimson/Silver Jousting Lance with Gold Vamplate & Pennant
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

HORSE_SCALE  = 0.54
KNIGHT_SCALE = 0.80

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

# Noble Snow-White Royal Paladin Warhorse coat so Crimson & Gold Barding + Silver Armor POP!
HORSE_MAT_COLORS = {
    'Main':       ((0.86, 0.84, 0.81, 1.0),   0.52, 0.04), # pearl-ivory snow-white charger
    'Main_Dark':  ((0.62, 0.61, 0.62, 1.0),   0.56, 0.04), # soft silver-grey muscular shading
    'Main_Light': ((0.96, 0.95, 0.93, 1.0),   0.48, 0.04), # bright pearl highlights
    'Hair':       ((0.92, 0.89, 0.82, 1.0),   0.58, 0.02), # silky silver-cream mane & tail
    'Hooves':     ((0.14, 0.14, 0.16, 1.0),   0.38, 0.18), # polished dark steel-grey hooves
    'Muzzle':     ((0.46, 0.42, 0.42, 1.0),   0.58, 0.02), # soft velvet grey-pink muzzle
    'Eye_White':  ((0.95, 0.94, 0.92, 1.0),   0.22, 0.0),
    'Eye_Black':  ((0.015, 0.015, 0.02, 1.0), 0.08, 0.08),
}
for m in horse_mesh.data.materials:
    if m and m.name in HORSE_MAT_COLORS and m.use_nodes:
        col, rough, met = HORSE_MAT_COLORS[m.name]
        bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            bsdf.inputs['Base Color'].default_value = col
            bsdf.inputs['Roughness'].default_value = rough
            bsdf.inputs['Metallic'].default_value = met

# Weld Quaternius split faces BEFORE smooth shading + Catmull-Clark Subsurf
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

# Limit weights to 4 per vertex cleanly
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')

# ==============================================================================
# 1B. KAYKIT PROPORTION SCULPT ON REAL HORSE MESH!
#     Transforms skinny realistic Quaternius horse into a CHUNKY, STOUT, CUTE
#     KayKit-proportioned warhorse (thick sturdy legs & hooves, broad muscular
#     barrel & chest, bigger expressive head, lush thick mane/tail) while
#     keeping 100% of Quaternius's real anatomy and 100% bone alignment!
# ==============================================================================
def closest_pt_on_seg(p, a, b):
    ab = b - a
    L2 = ab.length_squared
    if L2 < 1e-8:
        return a
    t = max(0.0, min(1.0, (p - a).dot(ab) / L2))
    return a + ab * t

# Build bone segment map in horse mesh local space (unscaled)
bone_segs = {}
for b in horse_arm.data.bones:
    bone_segs[b.name] = (b.head_local.copy(), b.tail_local.copy())

vg_names = [vg.name for vg in horse_mesh.vertex_groups]
head_pivot = horse_arm.data.bones['Head'].head_local.copy()
neck_pivot = horse_arm.data.bones['Neck1'].head_local.copy()
mat_hair_idx = next((i for i, m in enumerate(horse_mesh.data.materials) if m and m.name == 'Hair'), -1)

hair_verts = set()
if mat_hair_idx >= 0:
    for p in horse_mesh.data.polygons:
        if p.material_index == mat_hair_idx:
            hair_verts.update(p.vertices)

for v in horse_mesh.data.vertices:
    # Find dominant bone for this vertex
    best_bn, best_w = None, 0.0
    for g in v.groups:
        if g.weight > best_w:
            best_w = g.weight
            best_bn = vg_names[g.group]
    co = v.co.copy()

    # 1. Thicken all 4 skinny legs & hooves radially around their exact bone centerlines!
    if best_bn and any(k in best_bn for k in ('FrontUpperLeg', 'FrontLowerLeg', 'BackLeg', 'BackUpperLeg', 'BackLowerLeg', 'FF', 'IK')):
        if best_bn in bone_segs:
            a, b = bone_segs[best_bn]
            cp = closest_pt_on_seg(co, a, b)
            rad = co - cp
            # Extra chunky at hooves (z < 0.65) and lower legs so zero toothpick look!
            z_fac = 1.95 if co.z < 0.65 else (1.78 if co.z < 1.65 else 1.48)
            rad.z *= 1.0  # preserve exact hoof ground contact at z = 0!
            co.x = cp.x + rad.x * z_fac
            co.y = cp.y + rad.y * z_fac
            # Slightly widen leg stance outward in X so legs sit under broader barrel
            co.x += (0.09 if co.x > 0 else -0.09) * min(1.0, max(0.0, (2.4 - co.z) / 2.4))

    # 2. Broaden muscular warhorse chest, barrel, shoulders & hindquarters!
    elif best_bn in ('Body', 'Back', 'Torso', 'Torso2', 'Torso3', 'FrontShoulder.L', 'FrontShoulder.R', 'BackShoulder.L', 'BackShoulder.R'):
        co.x *= 1.24
        # Slightly fuller belly & chest depth
        if co.z < 2.85:
            co.z = 2.85 - (2.85 - co.z) * 1.12

    # 3. Thicken arched neck smoothly
    elif best_bn in ('Neck1', 'Neck2', 'Neck3'):
        a, b = bone_segs[best_bn]
        cp = closest_pt_on_seg(co, a, b)
        rad = co - cp
        co = cp + Vector((rad.x * 1.32, rad.y * 1.22, rad.z * 1.18))

    # 4. Enlarge & plump up Horse Head & Ears (+32%) so it matches KayKit chibi proportions!
    elif best_bn == 'Head' or (best_bn and best_bn.startswith('Ear')):
        d = co - head_pivot
        co = head_pivot + Vector((d.x * 1.36, d.y * 1.26, d.z * 1.32))

    # 5. Plump up mane & tail into lush stylized KayKit hair!
    elif best_bn and best_bn.startswith('Tail'):
        a, b = bone_segs[best_bn]
        cp = closest_pt_on_seg(co, a, b)
        co = cp + (co - cp) * 1.45

    if v.index in hair_verts and best_bn in ('Neck1', 'Neck2', 'Neck3', 'Head'):
        co.x *= 1.18
        co.z += 0.05

    v.co = co

horse_mesh.data.update()

# Smooth normals cleanly after proportion sculpt
bpy.ops.object.select_all(action='DESELECT')
horse_mesh.select_set(True)
bpy.context.view_layer.objects.active = horse_mesh
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')

horse_arm.scale = (HORSE_SCALE, HORSE_SCALE, HORSE_SCALE)
bpy.context.view_layer.update()

torso2_world = horse_arm.matrix_world @ horse_arm.data.bones['Torso2'].head_local
head_bone_world = horse_arm.matrix_world @ horse_arm.data.bones['Head'].head_local

# ==============================================================================
# 2. IMPORT REAL KAYKIT KNIGHT 2.0 (seated snugly in saddle, cape draped cleanly!)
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
                bsdf.inputs['Roughness'].default_value = 0.58

# Seat Knight deeply & naturally into the war saddle!
knight_arm.scale = (KNIGHT_SCALE, KNIGHT_SCALE, KNIGHT_SCALE)
knight_arm.location = (0.0, 0.08, 1.49)
bpy.context.view_layer.update()

bpy.context.view_layer.objects.active = knight_arm
bpy.ops.object.mode_set(mode='POSE')
for pb in knight_arm.pose.bones:
    pb.rotation_mode = 'XYZ'

def set_pose(bname, rx=0, ry=0, rz=0):
    if bname in knight_arm.pose.bones:
        knight_arm.pose.bones[bname].rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ')

# Relaxed natural mounted legs hugging broader chunky warhorse sides into gold stirrups!
set_pose('upperleg.l', rx=-20, ry=8,  rz=-50)
set_pose('lowerleg.l', rx=32,  ry=0,  rz=16)
set_pose('foot.l',     rx=-8,  ry=0,  rz=0)
set_pose('upperleg.r', rx=-20, ry=-8, rz=50)
set_pose('lowerleg.r', rx=32,  ry=0,  rz=-16)
set_pose('foot.r',     rx=-8,  ry=0,  rz=0)

set_pose('spine',      rx=4,   ry=0,  rz=0)
set_pose('chest',      rx=3,   ry=0,  rz=0)
set_pose('head',       rx=-5,  ry=0,  rz=0)

# Left arm held outward-forward so the Royal Heater Shield frames the silhouette cleanly!
set_pose('upperarm.l', rx=14,  ry=26, rz=-24)
set_pose('lowerarm.l', rx=0,   ry=0,  rz=-30)
set_pose('hand.l',     rx=0,   ry=0,  rz=0)

# Right arm couching the Jousting Lance!
set_pose('upperarm.r', rx=16,  ry=-24, rz=36)
set_pose('lowerarm.r', rx=0,   ry=0,   rz=26)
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
    knight_posed_bones[new_n] = ((knight_arm.matrix_world @ pb.head).copy(), (knight_arm.matrix_world @ pb.tail).copy())

handslot_l_mat = (knight_arm.matrix_world @ knight_arm.pose.bones['handslot.l'].matrix).copy()
handslot_r_mat = (knight_arm.matrix_world @ knight_arm.pose.bones['handslot.r'].matrix).copy()
head_top_pos   = (knight_arm.matrix_world @ knight_arm.pose.bones['head'].tail).copy()
foot_l_pos     = (knight_arm.matrix_world @ knight_arm.pose.bones['foot.l'].head).copy()
foot_r_pos     = (knight_arm.matrix_world @ knight_arm.pose.bones['foot.r'].head).copy()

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
    # Gently sweep the bottom of Knight_Cape backward (+Y) so it drapes cleanly OVER the saddle with ZERO clipping!
    if km.name == 'Knight_Cape':
        zs = [v.co.z for v in km.data.vertices]
        z_hi, z_lo = max(zs), min(zs)
        for v in km.data.vertices:
            t = max(0.0, (z_hi - v.co.z) / max(0.01, z_hi - z_lo))
            v.co.y += 0.14 * (t ** 1.4)
            v.co.z += 0.04 * (t ** 1.4)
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
# 3. IMPORT REAL KAYKIT ROYAL HEATER SHIELD (framed cleanly beside left arm!)
# ==============================================================================
pre_objs = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=SHIELD_PATH)
shield_objs = [o for o in bpy.data.objects if o not in pre_objs and o.type == 'MESH']
for so in shield_objs:
    so.parent = None
    sh_pos = handslot_l_mat.to_translation() + Vector((0.12, -0.02, -0.04))
    sh_rot = Euler((math.radians(-6), math.radians(-10), math.radians(42)), 'XYZ').to_matrix().to_4x4()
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
                bsdf.inputs['Roughness'].default_value = 0.56

# ==============================================================================
# 4. COHESIVE ROYAL CRIMSON, GOLD & SILVER WARHORSE ARMOR, TACK, PLUME & LANCE
# ==============================================================================
def mk_mat(name, rgba, rough=0.55, met=0.10):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = met
    return m

M_CRIMSON = mk_mat('Cavalry_Crimson',   (0.42, 0.015, 0.015, 1.0), rough=0.62, met=0.02)
M_GOLD    = mk_mat('Cavalry_Gold',      (0.84, 0.55, 0.09, 1.0),   rough=0.36, met=0.48)
M_SILVER  = mk_mat('Cavalry_Silver',    (0.76, 0.80, 0.86, 1.0),   rough=0.34, met=0.52)
M_DARKSTL = mk_mat('Cavalry_DarkSteel', (0.28, 0.31, 0.36, 1.0),   rough=0.40, met=0.50)
M_LEATHER = mk_mat('Cavalry_Leather',   (0.18, 0.08, 0.04, 1.0),   rough=0.66, met=0.04)
M_CREAM   = mk_mat('Cavalry_Cream',     (0.95, 0.91, 0.82, 1.0),   rough=0.58, met=0.02)
M_EYE     = mk_mat('Cavalry_HorseEye',  (0.015, 0.015, 0.02, 1.0), rough=0.10, met=0.08)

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

# Helper: Shrinkwrap + Solidify + Weight-Transfer an armor sheet directly onto the real Horse mesh!
def fit_to_horse(ob, offset=0.022, thickness=0.020, transfer_weights=True):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    sw = ob.modifiers.new('FitHorse', 'SHRINKWRAP')
    sw.target = horse_mesh
    sw.wrap_method = 'NEAREST_SURFACEPOINT'
    sw.wrap_mode = 'OUTSIDE_SURFACE'
    sw.offset = offset
    bpy.ops.object.modifier_apply(modifier='FitHorse')
    if thickness > 0:
        sol = ob.modifiers.new('Thick', 'SOLIDIFY')
        sol.thickness = thickness
        sol.offset = 1.0
        sol.use_rim = True
        bpy.ops.object.modifier_apply(modifier='Thick')
    if transfer_weights:
        ob.vertex_groups.clear()
        dt = ob.modifiers.new('CopyW', 'DATA_TRANSFER')
        dt.object = horse_mesh
        dt.use_vert_data = True
        dt.data_types_verts = {'VGROUP_WEIGHTS'}
        dt.vert_mapping = 'POLYINTERP_NEAREST'
        bpy.ops.object.datalayout_transfer(modifier='CopyW')
        bpy.ops.object.modifier_apply(modifier='CopyW')
        bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
        bpy.ops.object.mode_set(mode='OBJECT')

tack_objs = []
S = HORSE_SCALE / 0.40  # 1.35

# 4A. FULL-LENGTH ROYAL CRIMSON & GOLD CAPARISON + STEEL CRUPPER RUMP ARMOR!
P = SculptPart('Horse_Caparison', {'Torso2': 1.0})
sc_grid = []
for iy in range(19):
    ty = iy / 18.0
    y = (-0.42 + 1.28 * ty) * S
    row = []
    for ix in range(29):
        u = -1.0 + 2.0 * ix / 28.0
        ang = math.radians(112.0 * u)
        px = (0.38 * S) * math.sin(ang)
        pz = (1.14 * S) + (0.38 * S) * math.cos(ang)
        row.append((Vector((px, y, pz)), {'Torso2': 1.0}))
    sc_grid.append(row)
vgrid = [[P.vert(*pt) for pt in row] for row in sc_grid]
for iy in range(18):
    for ix in range(28):
        is_border = (iy == 0 or iy == 17 or ix <= 1 or ix >= 26)
        P.face((vgrid[iy][ix], vgrid[iy + 1][ix], vgrid[iy + 1][ix + 1], vgrid[iy][ix + 1]), M_GOLD if is_border else M_CRIMSON)
cap_ob = P.build()
fit_to_horse(cap_ob, offset=0.018, thickness=0.024, transfer_weights=True)
tack_objs.append(cap_ob)

# Gleaming Steel & Gold Crupper Plate Armor layered cleanly OVER the rear hindquarters of the caparison!
P = SculptPart('Horse_CrupperArmor', {'Back': 1.0})
cr_grid = []
for iy in range(11):
    ty = iy / 10.0
    y = (0.28 + 0.56 * ty) * S
    row = []
    for ix in range(21):
        u = -1.0 + 2.0 * ix / 20.0
        ang = math.radians(82.0 * u)
        px = (0.40 * S) * math.sin(ang)
        pz = (1.16 * S) + (0.40 * S) * math.cos(ang)
        row.append((Vector((px, y, pz)), {'Back': 1.0}))
    cr_grid.append(row)
crv = [[P.vert(*pt) for pt in row] for row in cr_grid]
for iy in range(10):
    for ix in range(20):
        is_trim = (iy == 0 or iy == 9 or ix == 0 or ix == 19 or iy == 5)
        P.face((crv[iy][ix], crv[iy + 1][ix], crv[iy + 1][ix + 1], crv[iy][ix + 1]), M_GOLD if is_trim else M_SILVER)
cr_ob = P.build()
fit_to_horse(cr_ob, offset=0.044, thickness=0.022, transfer_weights=True)
tack_objs.append(cr_ob)

# 4B. HEAVY STEEL & GOLD CHEST PEYTRAL ARMOR + ROYAL CRIMSON APRON + GOLD CREST MEDALLION!
P = SculptPart('Horse_Peytral', {'Torso2': 1.0})
pey_grid = []
for iz in range(13):
    tz = iz / 12.0
    pz = (1.26 - 0.42 * tz) * S
    row = []
    for ix in range(21):
        u = -1.0 + 2.0 * ix / 20.0
        ang = math.radians(88.0 * u)
        px = (0.42 * S) * math.sin(ang)
        py = (-0.60 - 0.42 * math.cos(ang)) * S
        row.append((Vector((px, py, pz)), {'Torso2': 1.0}))
    pey_grid.append(row)
pvgrid = [[P.vert(*pt) for pt in row] for row in pey_grid]
for iz in range(12):
    for ix in range(20):
        if iz in (0, 6, 11) or ix in (0, 19):
            mat_p = M_GOLD
        elif iz < 6:
            mat_p = M_SILVER
        else:
            mat_p = M_CRIMSON
        P.face((pvgrid[iz][ix], pvgrid[iz + 1][ix], pvgrid[iz + 1][ix + 1], pvgrid[iz][ix + 1]), mat_p)
pey_ob = P.build()
fit_to_horse(pey_ob, offset=0.022, thickness=0.026, transfer_weights=False)
tack_objs.append(pey_ob)

# Gleaming Gold & Silver Medallion Crest glued flush onto the exact center of the steel breastplate (Torso2)!
chest_pts = [v.co for v in pey_ob.data.vertices if abs(v.co.x) < 0.05]
mid_z = sum(p.z for p in chest_pts) / len(chest_pts)
mid_pts = [p for p in chest_pts if abs(p.z - mid_z) < 0.08] or chest_pts
chest_c = Vector((0.0, sum(p.y for p in mid_pts) / len(mid_pts) - 0.015, mid_z))
P = SculptPart('Horse_ChestCrest', {'Torso2': 1.0})
P.ellipsoid(chest_c, 0.13, 0.048, 0.13, 24, 10, M_GOLD, {'Torso2': 1.0})
P.ellipsoid(chest_c + Vector((0, -0.028, 0)), 0.084, 0.036, 0.084, 22, 8, M_SILVER, {'Torso2': 1.0})
P.ellipsoid(chest_c + Vector((0, -0.048, 0)), 0.044, 0.024, 0.044, 18, 6, M_CRIMSON, {'Torso2': 1.0})
tack_objs.append(P.build())

# 4B2. FULL ARMORED STEEL & GOLD NECK CRINET (5 overlapping armor plates along the horse's arched neck!)
P = SculptPart('Horse_NeckCrinet', {'Neck2': 1.0})
n1_w = horse_arm.matrix_world @ horse_arm.data.bones['Neck1'].head_local
n3_w = horse_arm.matrix_world @ horse_arm.data.bones['Neck3'].tail_local
crn_grid = []
for it in range(11):
    t = it / 10.0
    c_n = n1_w.lerp(n3_w, 0.12 + 0.78 * t)
    rad_n = (0.34 - 0.09 * t) * S
    row = []
    for ix in range(17):
        u = -1.0 + 2.0 * ix / 16.0
        ang = math.radians(105.0 * u)
        px = rad_n * math.sin(ang)
        py = c_n.y + rad_n * 0.45 * math.cos(ang)
        pz = c_n.z + rad_n * 0.85 * math.cos(ang)
        row.append((Vector((px, py, pz)), {'Neck2': 1.0}))
    crn_grid.append(row)
cnv = [[P.vert(*pt) for pt in row] for row in crn_grid]
for it in range(10):
    for ix in range(16):
        is_gold = (it % 2 == 0 or ix == 0 or ix == 15)
        P.face((cnv[it][ix], cnv[it + 1][ix], cnv[it + 1][ix + 1], cnv[it][ix + 1]), M_GOLD if is_gold else M_SILVER)
crn_ob = P.build()
fit_to_horse(crn_ob, offset=0.018, thickness=0.022, transfer_weights=True)
tack_objs.append(crn_ob)

# 4B3. ARMORED STEEL & GOLD LEG GREAVES on all 4 chunky horse legs!
P = SculptPart('Horse_LegGreaves', {'FrontLowerLeg.L': 1.0})
for lbn in ('FrontLowerLeg.L', 'FrontLowerLeg.R', 'BackLowerLeg.L', 'BackLowerLeg.R'):
    if lbn not in horse_arm.data.bones:
        continue
    b = horse_arm.data.bones[lbn]
    h_w = horse_arm.matrix_world @ b.head_local
    t_w = horse_arm.matrix_world @ b.tail_local
    # Place sleek armored steel shin guard + gold top/bottom cuffs cleanly around lower leg!
    p_top = h_w.lerp(t_w, 0.15)
    p_mid = h_w.lerp(t_w, 0.50)
    p_bot = h_w.lerp(t_w, 0.80)
    # Offset slightly outward in X to match our KayKit leg widening (+0.09*HORSE_SCALE)
    sx = 1.0 if h_w.x > 0 else -1.0
    dx = Vector((sx * 0.045, 0.0, 0.0))
    p_top += dx; p_mid += dx; p_bot += dx
    P.tube([(p_top, 0.118, 0.122, {lbn: 1.0}), (p_mid, 0.105, 0.110, {lbn: 1.0}), (p_bot, 0.114, 0.118, {lbn: 1.0})], 18, M_SILVER, up_hint=Vector((0, -1, 0)))
    P.ellipsoid(p_top, 0.126, 0.130, 0.032, 18, 6, M_GOLD, {lbn: 1.0})
    P.ellipsoid(p_bot, 0.122, 0.126, 0.030, 18, 6, M_GOLD, {lbn: 1.0})
tack_objs.append(P.build())

# 4C. TAILOR-FITTED STEEL & GOLD CHANFRON + PROUD CURVED GOLD PALADIN HORN CREST!
P = SculptPart('Horse_Chanfron', {'Head': 1.0})
ch_grid = []
for it in range(11):
    t = it / 10.0
    py = head_bone_world.y - (0.04 + 0.36 * t) * S
    pz = head_bone_world.z + (0.18 - 0.30 * t) * S
    hw = (0.17 * (1.0 - 0.38 * t)) * S
    row = []
    for ix in range(13):
        u = -1.0 + 2.0 * ix / 12.0
        px = hw * u
        row.append((Vector((px, py - 0.08 * S, pz + 0.10 * S)), {'Head': 1.0}))
    ch_grid.append(row)
cvgrid = [[P.vert(*pt) for pt in row] for row in ch_grid]
for it in range(10):
    for ix in range(12):
        is_trim = (it == 0 or it == 9 or ix == 0 or ix == 11 or ix == 5 or ix == 6)
        P.face((cvgrid[it][ix], cvgrid[it + 1][ix], cvgrid[it + 1][ix + 1], cvgrid[it][ix + 1]), M_GOLD if is_trim else M_SILVER)
ch_ob = P.build()
fit_to_horse(ch_ob, offset=0.016, thickness=0.020, transfer_weights=False)
tack_objs.append(ch_ob)
# Sleek curved gold forehead horn crest + cute glossy KayKit dark button eyes!
ch_top = max((v.co for v in ch_ob.data.vertices if abs(v.co.x) < 0.03), key=lambda p: p.z)
P = SculptPart('Horse_ChanfronCrest', {'Head': 1.0})
P.tube([
    (ch_top + Vector((0, -0.02, -0.01)), 0.032, 0.032, {'Head': 1.0}),
    (ch_top + Vector((0, -0.07,  0.07)), 0.022, 0.022, {'Head': 1.0}),
    (ch_top + Vector((0, -0.13,  0.14)), 0.006, 0.006, {'Head': 1.0}),
], 16, M_GOLD, up_hint=Vector((0, -1, 0)))
tack_objs.append(P.build())

# 4D. CONTOURED LEATHER WAR SADDLE + GIRTH + STIRRUPS + BRIDLE & LEATHER REINS!
P = SculptPart('Horse_SaddleTack', {'Torso2': 1.0})
P.ellipsoid((0.0, 0.06 * S, 1.40 * S), 0.30 * S, 0.29 * S, 0.068 * S, 24, 10, M_LEATHER, {'Torso2': 1.0})
pom = [(Vector((0.26 * S * math.sin(math.radians(64*u)), (-0.17 + 0.06*(1-math.cos(math.radians(64*u)))) * S, (1.42 + 0.11*math.cos(math.radians(64*u))) * S)), 0.028 * S, 0.036 * S, {'Torso2': 1.0}) for u in (-1 + 2*i/12 for i in range(13))]
P.tube(pom, 14, M_SILVER, up_hint=Vector((0, 0, 1)))
P.tube([(p + Vector((0, -0.008 * S, 0.024 * S)), 0.014 * S, 0.014 * S, w) for p, _, _, w in pom], 10, M_GOLD, up_hint=Vector((0, 0, 1)))
can = [(Vector((0.26 * S * math.sin(math.radians(64*u)), (0.29 - 0.06*(1-math.cos(math.radians(64*u)))) * S, (1.41 + 0.09*math.cos(math.radians(64*u))) * S)), 0.028 * S, 0.036 * S, {'Torso2': 1.0}) for u in (-1 + 2*i/12 for i in range(13))]
P.tube(can, 14, M_SILVER, up_hint=Vector((0, 0, 1)))
P.tube([(p + Vector((0, 0.008 * S, 0.024 * S)), 0.014 * S, 0.014 * S, w) for p, _, _, w in can], 10, M_GOLD, up_hint=Vector((0, 0, 1)))

girth = [(Vector((0.320 * S * math.sin(2*math.pi*i/28), 0.02 * S, (1.10 + 0.315 * math.cos(2*math.pi*i/28)) * S)), 0.022 * S, 0.014 * S, {'Torso2': 1.0}) for i in range(29)]
P.tube(girth, 10, M_LEATHER, up_hint=Vector((0, 1, 0)), cap_s=False, cap_e=False)
for sx, fpos in ((1, foot_l_pos), (-1, foot_r_pos)):
    st_top = Vector((sx * 0.29 * S, 0.02 * S, 1.38 * S))
    st_bot = Vector((fpos.x, fpos.y, fpos.z - 0.04))
    P.tube([(st_top, 0.014, 0.014, {'Torso2': 1.0}), (st_bot + Vector((0, 0, 0.05)), 0.014, 0.014, {'Torso2': 1.0})], 10, M_LEATHER, up_hint=Vector((0, -1, 0)))
    P.ellipsoid(st_bot, 0.075, 0.030, 0.016, 14, 6, M_GOLD, {'Torso2': 1.0})
tack_objs.append(P.build())

# Leather Bridle, Gold Bit Rings & Sweeping Leather Reins (sized for enlarged chunky KayKit horse head!)
P = SculptPart('Horse_BridleReins', {'Head': 1.0})
nb_c = head_bone_world + Vector((0.0, -0.31 * S, -0.18 * S))
nb_pts = [(nb_c + Vector((0.145 * S * math.sin(2*math.pi*i/24), 0.055 * S * math.cos(2*math.pi*i/24), 0.130 * S * math.cos(2*math.pi*i/24))), 0.016 * S, 0.016 * S, {'Head': 1.0}) for i in range(25)]
P.tube(nb_pts, 10, M_LEATHER, up_hint=Vector((0, 1, 0)), cap_s=False, cap_e=False)
rein_tgt = handslot_l_mat.to_translation() + Vector((-0.02, -0.02, 0.0))
for sx in (-1, 1):
    bit_p = nb_c + Vector((sx * 0.148 * S, 0.0, -0.02 * S))
    P.ellipsoid(bit_p, 0.022 * S, 0.036 * S, 0.036 * S, 14, 8, M_GOLD, {'Head': 1.0})
    P.tube([
        (bit_p, 0.012 * S, 0.012 * S, {'Head': 1.0}),
        (head_bone_world + Vector((sx * 0.145 * S, -0.05 * S, 0.08 * S)), 0.012 * S, 0.012 * S, {'Head': 1.0}),
    ], 10, M_LEATHER, up_hint=Vector((0, 0, 1)))
    mid_p = 0.5 * (bit_p + rein_tgt) + Vector((sx * 0.16, 0.0, -0.14))
    rein_pts = []
    for k in range(9):
        t = k / 8.0
        pt = ((1 - t) ** 2) * bit_p + 2 * (1 - t) * t * mid_p + (t ** 2) * rein_tgt
        rw = {'Head': 1.0 - t, 'rider_hand_l': t}
        rein_pts.append((pt, 0.011, 0.011, rw))
    P.tube(rein_pts, 8, M_LEATHER, up_hint=Vector((0, 0, 1)))
tack_objs.append(P.build())

# 4E. UPGRADED ROYAL COMMANDER KNIGHT ARMOR (Winged Gold-Crested Helm + Tall Plume + Heroic Layered Pauldrons + Chest Emblem!)
P = SculptPart('Knight_RoyalArmorUpgrades', {'rider_head': 1.0})
pl_base = head_top_pos + Vector((0.0, 0.02, 0.50))
# Gold Crown Finial + Tall Sweeping Royal Crimson Plume
P.ellipsoid(pl_base, 0.078, 0.088, 0.060, 20, 8, M_GOLD, {'rider_head': 1.0})
P0 = pl_base + Vector((0.0, 0.0, 0.03))
P1 = pl_base + Vector((0.0, 0.15, 0.44))
P2 = pl_base + Vector((0.0, 0.58, 0.32))
P3 = pl_base + Vector((0.0, 0.70, -0.34))
plume_pts = []
for i in range(18):
    t = i / 17.0
    mt = 1.0 - t
    pt = (mt**3) * P0 + 3 * (mt**2) * t * P1 + 3 * mt * (t**2) * P2 + (t**3) * P3
    rad = 0.125 * math.sin(math.pi * (0.16 + 0.80 * t)) * (1.0 - 0.16 * t)
    plume_pts.append((pt, rad * 0.90, rad * 1.12, {'rider_head': 1.0}))
P.tube(plume_pts, 22, M_CRIMSON, up_hint=Vector((0, 0, 1)))

# Twin Swept Gold-and-Ivory Winged Helm Crests on Left & Right of the KayKit Knight Helmet!
helm_c = head_top_pos + Vector((0.0, 0.02, 0.24))
for sx in (-1, 1):
    P.ellipsoid(helm_c + Vector((sx * 0.44, 0.02, 0.0)), 0.055, 0.078, 0.078, 16, 8, M_GOLD, {'rider_head': 1.0})
    for dz, dy, L, mat_f in (
        ( 0.12, 0.02, 0.42, M_CREAM),
        ( 0.03, 0.06, 0.36, M_CREAM),
        (-0.05, 0.10, 0.29, M_CREAM),
        (-0.13, 0.13, 0.22, M_GOLD),
    ):
        A0 = helm_c + Vector((sx * 0.43, 0.02 + dy * 0.3, dz * 0.35))
        A1 = helm_c + Vector((sx * (0.46 + L * 0.45), 0.12 + dy * 0.8, dz * 0.85 + 0.14))
        A2 = helm_c + Vector((sx * (0.44 + L * 0.92), 0.28 + dy * 1.3, dz + 0.22))
        A3 = helm_c + Vector((sx * (0.42 + L),        0.40 + dy * 1.6, dz + 0.14))
        f_pts = []
        for i in range(9):
            t = i / 8.0
            mt = 1.0 - t
            pt = (mt**3) * A0 + 3 * (mt**2) * t * A1 + 3 * mt * (t**2) * A2 + (t**3) * A3
            f_pts.append((pt, 0.018 * math.sin(math.pi * (0.15 + 0.80 * t)) + 0.005, 0.048 * math.sin(math.pi * (0.18 + 0.78 * t)) + 0.008, {'rider_head': 1.0}))
        P.tube(f_pts, 14, mat_f, up_hint=Vector((0, 0, 1)))

# Heroic Layered Gold-Trimmed Heavy Cavalry Pauldrons (Shoulder Armor) on Left & Right Shoulders!
for sx, abn in ((1, 'rider_arm_l'), (-1, 'rider_arm_r')):
    sh_c = knight_posed_bones[abn][0] + Vector((sx * 0.08, 0.0, 0.05))
    wp = {'rider_chest': 0.35, abn: 0.65}
    P.ellipsoid(sh_c, 0.19, 0.20, 0.17, 22, 10, M_SILVER, wp)
    P.ellipsoid(sh_c + Vector((sx * 0.03, 0.0, -0.09)), 0.20, 0.21, 0.045, 22, 6, M_GOLD, wp)
    P.ellipsoid(sh_c + Vector((sx * 0.16, 0.0, 0.02)), 0.045, 0.068, 0.068, 16, 8, M_GOLD, wp)

# Royal Gold Heraldic Chestplate Cross & Belt Buckle on Knight Torso!
ch_pos = knight_posed_bones['rider_chest'][0] + Vector((0.0, -0.25, 0.05))
P.tube([(ch_pos + Vector((0, 0, -0.10)), 0.024, 0.020, {'rider_chest': 1.0}), (ch_pos + Vector((0, 0, 0.12)), 0.024, 0.020, {'rider_chest': 1.0})], 14, M_GOLD, up_hint=Vector((0, -1, 0)))
P.tube([(ch_pos + Vector((-0.09, 0, 0.04)), 0.022, 0.020, {'rider_chest': 1.0}), (ch_pos + Vector((0.09, 0, 0.04)), 0.022, 0.020, {'rider_chest': 1.0})], 14, M_GOLD, up_hint=Vector((0, 0, 1)))
tack_objs.append(P.build())

# 4F. ROYAL CRIMSON & SILVER JOUSTING LANCE WITH CONICAL VAMPLATE & FLUTTERING PENNANT!
P = SculptPart('Knight_JoustingLance', {'rider_hand_r': 1.0})
lance_origin = handslot_r_mat.to_translation() + Vector((-0.02, -0.04, 0.02))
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
    r_rot('rider_arm_r', rx=4.0 * math.sin(ph)),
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
