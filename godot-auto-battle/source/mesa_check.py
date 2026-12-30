"""Diagnostic rasterizer, *not* the Godot display driver.
Uses the shader functions directly, plus geometry and poses from a smoke capture.
"""
import ctypes as C, numpy as np, struct, os, sys, json, math, time
from pathlib import Path
from math import sin, cos, radians
directory=Path(os.environ.get('MOSSCAP','/tmp/mossfall'))
W=int(sys.argv[1])
H=W*9//16
S=2048
egl=C.CDLL('libEGL.so.1')
gl=C.CDLL('libGL.so.1')
P=C.c_void_p
I=C.c_int
F=C.c_float
S8=C.c_char_p
ip=C.byref
def ints(*a): return (I*len(a))(*a)
for n in ['eglGetPlatformDisplay','eglCreateContext','eglCreatePbufferSurface']: getattr(egl,n).restype=P
d=P(egl.eglGetPlatformDisplay(0x31DD,None,None))
assert egl.eglInitialize(d,None,None)
assert egl.eglBindAPI(0x30A2)
config=P()
cnt=I()
assert egl.eglChooseConfig(d,ints(0x3033,1,0x3040,8,0x3024,8,0x3023,8,0x3022,8,0x3025,24,0x3038),ip(config),1,ip(cnt)) and cnt.value
surf=P(egl.eglCreatePbufferSurface(d,config,ints(0x3057,max(S,W),0x3056,max(H,S),0x3038)))
ctx=P(egl.eglCreateContext(d,config,None,ints(0x3038)))
assert egl.eglMakeCurrent(d,surf,surf,ctx)
gl.glGetString.restype=S8
print(gl.glGetString(0x1f01),gl.glGetString(0x1f02),flush=True)
code=Path('shaders/grove.gdshader').read_text()
common=code[code.index('float hash21'):code.index('void vertex()')]
def program(vs,fs):
    p=gl.glCreateProgram()
    for k,src in [(0x8B31,vs),(0x8B30,fs)]:
        shader=gl.glCreateShader(k)
        data=S8(('#version 330 core\n'+src).encode())
        gl.glShaderSource(shader,1,ip(data),None)
        gl.glCompileShader(shader)
        ok=I()
        gl.glGetShaderiv(shader,0x8b81,ip(ok))
        if not ok:
            buf=C.create_string_buffer(4096)
            gl.glGetShaderInfoLog(shader,4096,None,buf)
            raise RuntimeError(buf.value)
        gl.glAttachShader(p,shader)
    gl.glLinkProgram(p)
    gl.glUseProgram(p)
    assert not gl.glGetError()
    return p
vsh=common+"""
layout(location=0) in vec3 position;
layout(location=1) in vec4 pigment;
out vec4 paint;
out vec3 pos;
out vec3 from_light;
uniform float seconds;
uniform mat4 view;
uniform mat4 sun;
void main(){
 paint=pigment;
 pos=sway(position,round(paint.a*255.),seconds);
 from_light=(sun*vec4(pos,1.)).xyz*.5+.5;
 gl_Position=view*vec4(pos,1.);
}
"""
shader=program(vsh,common+"""
in vec4 paint;
in vec3 pos;
in vec3 from_light;
out vec4 pixel;
uniform vec3 towards;
uniform vec3 light;
uniform float seconds;
uniform sampler2D shadow;
void main(){
 vec3 normal = normalize(cross(dFdx(pos),dFdy(pos)));
 if(dot(towards,normal)<0.) normal=-normal;
 float incidence=dot(normal,light);
 float atten=0.;
 for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++){
    float depth=texture(shadow,from_light.xy+vec2(x,y)*.00051).r;
    atten+=(from_light.z<depth+.00036+.00054*(1.-abs(incidence)))?1.:.19;
 }
 atten/=25.;
 float id=round(paint.a*255.);
 vec3 col=palette(paint.rgb,pos,id,seconds);
 vec3 lit=sky_fill(id,max(0.,normal.y))+sun_key(incidence,atten);
 if(id>100.) {
     col=pow(max(paint.rgb,vec3(0.)),vec3(.4545));
     lit+=.15;
 }
 pixel=vec4(col*lit,1.);
}
""")
shade=program(vsh,'void main(){}')
overlay=program("""
layout(location=0) in vec2 v;
layout(location=1) in vec4 z;
out vec4 color;
void main(){color=z;gl_Position=vec4(v,0.,1.);}
""","""in vec4 color;out vec4 px;void main(){px=color;}""")
file=(directory/'geometry.bin').open('rb')
def mesh():
    n,m=struct.unpack('<II',file.read(8))
    p=np.fromfile(file,'<f4',n*3).reshape(-1,3)
    c=np.fromfile(file,'<f4',n*4).reshape(-1,4)
    i=np.fromfile(file,'<u4',m)
    return p,c,i
terrain=[mesh() for _ in range(struct.unpack('<I',file.read(4))[0])]
terrain[-1][0][:,1]-=.68
print('terrain ids',np.unique(np.rint(np.concatenate([c[:,3] for p,c,i in terrain])*255)),flush=True)
pieces=['BootL','BootR','Helm','Cuirass','Cape','SwordArm','OffArm']
bodies=[{part:mesh() for part in pieces} for _ in range(12)]
print('hero sample',bodies[0]['BootR'][1][::79,:][:6])
def unit(v): return np.array(v)/np.linalg.norm(v)
light=unit([-.78,1,-.42])
def projection(d,x,center,w,h):
    y=np.cross(d,x)
    v=np.eye(4)
    v[:3,:3]=np.array([x*2/w,y*2/h,-d/39])
    v[:3,3]=-v[:3,:3]@np.array(center)
    return np.ascontiguousarray(v,dtype='f4')
sun=projection(light,unit(np.cross([0,1,0],light)),[0,0,0],48,48)
buf=ints(0,0,0)
gl.glGenBuffers(3,buf)
texture=I()
gl.glGenTextures(1,ip(texture))
gl.glBindTexture(3553,texture)
for param in [10241,10240]: gl.glTexParameteri(3553,param,9728)
def uniform(p,k): return gl.glGetUniformLocation(p,k.encode())
def array_to_buffer(target,key,a):
    gl.glBindBuffer(target,key)
    gl.glBufferData(target,a.nbytes,P(a.ctypes.data),35044)
def attrib(key,n,stride,offset):
    gl.glEnableVertexAttribArray(key)
    gl.glVertexAttribPointer(key,n,5126,0,stride,P(offset))
def draw_fx(shot):
    batch=[]
    for points,h,r in shot['strokes']:
        col=[int(h[i:i+2],16)/255 for i in (0,2,4,6)]
        if r<0:
            x,y=points
            for i in range(16):
                a=i*math.pi/8
                b=a+math.pi/8
                batch.extend([[x,y,*col],[x+r*cos(a),y+r*sin(a),*col],[x+r*cos(b),y+r*sin(b),*col]])
        else:
            for a,b in zip(points[:-1],points[1:]):
                x,y=a
                l,m=b
                d=max(.001,math.hypot(m-y,l-x))
                u=(m-y)/d*r*.5
                v=(x-l)/d*r*.5
                A,B,D,E=[x+u,y+v,*col],[x-u,y-v,*col],[l-u,m-v,*col],[l+u,m+v,*col]
                batch.extend([A,B,D,A,D,E])
    if not batch:return
    a=np.array(batch,dtype='f4')
    a[:,:2]=a[:,:2]/np.array(shot['view'])*[2,-2]+[-1,1]
    gl.glUseProgram(overlay)
    gl.glDisable(2929)
    gl.glEnable(3042)
    gl.glBlendFunc(770,771)
    array_to_buffer(34962,buf[2],a)
    attrib(0,2,24,0);attrib(1,4,24,8)
    gl.glDrawArrays(4,0,len(a))
    gl.glDisable(3042)

def render(name):
    shot=json.loads((directory/(name+'.json')).read_text())
    world=terrain.copy()
    for actor in shot['actors']:
        for key,(p,c,i) in bodies[actor['team']*6+actor['role']].items():
            M=np.array(actor['pose'][key],dtype='f4')
            world.append((p@M[:,:3].T+M[:,3],c,i))
    ix=[]
    off=0
    for p,c,i in world:
        ix.append(i+off)
        off+=len(p)
    a=np.ascontiguousarray(np.concatenate([np.column_stack([p,c]) for p,c,i in world]),dtype='f4')
    indices=np.concatenate(ix).astype('uint32')
    array_to_buffer(34962,buf[0],a)
    array_to_buffer(34963,buf[1],indices)
    attrib(0,3,28,0);attrib(1,4,28,12)
    yaw=shot['orbit']
    t=radians(43)
    d=np.array([sin(yaw)*cos(t),sin(t),cos(yaw)*cos(t)])
    right=np.array([cos(yaw),0,-sin(yaw)])
    x,z=shot['center']
    view=projection(d,right,[x,0,z],shot['width'],shot['width']*H/W)
    gl.glEnable(2929)
    gl.glFinish()
    t0=time.monotonic()
    for p,m,w,h in [(shade,sun,S,S),(shader,view,W,H)]:
        gl.glViewport(0,0,w,h)
        gl.glClear(0x4100)
        gl.glUseProgram(p)
        gl.glUniformMatrix4fv(uniform(p,'view'),1,1,P(m.ctypes.data))
        gl.glUniformMatrix4fv(uniform(p,'sun'),1,1,P(sun.ctypes.data))
        gl.glUniform1f(uniform(p,'seconds'),F(shot['clock']))
        gl.glUniform3f(uniform(p,'light'),*map(F,light))
        gl.glUniform3f(uniform(p,'towards'),*map(F,d))
        gl.glDrawElements(4,len(indices),5125,None)
        if p==shade: gl.glCopyTexImage2D(3553,0,33190,0,0,S,S,0)
    draw_fx(shot)
    gl.glFinish()
    print(name,'tris',len(indices)//3,'software pass',round((time.monotonic()-t0)*1000),'ms',gl.glGetError(),flush=True)
    out=np.empty((H,W,3),dtype='u1')
    gl.glReadPixels(0,0,W,H,6407,5121,P(out.ctypes.data))
    with open(directory/(name+'-mesa.ppm'),'wb') as img:
        img.write(('P6\n%d %d\n255\n'%(W,H)).encode())
        img.write(out[::-1].tobytes())
for name in sys.argv[2:]:render(name)
