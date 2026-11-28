# THE MASKED ARCANIST ("จอมเวทหน้ากาก"): a new cool mage MODDED from the CC0 KayKit Mage (owner 2026-11-28: "ทำแข่งกับ gpt เอา kaykit มาโม
# เป็นตัวใหม่ ... ขอนักเวทย์แนวเท่ๆ ไม่เอาตาแก่ถือไม้เท้า"). Free: Blender by script in the cloud session, no generated art.
#   pip install bpy ; python3 tools/blender/arcanist.py [art/tribe3d/people/Arcanist.glb]        beauty shot: tools/blender/beauty.py
# VERSION 2. The first version (white-haired boy in a bright navy coat with cyan / violet glows everywhere, crystal wings, floating book) lost
# to GPT's knight on looks (owner: "ทำไมครอสทำไม่สวยเลย"): too many colours, small fussy parts, the KayKit baby face, smooth plastic shading.
# The lessons used here: THREE colour families only (dusky indigo, warm brass, one cyan glow) + white hair, a few BIG shapes, the face hidden by a
# mask with glowing eye slits, every face shaded FLAT (the faceted low-poly look), matte.
# What it does to art/tribe3d/people/Mage.glb (same Rig_Medium skeleton, so every KayKit / Quaternius move still plays):
#   - the witch hat, the long black hair and the face features go; a faceted dark MASK with slanted glowing eyes and a brass brow; big swept-back
#     silver hair (a rounded-box skull cap + fat spikes);
#   - every loose part is recoloured through a NEW palette texture (KayKit way: 8 x 4 blocks of vertical ramps; a part keeps its shade in the ramp);
#   - a mantle over the shoulders (its sides hang on the arms) with a flared open collar, brass edges, a clasp with a glowing gem;
#   - the cape re-cut into two pointed tails with a lining and a brass sigil;
#   - no staff: ONE big floating crystal with a brass ring and two small shards at his left.
# Output = ONE skinned mesh "Arcanist_Body" + the skeleton, one material with a base-colour and an EMISSIVE palette (eyes, crystal, clasp gem).
# VERSION 3 (ARC=3 -> Arcanist3.glb; owner 2026-11-28 "ลองเทส" after looking at GPT's knight again): what the knight did better = ONE big helmet-like head
# shape with one signature crest, trim lines that cut the shapes, ONE glow. So version 3 drops the white hair and the mask: a big faceted HOOD
# (chiselled, triangulated) with a dark face opening, a rolled brass rim, two glowing eyes floating in the dark, a tall point swept back, a crimson
# gem; coat, hood and mantle are one indigo family, the flared collar goes, crimson = the one small warm accent (cape lining, gems).
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
SRC = 'art/tribe3d/people/Mage.glb'
V3 = os.environ.get('ARC', '2') == '3'   # ARC=3: VERSION 3, the HOODED arcanist (see the VERSION 3 notes above)
OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else ('art/tribe3d/people/Arcanist3.glb' if V3 else 'art/tribe3d/people/Arcanist.glb')
DECI = float(os.environ.get('DECI', '0'))   # > 0 = decimate the KayKit parts to this share of their faces (bigger facets)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o.type == 'MESH' and (o.parent is None or o.name == 'Mage_Hat'): bpy.data.objects.remove(o, do_unlink=True)   # the rig's bone-shape icosphere, the hat
OB = {o.name.split('_')[1]: o for o in bpy.data.objects if o.type == 'MESH'}   # ArmLeft, ArmRight, Body, Cape, Head, LegLeft, LegRight

# ---------- the palette: 8 x 4 blocks (128 x 256 px) of vertical ramps, top = light. Block (0,0) = KayKit's skin (ears, neck) stays.
W = H = 1024; BW, BH = W // 8, H // 4
def hx(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
RAMPS = {   # name: (col, row, [(t, colour)], emissive stops or None)
    'COAT': (0, 1, [(0, '#5d56a0'), (.35, '#3d3774'), (.65, '#28244e'), (1, '#12102a')], None),          # dusky indigo: coat, sleeves, cape
    'MANTLE': (1, 1, [(0, '#a29dd0'), (.45, '#7873ac'), (1, '#4a467a')], None),                         # lighter lavender-slate: mantle, collar
    'DARK': (7, 1, [(0, '#322d56'), (.5, '#1b1832'), (1, '#0a0916')], None),                            # trousers, insides
    'LINING': (2, 1, [(0, '#7c5cc4'), (.5, '#4d3590'), (1, '#281a58')], None),
    'BRASS': (5, 0, [(0, '#ffd898'), (.4, '#d99c52'), (1, '#7c4f24')], None),
    'LEATHER': (6, 0, [(0, '#5a4e66'), (.5, '#372e42'), (1, '#18131f')], None),                         # belt, gloves, boots
    'HAIR': (7, 0, [(0, '#ffffff'), (.45, '#e3e8f6'), (1, '#a3acce')], None),
    'MASK': (3, 0, [(0, '#787ca6'), (.5, '#4a4e76'), (1, '#262842')], None),   # light enough for its facets to read
    'GLOW': (3, 1, [(0, '#b8fbff'), (.5, '#58eaff'), (1, '#1fb0e4')], [(0, '#8cf4ff'), (.5, '#3cd4f0'), (1, '#1690c8')]),
    'CRYSTAL': (5, 1, [(0, '#cdfcff'), (.4, '#60e6ff'), (1, '#2f7fe2')], [(0, '#90ecff'), (.4, '#34bce6'), (1, '#1e5cc0')]),
}
if V3:   # one indigo family for coat, hood and mantle (the hood a step lighter), brass trim, cyan glow only in the eyes and the crystal, crimson = the one small warm accent
    RAMPS.update({'COAT': (0, 1, [(0, '#4f4a96'), (.35, '#363170'), (.65, '#24204e'), (1, '#100e28')], None),
                  'MANTLE': (1, 1, [(0, '#6f69c0'), (.4, '#4b4599'), (1, '#25215a')], None),   # the first try (#857ed6) went pale in the studio light
                  'LINING': (2, 1, [(0, '#d2506a'), (.5, '#962a46'), (1, '#4c1026')], None),
                  'VOID': (3, 0, [(0, '#221d40'), (.5, '#100d24'), (1, '#05040c')], None)}); del RAMPS['MASK'], RAMPS['HAIR']
def ramp(stops, n):
    out = np.zeros((n, 3)); ts = [s[0] for s in stops]; cs = [hx(s[1]) for s in stops]
    for i in range(n):
        t = i / (n - 1); k = max(j for j in range(len(ts)) if ts[j] <= t); k2 = min(k + 1, len(ts) - 1); f = 0 if k2 == k else (t - ts[k]) / (ts[k2] - ts[k]); out[i] = cs[k] * (1 - f) + cs[k2] * f
    return out
src_img = bpy.data.images[0]; base = np.array(src_img.pixels[:]).reshape(H, W, 4)[::-1].copy()   # top-down rows
emis = np.zeros((H, W, 4)); emis[..., 3] = 1
for name, (c, r, stops, es) in RAMPS.items():
    base[r * BH:(r + 1) * BH, c * BW:(c + 1) * BW, :3] = ramp(stops, BH)[:, None, :]
    if es: emis[r * BH:(r + 1) * BH, c * BW:(c + 1) * BW, :3] = ramp(es, BH)[:, None, :]
def mkimg(name, arr):
    im = bpy.data.images.new(name, W, H, alpha=False); im.pixels.foreach_set(arr[::-1].astype(np.float32).ravel()); im.filepath_raw = '/tmp/' + name + '.png'; im.file_format = 'PNG'; im.save(); im.pack(); return im
IMG, EMI = mkimg('arcanist_texture', base), mkimg('arcanist_glow', emis)
mat = bpy.data.materials.new('arcanist'); mat.use_nodes = True; nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
t1 = nt.nodes.new('ShaderNodeTexImage'); t1.image = IMG; t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = EMI
nt.links.new(t1.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(t2.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1
bsdf.inputs['Roughness'].default_value = .7; bsdf.inputs['Metallic'].default_value = 0; mat.use_backface_culling = False
def uvof(block, fv): c, r = RAMPS[block][:2] if isinstance(block, str) else block; return ((c + .5) / 8, 1 - (r + min(.985, max(.015, fv))) / 4)

# ---------- recolour the KayKit parts: every loose part of a mesh goes to a block of the new palette (or is deleted), its shade (v in the block) kept
def parts_of(bm):
    seen = set(); out = []
    for f in bm.faces:
        if f.index in seen: continue
        stack = [f]; comp = []; seen.add(f.index)
        while stack:
            q = stack.pop(); comp.append(q)
            for e in q.edges:
                for g in e.link_faces:
                    if g.index not in seen: seen.add(g.index); stack.append(g)
        out.append(comp)
    return out
def rule(mesh, blk, n, lo, hi, v0, v1):   # -> block name | 'DEL' | None (keep KayKit's)
    if mesh == 'Head':
        if V3: return 'DEL'   # version 3: the whole KayKit head goes (the hood covers it)
        if blk == (0, 0) and (n == 196 or lo.x > .3 or hi.x < -.3): return None   # the face shell (under the mask) and the ears stay skin
        return 'DEL'   # hair, brows, eyes, nose, mouth
    if mesh == 'Body':
        if blk == (0, 1): return 'COAT'
        if blk == (7, 1): return 'DARK'
        if blk == (4, 0): return 'BRASS' if .15 < v0 < .25 else 'MANTLE'   # the hem: a brass band between two pale ones
        if blk == (3, 0): return 'BRASS'   # buttons, buckle, caps
        if blk == (5, 0): return 'LEATHER'
        if blk == (2, 2): return 'MANTLE'   # the vials on the belt: pale glass, NOT glowing (the glow is kept for the eyes, the clasp and the crystal)
        if blk == (0, 2): return 'BRASS'
    if mesh.startswith('Arm'):
        if blk == (0, 1): return 'COAT'
        if blk == (4, 0): return 'BRASS'   # the cuffs = brass bracers
        if blk == (7, 2): return 'LEATHER'   # gloves
    if mesh.startswith('Leg'):
        if blk == (7, 1): return 'DARK'
        if blk == (3, 2): return 'BRASS' if lo.z > .27 else 'LEATHER'
    return None
for key, ob in OB.items():
    if key == 'Cape': continue
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); uv = bm.loops.layers.uv.active; kill = []
    for comp in parts_of(bm):
        cnt = {}; v0, v1 = 9, -9; cos = [v.co for f in comp for v in f.verts]
        for f in comp:
            for l in f.loops:
                u, v = l[uv].uv; b = (int(u * 8), int((1 - v) * 4)); cnt[b] = cnt.get(b, 0) + 1; fv = ((1 - v) * 4) % 1; v0 = min(v0, fv); v1 = max(v1, fv)
        blk = max(cnt, key=cnt.get); lo = Vector((min(c.x for c in cos), min(c.y for c in cos), min(c.z for c in cos))); hi = Vector((max(c.x for c in cos), max(c.y for c in cos), max(c.z for c in cos)))
        to = rule(key, blk, len(comp), lo, hi, v0, v1)
        if to == 'DEL': kill += comp
        elif to:
            for f in comp:
                for l in f.loops: l[uv].uv = uvof(to, ((1 - l[uv].uv.y) * 4) % 1)
    if kill: bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(mat)
    if DECI > 0 and key != 'Head':
        md = ob.modifiers.new('deci', 'DECIMATE'); md.ratio = DECI
        with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]): bpy.ops.object.modifier_move_to_index(modifier='deci', index=0); bpy.ops.object.modifier_apply(modifier='deci')
if not V3: _bm = bmesh.new(); _bm.from_mesh(OB['Head'].data); FACE = BVHTree.FromBMesh(_bm)   # the bare face, for fitting the mask on it

# ---------- new geometry: parts are lists of vertices (place, shade in the ramp, bone weights) and faces (vertex ids, palette block)
class Part:
    def __init__(self, name, w): self.name, self.dw, self.v, self.fv, self.w, self.f, self.fb = name, w, [], [], [], [], []
    def vert(self, co, fv=.5, w=None): self.v.append(Vector(co)); self.fv.append(fv); self.w.append(w or self.dw); return len(self.v) - 1
    def face(self, ids, block): self.f.append(tuple(ids)); self.fb.append(block)
    def build(self, recalc=True):
        me = bpy.data.meshes.new(self.name); me.from_pydata([tuple(v) for v in self.v], [], self.f); me.update()
        if recalc:
            bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        uv = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices: uv.data[li].uv = uvof(self.fb[p.index], self.fv[me.loops[li].vertex_index])
        me.materials.append(mat); ob = bpy.data.objects.new(self.name, me); bpy.context.collection.objects.link(ob); ob.parent = arm; md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm
        groups = {}
        for i, w in enumerate(self.w):
            for bone, k in w.items():
                if k <= 0: continue
                if bone not in groups: groups[bone] = ob.vertex_groups.new(name=bone)
                groups[bone].add([i], k, 'REPLACE')
        return ob
NEW = []; HEADW = {'head': 1.0}; CH = {'chest': 1.0}; HC = Vector((0, -.02, 1.6))

# ---------- the cape: two pointed tails (every column of the KayKit grid is shortened to its own length), a lining sheet, a brass sigil
ob = OB['Cape']; me = ob.data; ZT = 1.24
def zb(x):   # where the cape ends at this x: outer edge .34, the two points at x = +-.27 touch .03, the notch in the middle rises to .56
    a = abs(x); return .56 - (.56 - .03) * (a / .27) if a < .27 else .03 + (.34 - .03) * ((a - .27) / .22) ** 1.3
for v in me.vertices:
    z0 = .06 + (.03 if abs(v.co.x) > .3 else 0); k = (ZT - v.co.z) / (ZT - z0); v.co.z = ZT - k * (ZT - zb(v.co.x))
uv = me.uv_layers.active
for p in me.polygons:
    for li in p.loop_indices: uv.data[li].uv = uvof('COAT', .42 + .5 * (ZT - me.vertices[me.loops[li].vertex_index].co.z) / ZT)
me.materials.clear(); me.materials.append(mat)
gn = {g.index: g.name for g in ob.vertex_groups}; CW = [({gn[g.group]: g.weight for g in v.groups if g.weight > .01}, v.co.copy()) for v in me.vertices]
def cape_w(co): return min(CW, key=lambda q: (q[1] - co).length_squared)[0]
P = Part('Arc_CapeLining', None)
ids = [P.vert(v.co + Vector((0, -.014, 0)), .2 + .6 * (ZT - v.co.z) / ZT, CW[v.index][0]) for v in me.vertices]
for p in me.polygons: P.face([ids[i] for i in reversed(p.vertices)], 'LINING')
NEW.append(P.build(recalc=False))
P = Part('Arc_Sigil', None)   # a tall diamond outline + a small diamond inside, just behind the cape
def bar(a, b, wd, blk, fv):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = Vector((d.z, 0, -d.x)) * wd / 2; q = [P.vert(p, fv, cape_w(Vector(p))) for p in (a - s, a + s, b + s, b - s)]; P.face(q, blk)
cy = .405; top, bot, lf, rt = (0, cy, 1.02), (0, cy, .66), (-.13, cy, .84), (.13, cy, .84)
for a, b in ((top, rt), (rt, bot), (bot, lf), (lf, top)): bar(a, b, .032, 'BRASS', .3)
for a, b in (((0, cy, .9), (.045, cy, .84)), ((.045, cy, .84), (0, cy, .78)), ((0, cy, .78), (-.045, cy, .84)), ((-.045, cy, .84), (0, cy, .9))): bar(a, b, .034, 'BRASS', .15)
NEW.append(P.build())

def spike(root, tip, w, th, bend=(0, 0, 0), sides=5, rings=3, blk='HAIR', f0=.9, f1=.05, tipblk=None):   # tipblk = another block for the last stretch (a brass cap)
    root, tip = Vector(root), Vector(tip); mid = (root + tip) / 2 + Vector(bend); N0 = (root - HC).normalized(); R = []
    for i in range(rings):
        t = i / rings; c = (1 - t) ** 2 * root + 2 * (1 - t) * t * mid + t * t * tip; T = (2 * (1 - t) * (mid - root) + 2 * t * (tip - mid)).normalized()
        S = T.cross(N0); S = (S if S.length > 1e-4 else T.cross(Vector((1, 0, 0)))).normalized(); N = S.cross(T).normalized(); k = (1 - t) ** .7 * (1 + .25 * math.sin(math.pi * min(1, t * 1.7)))
        R.append([P.vert(c + S * (w / 2 * k * math.cos(6.2832 * j / sides)) + N * (th / 2 * k * math.sin(6.2832 * j / sides)), f0 + (f1 - f0) * t) for j in range(sides)])
    tp = P.vert(tip, f1)
    for i in range(rings - 1):
        for j in range(sides): P.face((R[i][j], R[i][(j + 1) % sides], R[i + 1][(j + 1) % sides], R[i + 1][j]), tipblk if tipblk and i == rings - 2 else blk)
    for j in range(sides): P.face((R[-1][j], R[-1][(j + 1) % sides], tp), tipblk or blk)
if not V3:
    # ---------- hair: KayKit's face is only a front shell (the old hair closed the back of the head): the cap is a whole rounded-box skull a little
    # smaller than the face in front, so the face / mask pokes out of it; then fat spikes swept up and back like a white flame
    P = Part('Arc_HairCap', HEADW); CC = Vector((0, .05, 1.615)); RA, RB, RC, PW = .505, .47, .41, 2.5; NS, NR = 14, 8
    def sq(d): return (abs(d.x / RA) ** PW + abs(d.y / RB) ** PW + abs(d.z / RC) ** PW) ** (-1 / PW)
    rows = []
    for i in range(1, NR):
        ph = math.pi * i / NR; rows.append([])
        for j in range(NS):
            th = 6.2832 * (j + .5) / NS; d = Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph))); c = CC + d * sq(d)
            k = min(1, max(0, (-.02 - c.y) / .13)) * min(1, max(0, (1.80 - c.z) / .10)); c.x *= 1 - .16 * k; c.y += .05 * k   # the cheeks: the cap stays inside the face there (no helmet look)
            rows[-1].append(P.vert(c, .5 + .45 * i / NR))
    tp, bt = P.vert(CC + Vector((0, 0, RC)), .5), P.vert(CC - Vector((0, 0, RC)), .95)
    for j in range(NS):
        P.face((tp, rows[0][j], rows[0][(j + 1) % NS]), 'HAIR'); P.face((bt, rows[-1][(j + 1) % NS], rows[-1][j]), 'HAIR')
        for i in range(NR - 2): P.face((rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % NS], rows[i][(j + 1) % NS]), 'HAIR')
    NEW.append(P.build())
    P = Part('Arc_Hair', HEADW)
    SP = [   # root, tip, width, thickness, bend
        # the front: three big spikes rising from the top of the mask, leaning back
        ((0, -.34, 1.93), (.04, -.26, 2.56), .34, .22, (0, -.16, .06)), ((-.27, -.28, 1.92), (-.50, -.16, 2.38), .32, .20, (-.04, -.14, .06)), ((.27, -.28, 1.92), (.52, -.12, 2.34), .32, .20, (.04, -.14, .06)),
        # behind them
        ((-.15, -.02, 2.0), (-.24, .24, 2.54), .34, .22, (0, -.10, .10)), ((.16, .0, 2.0), (.28, .30, 2.46), .34, .22, (0, -.10, .10)),
        # the back: layered, swept back and up
        ((0, .26, 1.98), (0, .70, 2.34), .34, .22, (0, 0, .14)), ((-.28, .20, 1.92), (-.56, .56, 2.18), .30, .20, (0, 0, .12)), ((.28, .20, 1.92), (.56, .56, 2.18), .30, .20, (0, 0, .12)),
        ((-.16, .40, 1.72), (-.34, .80, 1.86), .28, .18, (0, .04, .08)), ((.16, .40, 1.72), (.34, .80, 1.86), .28, .18, (0, .04, .08)), ((0, .42, 1.64), (0, .78, 1.66), .26, .17, (0, .06, .04)),
        # the sides: swept back over the ears
        ((-.45, -.06, 1.86), (-.74, .20, 2.04), .26, .18, (-.05, -.02, .06)), ((.45, -.06, 1.86), (.74, .20, 2.04), .26, .18, (.05, -.02, .06)),
        ((-.47, .10, 1.68), (-.72, .46, 1.72), .24, .16, (-.04, .02, .03)), ((.47, .10, 1.68), (.72, .46, 1.72), .24, .16, (.04, .02, .03)),
    ]
    for s in SP: spike(*s)
    NEW.append(P.build())

    # ---------- the mask: an angular plate over the whole face (designed by hand, then pushed out wherever it would sink into the face), slanted glowing
    # eye slits, a brass brow with a point in the middle
    P = Part('Arc_Mask', HEADW)
    HALF = {   # right half (x >= 0), columns a (centre ridge) .. e (edge in front of the ear); rows 0 (top, under the hair) .. 6 (chin)
        'a': [(0, -.385, 1.945), (0, -.58, 1.80), (0, -.515, 1.70), (0, -.63, 1.545), (0, -.555, 1.40), (0, -.50, 1.275), (0, -.43, 1.16)],   # brow overhang, the eyes set back, a sharp nose ridge, a pointed chin
        'b': [(.17, -.37, 1.94), (.19, -.56, 1.80), (.17, -.485, 1.70), (.14, -.525, 1.545), (.15, -.50, 1.40), (.11, -.455, 1.275)],
        'c': [(.30, -.31, 1.925), (.35, -.48, 1.80), (.34, -.425, 1.70), (.33, -.44, 1.545), (.30, -.43, 1.40), (.21, -.39, 1.29)],
        'd': [None, (.465, -.31, 1.79), (.47, -.27, 1.70), (.47, -.27, 1.545), (.42, -.30, 1.40), (.30, -.31, 1.31)],
        'e': [None, (.495, -.10, 1.77), (.50, -.08, 1.69), (.50, -.08, 1.545), (.46, -.10, 1.40), None],
    }
    def fit(p, margin=.03):   # keep a mask point at least `margin` outside the face
        p = Vector(p); hit = FACE.find_nearest(p)
        if hit[0] is None: return p
        d = (p - hit[0]).dot(hit[1]); return p if d >= margin else hit[0] + hit[1] * margin
    MV = {}
    for sx in (1, -1):
        for col, pts in HALF.items():
            for r, p in enumerate(pts):
                if p is None or (sx < 0 and col == 'a'): continue
                MV[(sx, col, r)] = P.vert(fit((p[0] * sx, p[1], p[2])), .25 + .1 * r)
    def mv(sx, col, r): return MV.get((1 if col == 'a' else sx, col, r))
    for sx in (1, -1):
        for c0, c1 in (('a', 'b'), ('b', 'c'), ('c', 'd'), ('d', 'e')):
            for r in range(6):
                q = [mv(sx, c0, r), mv(sx, c1, r), mv(sx, c1, r + 1), mv(sx, c0, r + 1)]; q = [i for i in q if i is not None]
                if len(set(q)) >= 3: P.face(q if sx > 0 else q[::-1], 'MASK')
    MASK = P.build(recalc=False)
    bm = bmesh.new(); bm.from_mesh(MASK.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(MASK.data); MBVH = BVHTree.FromBMesh(bm); NEW.append(MASK)
    def on_mask(x, z, lift=.012):
        hit = MBVH.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))
        if hit[0] is None: hit = MBVH.find_nearest(Vector((x, -.4, z)))   # past the edge of the mask: the nearest point of it
        return hit[0] + Vector((0, -lift, 0))
    P = Part('Arc_MaskTrim', HEADW)
    for sx in (1, -1):   # the eyes: slanted up and out, sharp
        q = [P.vert(on_mask(sx * x, z), f) for x, z, f in ((.075, 1.612, .6), (.10, 1.668, .2), (.36, 1.722, .1), (.335, 1.655, .5))]; P.face(q if sx > 0 else q[::-1], 'GLOW')
        brow = [(0, 1.835, 1.775), (.18, 1.845, 1.785), (.34, 1.84, 1.78), (.45, 1.81, 1.755)]   # x, z of the top edge, z of the bottom edge: a brass band along the brow
        for (x0, t0, b0), (x1, t1, b1) in zip(brow, brow[1:]):
            q = [P.vert(on_mask(sx * x0, b0, .02), .7), P.vert(on_mask(sx * x0, t0, .02), .25), P.vert(on_mask(sx * x1, t1, .02), .25), P.vert(on_mask(sx * x1, b1, .02), .7)]; P.face(q if sx < 0 else q[::-1], 'BRASS')
    c = on_mask(0, 1.86, .03); pts = [P.vert(c + Vector(o), f) for o, f in (((0, -.02, .16), .1), ((.07, 0, 0), .5), ((0, -.02, -.07), .8), ((-.07, 0, 0), .5), ((0, -.05, .02), .3))]   # the point of the brow: a small brass blade standing on the forehead
    for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)): P.face((pts[a], pts[b], pts[4]), 'BRASS')
    NEW.append(P.build())

# ---------- VERSION 3 head: ONE big faceted HOOD (it reads like a helmet), a dark face opening with a rolled brass rim, two glowing eyes floating
# in the dark, a tall point swept back (the one signature shape), a crimson gem over the opening
if V3:
    HC3 = Vector((0, .02, 1.66)); RA3, RF3, RK3, RC3, PW3 = .64, .60, .64, .53, 2.3   # half-sizes across / to the front / to the back / up-down, squareness
    def shell(e):   # a direction (in the hood's own scaled space) -> the point of the hood that way
        e = e.normalized(); s = (abs(e.x) ** PW3 + abs(e.y) ** PW3 + abs(e.z) ** PW3) ** (-1 / PW3)
        return HC3 + Vector((e.x * RA3, e.y * (RF3 if e.y < 0 else RK3), e.z * RC3)) * s
    def e_of(x, z):   # the front direction whose hood point lies over (x, z)
        nx, nz = x / RA3, (z - HC3.z) / RC3; return Vector((nx, -math.sqrt(max(.04, 1 - nx * nx - nz * nz)), nz)).normalized()
    OZ, NA = 1.585, 20
    def rim2d(a):   # the opening seen from the front (a = 0 at the top): wide at the eyes, a rounded chin, a pointed arch on top
        s, c = math.sin(a), math.cos(a); return .41 * s, OZ + (.30 * c + .16 * c ** 12 if c > 0 else .29 * c)
    def shade(z): return min(.95, max(.25, .25 + .7 * (2.2 - z) / 1.1))   # light on top, dark below (the KayKit ramps); not the palest end: in the studio light it went pale
    import random; rnd = random.Random(7); BK = Vector((0, 1, 0)); TS = [0, .05, .15, .28, .42, .57, .72, .86]
    P = Part('Arc_Hood', HEADW); G = []; RIM = []
    for i in range(NA):
        x, z = rim2d(6.2832 * i / NA); e0 = e_of(x, z); om = math.acos(max(-1, min(1, e0.dot(BK)))); col = []
        for t in TS:
            p = shell((e0 * math.sin((1 - t) * om) + BK * math.sin(t * om)) / math.sin(om))
            if t == 0: RIM.append(p.copy())
            if t >= .15: p += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * .014   # chiselled: no two facets alike
            col.append(P.vert(p, .3 if t < .1 else shade(p.z)))
        G.append(col)
    # (the back is one cap face, triangulated with the rest: no star of thin triangles round a pole)
    for i in range(NA):
        A, B = G[i], G[(i + 1) % NA]
        for j in range(len(TS) - 1): P.face((A[j], B[j], B[j + 1], A[j + 1]), 'BRASS' if j == 0 else 'MANTLE')
    P.face([c[-1] for c in G], 'MANTLE')
    HOOD = P.build()
    bm = bmesh.new(); bm.from_mesh(HOOD.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(HOOD.data); bm.free(); NEW.append(HOOD)
    # the inside: the brass rim rolls in, then the dark goes deep; the eyes float in it
    P = Part('Arc_HoodIn', HEADW); ry = sum(p.y for p in RIM) / NA; R0, L1, L2 = [], [], []
    for p in RIM:
        c = Vector((0, p.y, OZ + .03)); R0.append(P.vert(p, .25)); L1.append(P.vert(p + (c - p) * .07 + Vector((0, .07, 0)), .6)); L2.append(P.vert(p + (c - p) * .18 + Vector((0, .22, 0)), .7))
    ctr = P.vert(Vector((0, ry + .34, OZ)), .95)
    for i in range(NA):
        j = (i + 1) % NA; P.face((R0[i], R0[j], L1[j], L1[i]), 'BRASS'); P.face((L1[i], L1[j], L2[j], L2[i]), 'VOID'); P.face((L2[i], L2[j], ctr), 'VOID')
    NEW.append(P.build())
    P = Part('Arc_HoodEyes', HEADW)
    def eye_pt(x, z, back=.11): p = shell(e_of(x, z)); return Vector((x, p.y + back, z))
    for sx in (1, -1):   # slanted up and out, sharp: the only face he shows
        q = [P.vert(eye_pt(sx * x, z), f) for x, z, f in ((.065, 1.575, .6), (.085, 1.64, .2), (.32, 1.70, .1), (.30, 1.62, .5))]; P.face(q if sx > 0 else q[::-1], 'GLOW')
    NEW.append(P.build())
    # the point of the hood: tall, swept back, a little forward-curled like a flame; a brass cap on its tip
    P = Part('Arc_HoodPoint', HEADW)
    spike((0, .10, 2.06), (0, .80, 2.78), .46, .38, (0, -.20, .20), 7, 5, 'MANTLE', .55, .12, 'BRASS')
    NEW.append(P.build())
    # a crimson gem in a brass setting just over the point of the opening, lying on the slope of the hood
    P = Part('Arc_HoodGem', HEADW); gz = OZ + .46 + .075; base = shell(e_of(0, gz)); n = (base - HC3).normalized(); up = Vector((0, 0, 1)); up = (up - n * up.dot(n)).normalized(); rt = up.cross(n)
    def gem(c, rx, rz, lift, blk, f0, f1):
        tp, bt, lf, r_, fr = (P.vert(c + o, f) for o, f in ((up * rz, f0), (-up * rz, f1), (-rt * rx, .5), (rt * rx, .5), (n * lift, f0)))
        for a, b in ((tp, lf), (lf, bt), (bt, r_), (r_, tp)): P.face((a, b, fr), blk)
    gem(base + n * .005, .085, .11, .035, 'BRASS', .2, .8); gem(base + n * .03, .05, .07, .04, 'LINING', .05, .6)
    NEW.append(P.build())

# ---------- the mantle: a yoke over the shoulders with a zigzag brass edge (its sides are weighted to the upper arms: they hang when the arms hang),
# and the flared collar that stands on it, open at the front, higher at the back
P = Part('Arc_Mantle', None); NT = 24
def edge(a):   # the long points of the edge by angle (0 = back, 180 = front), deg -> place
    K = [(0, (0, .45, .90)), (30, (.21, .43, 1.0)), (60, (.42, .33, 1.13)), (90, (.60, .02, 1.245)), (120, (.42, -.29, 1.15)), (150, (.20, -.36, 1.05)), (180, (0, -.375, .96))]
    d = abs(a); i = max(k for k in range(len(K)) if K[k][0] <= d); j = min(i + 1, len(K) - 1); f = 0 if i == j else (d - K[i][0]) / (K[j][0] - K[i][0]); p = Vector(K[i][1]).lerp(Vector(K[j][1]), f); p.x *= (1 if a >= 0 else -1); return p
def mw(p): k = min(1, max(0, (abs(p.x) - .22) / .2)); return {'chest': 1 - k, ('upperarm.l' if p.x > 0 else 'upperarm.r'): k}
ringsM = []
for i in range(NT):
    a = -180 + 360 * i / NT; ar = math.radians(a); n = Vector((.33 * math.sin(ar), .03 + .32 * math.cos(ar), 1.215)); e = edge(a)
    if i % 2: e = n.lerp(e, .78)   # every other point is shorter: the zigzag
    m = n.lerp(e, .5) + Vector((0, 0, .03)); pe = n.lerp(e, .84) + Vector((0, 0, .008))
    ringsM.append([P.vert(n, .3, CH), P.vert(m, .45, mw(m)), P.vert(pe, .6, mw(pe)), P.vert(e, .5, mw(e))])
for i in range(NT):
    A, B = ringsM[i], ringsM[(i + 1) % NT]
    for j, blk in ((0, 'MANTLE'), (1, 'MANTLE'), (2, 'BRASS')): P.face((A[j], B[j], B[j + 1], A[j + 1]), blk)
NEW.append(P.build())
if not V3:
    P = Part('Arc_Collar', CH); TH = [math.radians(-138 + 276 * i / 14) for i in range(15)]; CY = .03
    def ztop(a): d = abs(math.degrees(a)); return 1.57 - .09 * (d / 90) ** 2 if d <= 90 else 1.48 - .30 * ((d - 90) / 48) ** 1.2
    def ring(a, s, inner):   # s: 0 base .. 1 top
        zt = ztop(a); z = 1.16 + (zt - 1.16) * s; k = s ** .8; rx = .36 + .22 * k; ry = .35 + .21 * k
        if inner: rx -= .03; ry -= .03
        return Vector((rx * math.sin(a), CY + ry * math.cos(a), z))
    Sx = [0, .5, .86, 1.0]; out = [[P.vert(ring(a, s, False), .55 - .3 * s) for s in Sx] for a in TH]; inn = [[P.vert(ring(a, s, True), .3 + .4 * (1 - s)) for s in Sx] for a in TH]
    for i in range(14):
        for j in range(3): P.face((out[i][j], out[i + 1][j], out[i + 1][j + 1], out[i][j + 1]), 'BRASS' if j == 2 else 'MANTLE'); P.face((inn[i + 1][j], inn[i][j], inn[i][j + 1], inn[i + 1][j + 1]), 'DARK')
        P.face((out[i][3], out[i + 1][3], inn[i + 1][3], inn[i][3]), 'BRASS')
    for i in (0, 14):
        for j in range(3): q = (out[i][j], out[i][j + 1], inn[i][j + 1], inn[i][j]); P.face(q if i == 14 else q[::-1], 'BRASS')
    NEW.append(P.build(recalc=False))
P = Part('Arc_Clasp', CH); c = Vector((0, -.385, 1.05) if V3 else (0, -.36, 1.17))   # the clasp that closes the mantle: a brass plate and a glowing diamond
def diamond(c, rx, rz, dy, blk, f0, f1):
    tp, bt, lf, rt, fr = (P.vert(c + Vector(o), f) for o, f in (((0, 0, rz), f0), ((0, 0, -rz), f1), ((-rx, 0, 0), .5), ((rx, 0, 0), .5), ((0, -dy, 0), f0)))
    for a, b in ((tp, lf), (lf, bt), (bt, rt), (rt, tp)): P.face((a, b, fr), blk)
diamond(c, .10, .13, .035, 'BRASS', .2, .8); diamond(c + Vector((0, -.026, 0)), .06, .085, .045, 'LINING' if V3 else 'GLOW', .05, .6)
NEW.append(P.build())

# ---------- his focus instead of a staff: ONE big floating crystal at his left, a brass ring round it, two small shards
P = Part('Arc_Crystal', CH)
def shard(a, b, r, sides=6, girdle=.6, twist=.3, blk='CRYSTAL'):
    a, b = Vector(a), Vector(b); T = (b - a).normalized(); S = T.cross(Vector((0, 1, 0))).normalized(); N = S.cross(T); g = a + (b - a) * girdle
    ia, ib = P.vert(a, .98), P.vert(b, .02); R = [P.vert(g + (S * math.cos(twist + 6.2832 * j / sides) + N * math.sin(twist + 6.2832 * j / sides)) * r, .4 + .25 * (j % 2)) for j in range(sides)]
    for j in range(sides): P.face((ia, R[(j + 1) % sides], R[j]), blk); P.face((ib, R[j], R[(j + 1) % sides]), blk)
XO = Vector((.1, 0, -.03) if V3 else (0, 0, 0)); KC = Vector((.90, -.14, 1.66)) + XO; shard(KC + Vector((-.03, .01, -.46)), KC + Vector((.03, -.01, .46)), .17)   # version 3: a little further out (the hood is wider)
shard(Vector((.60, -.40, 1.86)) + XO, Vector((.64, -.42, 2.08)) + XO, .055, 4, .45, 0); shard(Vector((1.16, .10, 1.36)) + XO, Vector((1.20, .12, 1.58)) + XO, .055, 4, .45, .5)
RM = Matrix.Rotation(math.radians(24), 4, 'X') @ Matrix.Rotation(math.radians(-16), 4, 'Y'); NR2 = 14; RR, RW, RH = .30, .034, .03   # the ring: a flat brass band, tilted
ringv = []
for i in range(NR2):
    a = 6.2832 * i / NR2; ringv.append([P.vert(KC + RM @ Vector(((RR + dr) * math.cos(a), (RR + dr) * math.sin(a), dz)), .25 + .5 * (dz < 0)) for dr, dz in ((-RW / 2, RH / 2), (RW / 2, RH / 2), (RW / 2, -RH / 2), (-RW / 2, -RH / 2))])
for i in range(NR2):
    A, B = ringv[i], ringv[(i + 1) % NR2]
    for j in range(4): P.face((A[j], A[(j + 1) % 4], B[(j + 1) % 4], B[j]), 'BRASS')
NEW.append(P.build())

# ---------- one mesh, every face flat (the faceted look), export
bpy.ops.object.select_all(action='DESELECT'); allm = [o for o in bpy.data.objects if o.type == 'MESH']; body = OB['Body']
with bpy.context.temp_override(active_object=body, selected_editable_objects=allm, selected_objects=allm, object=body): bpy.ops.object.join()
body.name = 'Arcanist_Body'; body.data.name = 'Arcanist_Body'; arm.name = 'Rig_Medium'
if os.environ.get('SMOOTH') != '1':
    if 'custom_normal' in body.data.attributes: body.data.attributes.remove(body.data.attributes['custom_normal'])
    for p in body.data.polygons: p.use_smooth = False
for im in list(bpy.data.images):
    if im not in (IMG, EMI): bpy.data.images.remove(im)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_skins=True, export_yup=True, export_image_format='AUTO')
print('saved', OUT, 'tris', sum(len(p.vertices) - 2 for p in body.data.polygons), 'verts', len(body.data.vertices))
