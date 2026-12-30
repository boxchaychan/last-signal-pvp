"""Bake the garden's *meshes* for Godot. No camera image is used in 3D mode.
Run via Blender 4.3.2. Bake rough sky occlusion, keep all structural pieces,
then let Godot pack the indexed arrays as native, compressed resources.
"""
import os, sys, time, math
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import shapes as S
from mathutils.bvhtree import BVHTree
from mathutils import Vector

args = sys.argv[sys.argv.index('--')+1:]
dest = os.path.abspath(args[0])
os.makedirs(dest,exist_ok=True)
start = time.monotonic()
def log(*args):
    print(round(time.monotonic()-start,1),*args,flush=True)

# Record component boundaries so visibility filtering never cuts holes
# in a petal, blade, branch or stone.
old_geo, old_flush = S.geo, S.flush
groups, accumulating = {}, defaultdict(list)
def collect(key,vs,faces):
    before = len(S.batches[key][0])
    old_geo(key,vs,faces)
    accumulating[key].append(len(S.batches[key][0])-before)

def end(*args,**kwargs):
    obj=old_flush(*args,**kwargs)
    lengths=np.array([size for m in obj.data.materials for size in accumulating[m.name]])
    groups[obj.name]=np.repeat(np.arange(len(lengths)),lengths)
    accumulating.clear()
    return obj

S.geo=collect
S.flush=end
import garden
S.geo,S.flush=old_geo,old_flush
log('Garden generated')

# Material tags live in the alpha byte of vertex paint. Everything is opaque.
tags = {'lawn':1,'bank':2,'path':3,'aged':4,'river':5,'pool':6,'sky':6,
        'fall':6,'seam':7,'foam':7,'aqua':7,'lantern':8,'crest':8,
        'crystal':9,'prism':9,'glint':9}
for name in ['leaf','apple','grass','blush','rose','lilac','peach','jade','lime','petal','spring','moss','sun','snow','violet']:
    tags[name]=10
overrides = dict(lawn='88bf43',bank='4f922f',path='c6bd76',aged='dfc694',river='12bbcc')

def srgb(c):
    return np.where(c <= .0031308,c*12.92,1.055*c**(1/2.4)-.055)

parts=[]
offset=0
for obj in S.bpy.data.objects:
    mesh=obj.data
    mesh.calc_loop_triangles()
    pos=np.empty((len(mesh.vertices),3),np.float32)
    mesh.vertices.foreach_get('co', pos.ravel())
    tri=np.empty((len(mesh.loop_triangles),3),np.int32)
    mesh.loop_triangles.foreach_get('vertices', tri.ravel())
    slots=np.empty(len(tri),np.int32)
    mesh.loop_triangles.foreach_get('material_index',slots)
    palette=[]
    for m in mesh.materials:
        lin=S.rgb(overrides[m.name]) if m.name in overrides else m.diffuse_color[:3]
        palette.append([*srgb(np.array(lin)),tags.get(m.name,0)/255.])
    col=np.zeros((len(pos),4),np.float32)
    col[tri]=np.array(palette)[slots,None,:]
    group=groups[obj.name]
    assert len(pos)==len(group)
    parts.append((pos,col,tri,group+offset))
    offset+=group[-1]+1

pos=np.concatenate([p[0] for p in parts])
col=np.concatenate([p[1] for p in parts])
ids=np.concatenate([p[3] for p in parts])
off=np.cumsum([0]+[len(p[0]) for p in parts])
tri=np.concatenate([p[2]+off[i] for i,p in enumerate(parts)]).astype(np.int32)
tag=np.rint(col[:,3]*255).astype(np.int32)
log('Input',len(pos),'vertices',len(tri),'triangles',offset,'objects')

# Trace against the complete set before pruning. +/- 14 degrees
# protects silhouettes at both gameplay orbit stops, plus the light's view.
tree=BVHTree.FromPolygons(pos.tolist(),tri.tolist(),all_triangles=True)
view=[Vector((math.sin(a)*.73135,-math.cos(a)*.73135,.682)) for a in (-.245,0,.245)]
light=Vector((-.78,.42,1.0)).normalized()
directions=[*view,light]
keep=np.zeros(offset,bool)
size=np.bincount(ids)
keep[ids[(tag>=1)&(tag<=9)]]=True
keep[ids[(abs(pos[:,0])<9.7)&(abs(pos[:,1])<5.8)&(pos[:,2]>-.1)]]=True
keep[size>90]=True
# Tiny components entirely behind the island or buried in the forest can go.
def exposed(v):
    p=Vector(v)
    for d in directions:
        if tree.ray_cast(p+d*.006,d,16.0)[0] is None:
            return True
    return False
for i,(group,v) in enumerate(zip(ids,pos)):
    if keep[group] or v[2]<-.71: continue
    if exposed(v): keep[group]=True
mask=keep[ids[tri[:,0]]] & (tag[tri[:,0]]!=5)
mask &= np.max(pos[tri,2],axis=1)>-.71
tri=tri[mask]
log('After object culling',len(tri))

# Cull only back-facing triangles of solid, closed forms. Four- and
# five-vertex leaf cards are intentionally two-sided.
a,b,c=pos[tri[:,0]],pos[tri[:,1]],pos[tri[:,2]]
fn=np.cross(b-a,c-a)
fn/=np.maximum(1.e-10,np.linalg.norm(fn,axis=1,keepdims=True))
visibility=np.maximum.reduce([fn @ np.array(d,dtype=np.float32) for d in directions])
keep_face=(visibility>-.095) | (size[ids[tri[:,0]]]<=5)
tri=tri[keep_face]
fn=fn[keep_face]
log('After face culling',len(tri))

# Save a low-frequency sky visibility term in vertex paint. Direct shadows,
# normals, procedural water, grass and stone colors remain live in the game.
sky=[Vector((math.cos(i*2.4)*math.sqrt(1-z*z),math.sin(i*2.4)*math.sqrt(1-z*z),z))
     for i,z in enumerate([.21,.67,.95,.46,.35,.78,.6,.84])]
normals=np.zeros_like(pos)
for i in range(3): np.add.at(normals,tri[:,i],fn)
normals/=np.maximum(.00001,np.linalg.norm(normals,axis=1,keepdims=True))
def occlusion(p,n):
    origin=Vector(p)+Vector(n)*.027+Vector((0,0,.018))
    hit=0.
    for d in sky:
        t=tree.ray_cast(origin,d,.91)[3]
        if t is not None: hit+=1.-t/.91
    return 1.-.43*hit/len(sky)

for i in np.unique(tri):
    if tag[i] in (1,3,6,7,8,9): continue
    col[i,:3]*=occlusion(pos[i],normals[i])
log('Ambient occlusion complete')
# Static tiling for frustum culling, with large foundations in their own batch.
center=(pos[tri[:,0]]+pos[tri[:,1]]+pos[tri[:,2]])/3.
tile=np.digitize(center[:,0],[-6.25,6.25])+3*np.digitize(center[:,1],[-5.8,5.8])
span=np.max(np.ptp(pos[tri],axis=1),axis=1)
tile[span>6]=9
# Godot forward and winding. All coordinates stay in world space.
pos=pos[:,[0,2,1]].copy()
pos[:,2]*=-1
normals=normals[:,[0,2,1]].copy()
normals[:,2]*=-1
col=np.rint(np.clip(col,0,1)*255).astype(np.uint8)
for i in range(10):
    part=tri[tile==i][:,[0,2,1]]
    used,local=np.unique(part,return_inverse=True)
    file=os.path.join(dest,'grove_%02d.bin'%i)
    with open(file,'wb') as f:
        np.array([len(used),len(part)],'<u4').tofile(f)
        pos[used].astype('<f4').tofile(f)
        normals[used].astype('<f4').tofile(f)
        col[used].tofile(f)
        local.astype('<u4').tofile(f)
    log('Tile',i,len(used),'vertices',len(part),'triangles')
