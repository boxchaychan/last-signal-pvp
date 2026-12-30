"""Build the entire miniature set, then bake the fixed orthographic view with Cycles."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shapes import *

palette(soil='594442', bark='593338', bark2='965039', wood='aa5531', cedar='ce7940',
        grain='ebac56', rock='697d84', rock2='495570', rock3='908e93', stone='b8af9b',
        trim='f9db9b', ivory='faf0cc', step='c8bd92', inlay='eab458', slate='344561',
        gold='ee9132', teal='1d7777', moss='539631', spring='9ac537', lime='d5e638',
        pine='10574d', jade='14805a', grass='71b536',leaf='40a448', apple='94cd3e',
        blush='fc83a0',rose='e93c69',peach='ffb091', plum='ad264c',lilac='be68ff',
        violet='834ae4',petal='ffdaea',sun='ffba1c',heart='f86815', snow='fff6c7',
        deep='11455b',pad='90c933',deepmoss='287050',pool='22b9be',fall='68edf1',
        foam='e0ffff', sky='65c9ec')
mat('glint','ffcb60',.34,.32,.32)
mat('lantern','ffaf35',0,.4,3.8)
mat('crystal','84fefe',.18,.21,1.1)
mat('prism','1fe5ed',.22,.18,.32)
mat('seam','48e9dc',.16,.35,.35)
mat('crest','fff5b1',.1,.4,3.5)
mat('aqua','c6ffff',0,.4,.9)

def fleck(name,values,scale,bump,dist,rough=.78):
    m=mat(name,'ffffff',0,rough)
    nd=m.node_tree.nodes
    link=m.node_tree.links.new
    p=nd.get('Principled BSDF')
    tex=nd.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value=scale
    tex.inputs['Detail'].default_value=3.5
    tex.inputs['Roughness'].default_value=.64
    coord=nd.new('ShaderNodeTexCoord').outputs['Object']
    link(coord,tex.inputs['Vector'])
    ramp=nd.new('ShaderNodeValToRGB')
    r=ramp.color_ramp
    r.elements.remove(r.elements[1])
    for i,(loc,c) in enumerate(values):
        e=r.elements[0] if i==0 else r.elements.new(loc)
        e.position=loc
        e.color=(*rgb(c),1.)
    link(tex.outputs['Fac'],ramp.inputs['Fac'])
    link(ramp.outputs[0],p.inputs['Base Color'])
    if name=='river':
        link(ramp.outputs[0],p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value=.34
    nt=nd.new('ShaderNodeTexNoise')
    nt.inputs['Scale'].default_value=bump
    nt.inputs['Detail'].default_value=2.4
    link(coord,nt.inputs['Vector'])
    bm=nd.new('ShaderNodeBump')
    bm.inputs['Distance'].default_value=dist
    bm.inputs['Strength'].default_value=.5
    link(nt.outputs['Fac'],bm.inputs['Height'])
    link(bm.outputs[0],p.inputs['Normal'])

fleck('lawn',[(.25,'408d4b'),(.43,'78b83c'),(.6,'a5ce4c'),(.78,'cedb52')],.41,22,.009)
fleck('river',[(.22,'09528a'),(.48,'0ba9b8'),(.65,'0de0d7'),(.77,'8effef')],.45,3.1,.035,.21)
fleck('aged',[(.2,'a4a298'),(.73,'edd194')],2.1,9,.026)
fleck('path',[(.23,'95ad52'),(.63,'cfc378'),(.8,'f7e0a6')],1.5,11,.022)
fleck('bank',[(.23,'186337'),(.7,'91c425')],1.4,11,.035)
def rad(a):
    return V((cos(a),sin(a),0))
def bank_point(a):
    ca,sa=cos(a),sin(a)
    return (11.45*math.copysign(abs(ca)**.67,ca)+.17*sin(a*12),
            6.68*math.copysign(abs(sa)**.67,sa)+.14*sin(a*8))
outline=[bank_point(i*tau/128) for i in range(128)]
slab('soil',outline,-2,-.085,.08)
slab('lawn',outline,-.28,0,.13)
box('river',(0,0,-.83),(58,58,.3),0)

def boulder(x,y,z,r,top=True):
    a=u(0,6.28)
    l=u(.68,1.2)*r
    h=u(.54,.98)*r
    k=choose(['rock','rock','rock2','rock3'])
    rot=(u(-.25,.25),u(-.19,.19),a)
    if r>.45 and R.random()<.67:
        box(k,(x,y,z),(1.82*r,1.74*l,h*1.98),.44,rot)
        if top: box('bank',(x,y,z+h*.8),(1.91*r,1.86*l,h*.73),.56,rot)
    else:
        ico(k,(x,y,z),(r,l,h),1,rot)
        if top: ico('bank',(x,y,z+h*.52),(r,l,.63*h),2,rot)

for i in range(172):
    a=i*tau/172
    x,y=bank_point(a)
    boulder(x,y,-.48,u(.35,.72),i%5!=0)
    if i%3==0: boulder(x*1.066,y*1.076,-.61,u(.19,.46),False)

def paving(x,y,r,z=.014,k='aged'):
    a0=u(0,tau)
    pts=[(x+r*u(.79,1.12)*cos(a0+tau*i/7),y+r*u(.6,.81)*sin(a0+tau*i/7)) for i in range(7)]
    slab(k,pts,z-.13,z,.036)

def ring(radius,width,n,k,h=.016):
    for i in range(n):
        a=tau*i/n
        b=a+tau/n-.009
        z=u(-.004,.005)+h
        d=u(-.01,.025)
        pts=[(s*cos(t),s*sin(t)) for s,t in [(radius-width+d,a),(radius,a),(radius,(a+b)/2),(radius,b),(radius-width,b),(radius-width,(a+b)/2)]]
        slab(k,pts,z-.09,z,.017)
for i in range(195):
    x,y=u(-10.6,10.6),u(-5.6,5.6)
    if abs(x)**3/1100+abs(y)**3/220<1 and (abs(x)<1.4 or abs(y)<.98 or abs(y)>4.6):
        paving(x,y,u(.16,.54),u(-.007,.014),'path')
ring(4.64,.26,54,'path')
ring(4.28,.07,54,'path')
ring(2.72,.12,42,'path')
ring(2.48,.28,36,'path')
ring(1.09,.16,24,'aged',.022)
tube('path',(0,0,-.2),(0,0,.016),.99,n=32)
for i in range(8):
    a=tau*i/8
    for radius,length,width in [(0,.89 if i%2==0 else .61,.15),(1.19,.83,.2),(3.01,.95,.22)]:
        pts=[((radius+d)*cos(a)-w*sin(a),(radius+d)*sin(a)+w*cos(a)) for d,w in [(0,0),(length*.4,width),(length,0),(length*.4,-width)]]
        slab('aged' if radius<2 else 'path',pts,-.06,.03,.014)
    box('aged',(4.48*cos(a),4.48*sin(a),.012),(.62,.62,.056),.1,(0,0,a+pi/4))
    box('inlay',(4.48*cos(a),4.48*sin(a),.044),(.34,.34,.04),.1,(0,0,a+pi/4))
flush("Isle • sun dial")

def blade(k,p,h,w,angle,lean):
    radial=rad(angle)
    side=rad(angle+pi/2)*w
    p=V(p)
    center=p+V((0,0,h*.5))+radial*lean*.35
    tip=p+V((0,0,h))+radial*lean
    geo(k,[p,center+side,tip,center-side,center+V((0,0,w*.44))],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)])

def tuft(x,y,z,r,count=11):
    for _ in range(count):
        a=u(0,tau)
        blade(choose(['apple','grass','jade','moss','lime']),V((x,y,z))+rad(a)*u(0,r*.35),u(.4,1.23)*r,.16*r,a,r*u(.2,.85))

def bloom(x,y,z,r,c):
    a0=u(0,tau)
    for i in range(5):
        a=tau*i/5+a0
        ico(c,(x+.56*r*cos(a),y+.56*r*sin(a),z),(r*.59,r*.4,r*.31),1,(0,-.24,a))
    ico('sun' if c!='sun' else 'heart',(x,y,z+.12*r),(r*.47,r*.47,r*.44))

def flowers(x,y,z,r,count=20):
    c=choose([['sun','snow'],['rose','blush'],['lilac','violet'],['snow','snow']])
    for i in range(count):
        a=u(0,tau)
        s=r*sqrt(R.random())
        px,py=x+cos(a)*s,y+sin(a)*s*.76
        f=u(.06,.15)
        h=z+u(.12,.27)+.12*(r-s)
        blade('pine',(px,py,z-.12),h-z+.13,.043,a,.026)
        bloom(px,py,h,f,choose(c))
    for i in range(count//3):
        tuft(x+u(-r,r),y+u(-r*.6,r*.6),z-.02,u(.14,.31),6)

for i in range(1850):
    x,y=u(-11.4,11.4),u(-6.4,6.4)
    if (abs(x)/11.45)**3+(abs(y)/6.67)**3>.96: continue
    if abs(sqrt(x*x+y*y)-4.5)<.25 or x*x+y*y<7: continue
    edge=abs(y)>4.8 or abs(x)>9.3
    if edge or R.random()<.34:
        h=u(.08,.24) if edge else u(.045,.115)
        tuft(x,y,-.018,h,5)
        if R.random()<.27:
            bloom(x,y,h*.52,h*.53,choose(['snow','sun','snow','blush']))
for i in range(57):
    x,y=bank_point(u(0,tau))
    if abs(x)>1.74:
        flowers(x*.9,y*.9,.012,u(.38,.86),R.randint(12,24))
flush("Meadow • oxeye, lupine and wild rose")

def crown(x,y,z,r,pink=False,dark=False):
    tones=(['plum','rose','blush','peach','petal'] if pink else
           (['pine','deepmoss','jade','leaf','spring'] if dark else ['deepmoss','leaf','grass','apple','lime']))
    ico(tones[1],(x,y,z),(r,r*.9,r*.81),2)
    for j in range(23):
        a=tau*j/23
        h=u(-.45,.84)
        d=sqrt(1-h*h)*u(.64,.88)*r
        p=V((x+d*cos(a),y+d*sin(a),z+h*r*.82))
        size=r*u(.31,.62)
        i=min(3,max(0,int(h*2+1.47+u(-.56,.65))))
        ico(tones[i],p,(size,size*.89,size*.78),2,(u(-.4,.4),0,a))
        for t in range(14):
            b=u(0,tau)
            q=p+rad(b)*size*u(.37,1.05)+V((0,0,size*u(.35,.81)))
            blade(tones[min(4,i+choose([0,1,1,2]))],q,r*u(.055,.17),r*.068,b,r*u(.115,.26))

def tree(x,y,z,s,pink=False):
    p=V((x,y,z))
    q=p+V((-.26,.12,2.32))*s
    tube('bark',p-V((0,0,.56)),q,.53*s,.27*s,9)
    for i in range(7):
        tube('bark',p+V((0,0,.78*s)),p+rad(i*tau/7)*s,.32*s,.081*s,6)
    for i in range(6):
        a=i*tau/5
        base=p.lerp(q,u(.47,.95))
        elbow=q+rad(a)*s*u(.61,1.14)+V((0,0,s*u(-.23,.45)))
        tip=elbow+rad(a)*s*.6+V((0,0,s*u(.54,1.1)))
        if i==5: tip=q+V((0,0,1.8*s))
        tube('bark',base,elbow,.23*s,.17*s)
        tube('bark',elbow,tip,.17*s,.066*s)
        crown(*tip,u(1.02,1.49)*s,pink,i%2==0)
    if pink:
        for i in range(90):
            a=u(0,tau)
            b=u(.1,3.6)*s
            ico(choose(['rose','blush','petal']),(x+b*cos(a),y+b*sin(a),z+u(.15,2.9)*s),(.06,.033,.021),1,(u(0,1),0,a))

for s in (-1,1):
    for i in range(22):
        x,y=s*u(14.94,20),u(-15,16)
        boulder(x,y,u(-.6,.15),u(1.15,2.32))
        crown(x,y,.8,u(1.1,2),dark=True)
    for i in range(14):
        x,y=s*u(2.6,18),-u(11.65,17)
        boulder(x,y,-.42,1.63)
        crown(x,y,.56,u(.68,1.55),False,True)
        flowers(x,y,1.,.83)
    for x,y,z,h,pink in [(11.93,3.66,.25,.89,s==-1),(15.28,-3,.4,.96,False),
                         (14.36,-10.93,.36,1.18,s==1),(9.38,-15.4,.32,1.12,False),
                         (8.28,9,1.72,1.16,s==1),(16,6,2,1.64,False)]:
        boulder(x*s,y,z-.78,1.62)
        tree(x*s,y,z,h,pink)
    for i in range(11):
        x,y=bank_point((0 if s==1 else pi)+u(-.94,.94))
        crown(x*1.034,y,.21,u(.47,.95),False,True)
        flowers(x*.95,y-.36,.03,.67)
    flush('Woodland '+str(s))

# Cascades, headland and the floating sun gate
for i in range(-12,13):
    x=i*1.54
    h=u(2.32,3.63)
    box('rock2',(x,12.36,h-2.76),(2.45,5.4,5.6),.26)
    boulder(x,11.4,h-.43,1.92)
    crown(x,13.5,h+1,u(1.,2.),False,True)
    if abs(x)<2.4 or abs(x)>6.2:
        boulder(x,9.23,-.61 if abs(x)<2.1 else .15,u(1.34,2.05))
        boulder(x,8,.05,u(.61,.94))
for s in (-1,1):
    x=s*4.7
    box('pool',(x,10.4,3.32),(3.09,3.4,.37),.25)
    for sign in (-1,1):
        for i in range(4):
            boulder(x+sign*u(1.59,2.15),8.75+i*.24,i*.9,u(.83,1.33))
    for i in range(6):
        xx=x-1.25+.5*i
        beam('sky',(xx,8.97,3.5),(xx,7.78,-.63),.61,.67)
    for i in range(42):
        xx=x-1.49+i*.072
        y=8.68+u(-.14,.14)
        z=u(3.33,3.56)
        a=(xx,y+.36,z)
        b=(xx,y-.28,z-.26)
        c=(xx,y-.92,-.6)
        k=choose(['pool','sky','fall','fall','seam'])
        beam(k,a,b,.13,.31)
        beam(k,b,c,.13,.3)
        f=u(.02,.88)
        beam('aqua',V(b).lerp(V(c),f)-V((0,.16,0)),V(b).lerp(V(c),f+u(.06,.18))-V((0,.16,0)),.042,.05)
    for i in range(63):
        r=u(.06,.37)
        ico(choose(['foam','aqua','fall']),(x+u(-1.68,1.68),u(7.14,7.99),u(-.62,-.21)),(r,r,r*.93),2)
    for i in range(34):
        ico('aqua',(u(-1.52,1.52)+x,u(7.32,7.77),u(-.32,.62)),(.044,.044,.06))

for i in range(7):
    box('aged',(0,5.8+i*.36,i*.15-.15),(4.57-.17*i,.95,.43),.18)
for k,z,w in [('slate',.6,2.29),('aged',.94,2.18),('gold',1.12,1.92),('ivory',1.26,1.75)]:
    tube(k,(0,8.53,z-.4),(0,8.53,z),w,n=12)
for s in (-1,1):
    x=s*2.09
    for i in range(5):
        box('aged',(x,8.52,.65+.63*i),(.77,.81,.62),.17)
    for z,w,k in [(.91,1.08,'rock'),(1.23,.99,'trim'),(1.53,.84,'gold'),(3.08,.93,'gold'),(3.27,1.06,'trim'),(3.53,1.13,'aged')]:
        box(k,(x,8.52,z),(w,w,.24),.15)
    box('gold',(x,8.078,2.28),(.13,.07,1.57))
    ico('crystal',(x,8.03,2.43),(.19,.13,.33))
    for i in range(4):
        a=.18+i*.335
        box('aged',(s*2.06*cos(a),8.52,3.53+2.06*sin(a)),(.65,.76,.71),.18,(0,s*a,0))
    for i in range(16):
        a=u(.04,1.43)
        crown(s*2.27*cos(a),8.56,3.54+2.31*sin(a),u(.1,.34),False,True)
    for j in range(5):
        y=5.87+j*.39
        boulder(s*u(1.97,2.68),y,.15+j*.14,u(.31,.55))
        flowers(s*2.23,y,.24+.16*j,.54,14)

box('trim',(0,8.53,5.56),(.94,1.07,.81),.23,(0,pi/4,0))
hoop('gold',(0,8.12,3.42),1.7,.067,(pi/2,0,0),64)
hoop('glint',(0,8.11,3.42),1.32,.046,(pi/2,0,0),64)
hoop('lantern',(0,8.11,3.42),.72,.043,(pi/2,0,0))
for i in range(16):
    a=i*tau/16
    box('glint',(cos(a)*1.32,8.1,3.42+sin(a)*1.32),(.58 if i%2==0 else .22,.08,.09),.2,(0,-a,0))
    ico('crest',(cos(a)*1.7,8.11,3.42+sin(a)*1.7),(.088,.09,.1))
for s in (-1,1):
    tube('crystal' if s>0 else 'prism',(0,8.13,3.44),(0,8.13,3.44+s*.96),.47,.008,5)
flush("The Solstice Gate")

def lamp(x,y,z,s=1):
    for k,h,sx,sz in [('slate',.15,.84,.33),('aged',.37,.64,.18),('slate',.59,.45,.36),('glint',.8,.78,.12),('lantern',1.08,.49,.52),('slate',1.36,.79,.13)]:
        box(k,(x,y,z+h*s),(s*sx,s*sx,s*sz),.17)
    for a in range(4):
        box('gold',(x+cos(a*pi/2+pi/4)*.32*s,y+sin(a*pi/2+pi/4)*.32*s,z+1.1*s),(.07*s,.07*s,.61*s))
    tube('teal',(x,y,z+1.42*s),(x,y,z+1.8*s),.57*s,.1*s,4)
    ico('glint',(x,y,z+1.84*s),(.13*s,.13*s,.22*s),2)

for i in range(18):
    y=-6.32-i*.364
    z=-.03+.52*sin(i*pi/17)
    box(choose(['wood','cedar']),(0,y,z),(3.22,.35,.19),.18)
    for s in (-1,1):
        box('grain',(s*1.31,y,z+.096),(.073,.08,.04))
        if i%4==0:
            box('bark2',(s*1.43,y,z-.06),(.27,.28,1.92))
            box('glint',(s*1.43,y,z+.84),(.38,.38,.24))
        if i:
            prev=-.03+.52*sin((i-1)*pi/17)
            for d in (.4,.74):
                beam('wood',(s*1.43,y,z+d),(s*1.43,y+.37,prev+d),.14,.135)
for s in (-1,1):
    for x,y,z,r in [(1.93,-6.23,0,.81),(9.26,4.08,.02,1.12),(9.88,-3.52,.02,.95),(2.43,6.72,.76,.74),(2,-11.95,.26,1.06)]:
        lamp(x*s,y,z,r)
    for x,y,z in [(7,-6.19,-.25),(11.1,.12,.23),(7.36,6.26,.4),(4.48,-11.28,.17)]:
        for i in range(7):
            a=i*tau/7
            p=V((x*s,y,z))+rad(a)*u(.17,.55)
            tip=p+rad(a)*u(.12,.48)+V((0,0,u(.39,1.51)))
            q=p.lerp(tip,.72)
            r=u(.1,.26)
            tube('prism',p,q,r*.8,r,5)
            tube('crystal',q,tip,r,.001,5)
    for i in range(33):
        x,y=u(2.04,12.6)*s,u(-10.91,-7.24)
        r=u(.12,.42)
        tube(choose(['pad','leaf','jade']),(x,y,-.71),(x,y,-.592),r,n=11)
        if i%5==0: bloom(x,y,-.51,r*.7,'blush')
    for i in range(210):
        x,y=u(1.83,13.44)*s,u(-11.85,8)
        if y< -6.63 or x*s>10.91:
            ico(choose(['seam','aqua','pool']),(x,y,-.662),(u(.06,.33),.028,.012))
flush('Crossing • lights and water lilies')


for i in range(22):
    box('aged',(0,-12.59-i*.44,.05+i*.075),(3.58+i*.085,.58,.48),.13)
for s in (-1,1):
    for i in range(25):
        x=s*u(2.24,6.5)
        y=u(-18,-12.1)
        boulder(x,y,.14,1.2)
        flowers(x,y,1.1,.77,15)
    for i in range(9):
        x=s*u(1.86,2.58)
        z=u(3.12,4.5)
        for j in range(R.randint(5,17)):
            f=.105*j
            p=V((x+.076*sin(f*4),8-u(.02,.23),z-f))
            blade(choose(['apple','leaf','moss','jade']),p,-.23,.08,u(0,tau),.17)
    for i in range(52):
        x=s*u(11.78,14.91)
        y=u(-8,7.6)
        r=u(.13,.49)
        tube(choose(['leaf','deepmoss','jade']),(x,y,-.71),(x,y,-.592),r,n=10)
        if i%5==0: bloom(x,y,-.51,r*.7,'rose')
    for x,y in [(8.96,-5.05),(10.43,.3),(7.96,5.29),(2.29,-6),(7,-6),(5.37,5.71)]:
        for i in range(6):
            q=V((x*s+u(-.55,.55),y+u(-.51,.51),.05))
            for j in range(13):
                blade(choose(['jade','apple','leaf','deepmoss']),q,u(.12,.63),.082,u(0,tau),u(.12,.51))
        flowers(x*s,y,.23,.63)
    for i in range(200):
        x=s*u(5.82,10.1)
        y=u(-4.65,4.65)
        if R.random()<.4:
            ico(choose(['rose','blush','petal']),(x,y,.032),(.071,.032,.011),1,(0,0,u(0,6)))
    for i in range(3):
        x=s*(12.45+i*1.42)
        y=-4.53-i*.8
        boulder(x,y,-.42,.96)
        h=u(2.6,4.74)
        tube('bark',(x,y,0),(x,y,h),.18,.048)
        for j in range(5):
            p=V((x,y,h*(.16+.164*j)))
            k=['pine','deepmoss','jade','leaf','spring'][j]
            tube(k,p,p+V((0,0,h*.46)),(1.27-.16*j),.007,9)
            for a in range(13):
                tube(k,p+rad(a*2.4)*(1.01-.116*j),p+V((0,0,h*.36)),.29,.024,6)
flush("Ferns • ivy and cedars")

palette(azure='1458ca', crimson='d31847')
for sign,cloth in [(-1,'azure'),(1,'crimson')]:
    x=sign*7.36
    y=6.17
    box('aged',(x,y,.18),(.78,.79,.67),.2)
    tube('slate',(x,y,.35),(x,y,3.76),.088)
    ico('glint',(x,y,3.78),(.16,.16,.31))
    beam('gold',(x-.78,y,3.44),(x+.78,y,3.44),.1)
    for i in range(12):
        d=(i-5.5)*.096
        f=y-.16+.064*sin(i*.79)
        v=1.23+abs(d)*.72
        box(cloth,(x+d,f,(v+3.44)*.5),(.108,.063,3.44-v),.04)
        for z in (v+.09,3.19):
            box('glint',(x+d,f-.04,z),(.105,.043,.076),0)
    box('glint',(x,y-.34,2.54),(.42,.068,.42),.1,(0,pi/4,0))
    box(cloth,(x,y-.39,2.54),(.23,.07,.23),.1,(0,pi/4,0))
    box('glint',(x,y-.39,2.04),(.062,.064,.55))
flush("Pennants")

# Final view extends well beyond the edges of the gameplay camera for panning.
if __name__=="__main__":
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    w=int(args[0]) if args else 3456
    studio(w,round(w*2/3),36,samples=int(args[1]) if len(args)>1 else 48)
    if '--save' in args: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'source','Garden.blend'))
    dest=args[2] if len(args)>2 else os.path.join(root,'models','garden.webp')
    if dest.endswith('.webp'):
        scene.render.image_settings.file_format='WEBP'
        scene.render.image_settings.quality=96
    render(dest)
