"""Geometry helpers shared by the two Blender entry points. Z up, camera from -Y."""
import bpy, bmesh, math, random, os, sys
from math import sin, cos, pi, radians, sqrt
from mathutils import Vector as V, Matrix, Euler
from functools import lru_cache
from collections import defaultdict

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
R = random.Random(12380)
u = R.uniform
choose = R.choice
tau = 2*pi
batches = defaultdict(lambda: ([], []))
materials = {}

def rgb(hexcode):
    return tuple((c / 12.92 if c <= .04045 else ((c+.055)/1.055)**2.4)
                 for c in (int(hexcode[i:i+2],16)/255 for i in (0,2,4)))

def mat(name, color, metal=0., rough=.72, light=0.):
    m = bpy.data.materials.new(name)
    materials[name]=m
    m.use_nodes=True
    m.diffuse_color=(*rgb(color),1)
    m.roughness=rough
    m.metallic=metal
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=m.diffuse_color
    p.inputs["Roughness"].default_value=rough
    p.inputs["Metallic"].default_value=metal
    p.inputs["Specular IOR Level"].default_value=.24
    p.inputs["Emission Color"].default_value=m.diffuse_color
    p.inputs["Emission Strength"].default_value=light
    return m

def palette(**pairs):
    for k,c in pairs.items(): mat(k,c)

def geo(key, vs, fs):
    v,f=batches[key]
    n=len(v)
    v.extend(vs)
    f.extend(tuple(n+i for i in face) for face in fs)

def flush(name, origin=(0,0,0), smooth=False):
    vs,fs,indices,mats=[],[],[],[]
    for k,(v,f) in batches.items():
        if not f: continue
        indices.extend([len(mats)]*len(f))
        mats.append(materials[k])
        n=len(vs)
        vs.extend(v)
        fs.extend(tuple(n+i for i in face) for face in f)
    if not fs: return None
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vs,[],fs)
    for m in mats: mesh.materials.append(m)
    mesh.polygons.foreach_set("material_index",indices)
    if smooth: mesh.polygons.foreach_set("use_smooth", [True]*len(fs))
    mesh.transform(Matrix.Translation(-V(origin)))
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location=origin
    batches.clear()
    return obj

@lru_cache(None)
def template(kind,n=0,bevel=0):
    b=bmesh.new()
    if kind=='ico': bmesh.ops.create_icosphere(b,subdivisions=n,radius=1)
    elif kind=='box': bmesh.ops.create_cube(b,size=2)
    elif kind=='orb': bmesh.ops.create_uvsphere(b,u_segments=n,v_segments=n//2,radius=1)
    if bevel:
        bmesh.ops.bevel(b,geom=list(b.edges),offset=bevel,segments=2,affect='EDGES')
    b.verts.index_update()
    result=[v.co.copy() for v in b.verts], [tuple(v.index for v in f.verts) for f in b.faces]
    b.free()
    return result

def place(k,shape,p,scale,rot):
    v,f=shape
    m=Euler(rot).to_matrix() if isinstance(rot,tuple) else rot
    t=m @ Matrix.Diagonal(V(scale))
    c=V(p)
    geo(k,(c+t@a for a in v),f)

def ico(k,p,scale,n=1,rot=(0,0,0)):
    place(k,template('ico',n),p,scale,rot)

def orb(k,p,scale,n=16,rot=(0,0,0)):
    place(k,template('orb',n),p,scale,rot)

def box(k,p,size,bevel=.14,rot=(0,0,0)):
    place(k,template('box',0,bevel),p,V(size)*.5,rot)

def along(d):
    return V(d).to_track_quat('Z','Y').to_matrix()

def beam(k,a,b,width,depth=None,bevel=.1):
    a,b=V(a),V(b)
    box(k,(a+b)/2,(width,depth or width,(a-b).length),bevel,along(b-a))

def tube(k,a,b,r,s=None,n=8):
    a,b=V(a),V(b)
    if s is None: s=r
    m=along(b-a)
    ring=[m@V((cos(tau*i/n),sin(tau*i/n),0)) for i in range(n)]
    geo(k,[a+p*r for p in ring]+[b+p*s for p in ring],
        [tuple(reversed(range(n))),tuple(range(n,n*2))]+
        [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])

def hoop(k,p,r,w,rot=(0,0,0),n=40,m=6):
    t=Euler(rot).to_matrix()
    v=[]
    f=[]
    for i in range(n):
        for j in range(m):
            a,b=tau*i/n,tau*j/m
            v.append(V(p)+t@V((cos(a)*(r+w*cos(b)),sin(a)*(r+w*cos(b)),w*sin(b))))
            x,y=(i+1)%n,(j+1)%m
            f.append((i*m+j,x*m+j,x*m+y,i*m+y))
    geo(k,v,f)

def slab(k,outline,z0,z1,bevel=0):
    b=bmesh.new()
    low=[b.verts.new((x,y,z0)) for x,y in outline]
    high=[b.verts.new((x,y,z1)) for x,y in outline]
    b.faces.new(low[::-1])
    b.faces.new(high)
    for i in range(len(low)): b.faces.new((low[i-1],low[i],high[i],high[i-1]))
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
    if bevel: bmesh.ops.bevel(b,geom=list(b.edges),offset=bevel,segments=2,affect='EDGES')
    b.verts.index_update()
    geo(k,[v.co.copy() for v in b.verts],[tuple(v.index for v in f.verts) for f in b.faces])
    b.free()

def studio(width,h,scale,angle=43,target=(0,0,0),samples=8):
    scene.render.engine='CYCLES'
    scene.cycles.use_denoising=False
    scene.cycles.samples=samples
    scene.cycles.use_adaptive_sampling=False
    scene.cycles.max_bounces=2
    scene.cycles.diffuse_bounces=1
    scene.cycles.glossy_bounces=1
    scene.cycles.sample_clamp_indirect=3
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.render.resolution_x=width
    scene.render.resolution_y=h
    scene.render.resolution_percentage=100
    scene.render.image_settings.color_mode='RGB'
    cam=bpy.data.cameras.new("Ortho")
    cam.type='ORTHO'
    cam.ortho_scale=scale
    c=bpy.data.objects.new("Lens",cam)
    scene.collection.objects.link(c)
    c.location=V(target)+V((0,-cos(radians(angle)),sin(radians(angle))))*50
    c.rotation_euler=(radians(90-angle),0,0)
    scene.camera=c
    scene.world=bpy.data.worlds.new('Lavender sky')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.54,.71,1.,1.)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=1.15
    sun=bpy.data.lights.new("Afternoon",'SUN')
    sun.angle=.105
    sun.energy=5.3
    sun.color=(1.,.885,.63)
    lamp=bpy.data.objects.new("Sun",sun)
    scene.collection.objects.link(lamp)
    lamp.rotation_euler=V((.78,-.42,-1)).to_track_quat('-Z','Y').to_euler()

def render(path):
    scene.render.filepath=path
    bpy.ops.render.render(write_still=True)
