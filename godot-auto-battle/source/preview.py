"""Offline Cycles previews reconstructed from the actual Godot smoke-test frames.
No UI. The GL renderer, shadow treatment and shader water are not simulated.
Usage: blender -b -P source/preview.py -- /tmp/snapshots 1600 16 deploy fight291
"""
import json, os, sys, math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shapes import *
args=sys.argv[sys.argv.index('--')+1:]
folder=args[0]
width=int(args[1])
samples=int(args[2])
shots=args[3:]
import garden
from knights import make_knight, houses, roles

# Y-up to Z-up. Mesh vertices in the .glb also have a local axis conversion.
basis = Matrix.Rotation(math.pi/2,4,'X')
cache={}
def pose_actors(data):
    actors=[]
    for u in data['actors']:
        key=(u['team'],u['role'])
        if key not in cache:
            group=make_knight(houses[key[0]],roles[key[1]])
            cache[key]={o.name.split('.')[0]:o.data for o in group}
            for o in group: bpy.data.objects.remove(o,do_unlink=True)
        for name,rows in u['pose'].items():
            obj=bpy.data.objects.new(name,cache[key][name])
            scene.collection.objects.link(obj)
            obj.matrix_world=basis@Matrix(rows+[[0,0,0,1]])@basis.inverted()
            actors.append(obj)
    return actors

def emissive(c):
    if c in materials: return
    m=mat(c,c[:6])
    n=m.node_tree.nodes
    link=m.node_tree.links.new
    light=n.new('ShaderNodeEmission')
    light.inputs[0].default_value=(*rgb(c[:6]),1.)
    light.inputs[1].default_value=2.15
    mix=n.new('ShaderNodeMixShader')
    mix.inputs[0].default_value=int(c[6:8],16)/255
    link(n.new("ShaderNodeBsdfTransparent").outputs[0],mix.inputs[1])
    link(light.outputs[0],mix.inputs[2])
    link(mix.outputs[0],n['Material Output'].inputs[0])

def add_effects(data):
    w,h=data['view']
    unit=data['width']/w
    bpy.context.view_layer.update()
    lens=scene.camera.matrix_world
    def pos(x,y):
        return lens@V(((x-w*.5)*unit,(h*.5-y)*unit,-10+order*.002))
    for order,(points,color,radius) in enumerate(data['strokes']):
        emissive(color)
        if radius<0:
            x,y=points
            geo(color,[pos(x-radius*cos(tau*i/14),y-radius*sin(tau*i/14)) for i in range(14)],[tuple(range(14))])
        else:
            pts=[V(p) for p in points]
            for a,b in zip(pts[:-1],pts[1:]):
                d=(a-b).normalized().orthogonal()*radius*.5
                geo(color,[pos(*(a-d)),pos(*(a+d)),pos(*(b+d)),pos(*(b-d))],[(0,1,2,3)])
    obj=flush("Godot • projected particles")
    obj.visible_shadow=False
    obj.visible_diffuse=False
    obj.visible_glossy=False
    return obj

for name in shots:
    with open(os.path.join(folder,name+'.json')) as file: frame=json.load(file)
    x,z=frame['center']
    w,h=frame['view']
    studio(width,round(width*h/w),frame['width'],target=(x,-z,0),samples=samples)
    yaw=Matrix.Rotation(frame.get('orbit',0),3,'Z')
    center=V((x,-z,0))
    scene.camera.location=center+yaw@(scene.camera.location-center)
    scene.camera.rotation_euler.z=frame.get('orbit',0)
    bodies=pose_actors(frame)
    bodies.append(add_effects(frame))
    render(os.path.join(folder,name+'.png'))
    for ob in bodies: bpy.data.objects.remove(ob,do_unlink=True)
    for ob in list(scene.objects):
        if ob.type in ['LIGHT','CAMERA']: bpy.data.objects.remove(ob,do_unlink=True)
