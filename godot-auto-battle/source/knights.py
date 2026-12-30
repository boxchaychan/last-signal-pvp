"""Original rigid-part chibis. Export six roles per house with pivoted limbs."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shapes import *

roles=['warden','blade','archer','mage','sage','swift']
houses=['dawn','dusk']
palette(iron='26314d',shadow='10122c',steel='9fbdd7',shine='f9ffff',gold='ffa924',
        trim='ffe58b',leather='763b34',wood='ad612d',frost='8bfdfa',coral='ff697b',
        iris='fff7ab',jade='47ffc9',purple='a767fc',rose='ff3a72',moon='dae8ff')
for house,tones in zip(houses,[['103398','185cf3','25cbff','d8f2ff','091d49'],
                               ['701776','ec123b','ff5676','f9d6ed','341346']]):
    for k,c in zip(['base','silk','tip','enamel','under'],tones): mat(house+k,c)

# All surfaces per articulating part are batched into one draw with vertex paint.
def vertex_paint(o):
    mesh=o.data
    col=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    for poly in mesh.polygons:
        color=mesh.materials[poly.material_index].diffuse_color
        for i in poly.vertices: col.data[i].color=color
    mesh.materials.clear()
    mesh.materials.append(paint)

paint=mat("Painted enamel","ffffff",.13,.36)
vc=paint.node_tree.nodes.new("ShaderNodeVertexColor")
vc.layer_name="Tint"
paint.node_tree.links.new(vc.outputs[0],paint.node_tree.nodes.get('Principled BSDF').inputs[0])

def jewel(p,r,k):
    x,y,z=p
    ico('gold',p,(r,.65*r,1.34*r))
    ico(k,(x,y-r*.35,z+.012),(.72*r,.48*r,1.09*r))

def plume(p,s,k):
    x,y,z=p
    pts=[V(p)+V((0,b,c))*s for b,c in [(0,0),(-.03,.18),(.14,.34),(.48,.31),(.72,.11),(.87,-.13)]]
    for side in [-1,1]:
        for i in range(5):
            d=V((.047*side,0,0))
            rr=[.078,.148,.162,.143,.111,.008]
            tube(k,pts[i]+d,pts[i+1]+d,rr[i]*s,rr[i+1]*s)
            if i: orb(k,pts[i]+d,(rr[i]*s,)*3,10)
    tube('gold',(x,y,z-.09),(x,y,z+.086),.125*s)
    tube('trim',(x,y,z+.033),(x,y,z+.071),.142*s)

def sword(h,p,dir,length,width,color):
    # Central ridge and contrasting cutting edges.
    start=V(p)
    d=V(dir).normalized()
    side=V((h*.13,d.z,-d.y)).normalized()
    normal=d.cross(side).normalized()
    q=start+d*.21
    tube('leather',start-d*.21,q,.045)
    ico('gold',start-d*.24,(.073,)*3)
    for s in (-1,1):
        beam('gold',q,q+side*width*1.64*s+d*.055,.084,.075,.24)
    ico('trim',q,(.12,.104,.11))
    ico(color,q+V((h*.075,-.05,0)),(.08,.08,.08))
    tip=q+d*length
    for s in (-1,1):
        a=q+side*width*s*.56
        b=q+d*.16+side*width*s
        c=q+d*(length*.73)+side*width*s*.82
        for m in (-1,1):
            root=q+normal*m*.052
            mid=q+d*(length*.7)+normal*m*.052
            geo('shine' if s*m>0 else 'steel',[a,b,c,tip,mid,root],[(0,1,5),(1,2,4,5),(2,3,4)])
            beam(color,root+d*.138+normal*.006*m,mid,.023,.019,0)

def make_knight(house,role):
    base,silk,tip,enamel,under=[house+k for k in ['base','silk','tip','enamel','under']]
    gem='frost' if house=='dawn' else 'rose'
    edge='gold' if house=='dawn' else 'trim'
    hand=-1 if house=='dawn' else 1
    warden=role=='warden'
    objects=[]
    def part(name,pivot):
        obj=flush(name,pivot)
        vertex_paint(obj)
        objects.append(obj)
    for i in (-1,1):
        x=.158*i
        box(under,(x,0,.236),(.212,.239,.285),.39)
        box('iron',(x,-.052,.102),(.26,.402,.18),.44)
        box('steel',(x,-.117,.153),(.267,.301,.156),.42)
        box(base,(x,.0,.212),(.259,.253,.136),.34)
        box(edge,(x,-.018,.265),(.267,.263,.071),.3)
        part('BootL' if i<0 else 'BootR',(x,0,.314))
    tube(base,(0,0,.245),(0,0,.628),.365,.257,12)
    tube(edge,(0,0,.245),(0,0,.294),.369,.362,12)
    orb('iron',(0,0,.498),(.32,.253,.299))
    orb(enamel,(0,-.044,.56),(.329,.254,.228))
    tube(under,(0,0,.339),(0,0,.417),.326,.324,12)
    box('gold',(0,-.324,.376),(.174,.073,.115),.21)
    for i in (-1,1):
        beam(edge,(.255*i,-.226,.676),(0,-.32,.489),.041)
    jewel((0,-.32,.55),.087,gem)
    if role=='archer':
        tube('leather',(-.31*hand,.24,.31),(.46*hand,.45,.93),.129,.154)
        for i in range(3):
            p=V((.48*hand,.39+.081*i,.89))
            t=p+V((.252*hand,0,.213+u(-.06,.11)))
            tube('wood',p,t,.017)
            ico('trim',t,(.066,.045,.12),1,(0,.69*hand,0))
    part('Cuirass',(0,0,.44))
    for j in range(7):
        x=(j-3)*.109
        dy=.064*cos(j*pi)
        length=1.31 if role=='swift' else (.86 if role in ['mage','sage'] else .69)
        y=length+dy-.16*abs(x)
        z=.21+abs(x)*.18+dy
        if role=='swift': z+=.32
        beam(base if j%2 else silk,(x*.61,.124,.695),(x,y,z),.151,.095,.19)
        ico(edge,(x,y,z),(.089,.068,.052))
    orb(silk,(0,.03,.684),(.432,.39,.14))
    part('Cape',(0,.164,.699))
    # Helmet, recessed visor, eyes and crown.
    orb(silk,(0,.012,1.08),(.496,.46,.47),20)
    orb(base,(0,-.028,1.018),(.5,.454,.36),18)
    box(edge,(0,-.33,1.047),(.856,.39,.488),.66)
    box('shadow',(0,-.37,1.047),(.787,.38,.401),.68)
    for i in (-1,1):
        orb('iris',(i*.146,-.561,1.039),(.039,.019,.091),12)
        orb('shine',(i*.147,-.579,1.069),(.02,.012,.042),10)
        box(enamel if role in ['warden','blade'] else silk,(i*.363,-.309,.962),(.172,.325,.36),.38,(0,-i*.19,i*.2))
        tube(edge,(i*.41,0,1.014),(i*.512,0,1.014),.157,.148,12)
        tube(base,(i*.513,0,1.014),(i*.534,0,1.014),.115,.11,12)
        ico(gem,(i*.538,0,1.014),(.038,.076,.081))
        beam(edge,(i*.391,-.422,1.268),(0,-.539,1.215),.096,.089,.23)
        if role in ['warden','blade','sage']:
            for j in range(3 if role!='blade' else 2):
                q=V((i*.464,.01,1.057+j*.042))
                t=V((i*(.718-j*.036),.286,1.23+j*.149))
                tube(edge if role=='warden' or j==0 else 'shine',q,t,.107,.012,6)
    if role in ['warden','blade']:
        for i in range(11):
            a=i*pi/11
            box(edge,(0,-.456*cos(a),1.089+.468*sin(a)),(.125,.086,.158),.2,(-a,0,0))
        plume((0,.056,1.528),.88 if warden else 1.13,tip if warden else silk)
        if warden:
            box(enamel,(0,-.487,.894),(.472,.226,.18),.38)
            for i in range(-2,3): box('iron',(i*.074,-.601,.89),(.032,.023,.098),.22)
            box(edge,(0,-.562,1.14),(.079,.065,.222),.19)
    elif role=='mage':
        orb(base,(0,0,1.336),(.686,.652,.123),20)
        hoop(edge,(0,0,1.337),.647,.035,n=24)
        tube(silk,(0,0,1.363),(.038,.075,1.784),.461,.25,12)
        tube(silk,(.038,.075,1.783),(.19,.26,1.986),.253,.142,12)
        tube(base,(.19,.26,1.984),(.39,.41,1.85),.143,.018,10)
        ico('gold',(.39,.41,1.814),(.083,)*3,2)
        tube(edge,(0,0,1.414),(0,.021,1.512),.458,.413,14)
        jewel((0,-.413,1.51),.111,'purple')
    elif role=='sage':
        for i in (-1,1):
            beam('shine',(i*.404,-.277,1.249),(i*.238,-.021,1.549),.161)
            tube('shine',(i*.28,-.28,1.274),(i*.36,-.26,1.68),.131,.004)
        hoop('trim',(0,.023,1.71),.414,.041,n=28)
        box('gold',(0,-.424,1.371),(.074,.083,.29))
        box('gold',(0,-.425,1.37),(.224,.08,.079))
    elif role=='archer':
        tube(base,(0,.09,1.25),(0,.636,1.133),.31,.016)
        for j in range(2):
            a=V((hand*.263,.084,1.406))
            t=V((hand*(.49+j*.151),.28,1.89-j*.19))
            tube('trim' if j else 'shine',a,t,.095,.012,6)
            tube('gold',a,t,.019)
    else:
        for i in (-1,1):
            tube(under,(i*.266,.03,1.355),(i*.51,.139,1.751),.189,.006,5)
            tube(tip,(i*.31,-.046,1.433),(i*.49,.069,1.712),.094,.012,5)
        box(tip,(0,-.454,.903),(.68,.229,.173),.53)
    jewel((0,-.499,1.261),.085,gem)
    part('Helm',(0,0,.773))

    for h in [-1,1]:
        x=h*.389
        orb(under,(x,-.057,.531),(.138,.15,.172))
        orb(edge,(x,0,.63),(.219,.22,.17))
        orb(silk if not warden else enamel,(x,0,.677),(.224,.222,.163))
        box('iron',(h*.439,-.268,.493),(.19,.25,.21),.53)
        box(edge,(h*.441,-.176,.5),(.221,.099,.211),.35)
        p=V((h*.482,-.295,.516))
        if warden and h==hand:
            for k,dy,s in [(edge,0,1),(base,.065,.84),(silk,.094,.69)]:
                center=p+V((0,-.14-dy,.104))
                box(k,center,(.684*s,.211,.75*s),.26)
                box(k,center+V((0,.003,-.246*s)),(.481*s,.193,.482*s),.22,(0,pi/4,0))
            beam('gold',(p.x,-.661,.259),(p.x,-.661,.923),.066)
            beam('trim',(p.x-.218,-.661,.711),(p.x+.218,-.661,.711),.061)
            jewel((p.x,-.699,.697),.143,gem)
        elif role=='swift' or (role=='blade' and h==hand) or (warden and h!=hand):
            short=role=='swift'
            sword(h,p,(h*.26,-.74,1.48 if not short else .56),.64 if short else 1.19,.118 if short else .166,gem)
        elif h==hand and role in ['mage','sage']:
            c=p+V((h*.19,-.26,.94))
            tube('wood',p-(c-p)*.45,c,.051,.052)
            tube(edge,p.lerp(c,.39),p.lerp(c,.89),.064,.068)
            hoop('gold',c,.23,.041,(pi/2,0,h*.31),24)
            if role=='mage':
                for i in (-1,1): tube('purple',c,c+V((0,0,i*.298)),.163,.004,6)
            else:
                for a in range(4):
                    v=V((cos(a*pi/2),0,sin(a*pi/2)))
                    ico('shine',c+v*.19,(.12,.067,.12))
                ico('jade',c,(.152,)*3,2)
        elif h==hand and role=='archer':
            c=p+V((0,-.119,.11))
            for i in (-1,1):
                a=c+V((0,.085,.392*i))
                b=c+V((0,.282,.633*i))
                tube('wood',c,a,.059,.047)
                tube(edge,a,b,.062,.012)
                tube('shine',c+V((0,.28,0)),b,.012)
                ico(gem,a,(.073,)*3)
            tube('wood',c+V((0,.28,0)),c+V((0,-.49,0)),.023)
            tube('trim',c+V((0,-.49,0)),c+V((0,-.723,0)),.096,.003,5)
        part('SwordArm' if h==hand else 'OffArm',(x,0,.66))
    return objects

if __name__=='__main__':
    palette(ground='789677')
    for i,house in enumerate(houses):
        for j,role in enumerate(roles):
            objects=make_knight(house,role)
            bpy.ops.object.select_all(action='DESELECT')
            for ob in objects: ob.select_set(True)
            if '--studio-only' not in sys.argv:
                bpy.ops.export_scene.gltf(filepath=os.path.join(root,'models',house+'_'+role+'.glb'),
                    use_selection=True,export_format='GLB',export_yup=True,export_apply=True,
                    export_vertex_color='ACTIVE',export_materials='EXPORT',export_animations=False)
            a=radians(29-58*i)
            for ob in objects:
                ob.location=Matrix.Rotation(a,3,'Z')@ob.location+V(((j-2.5)*2.29,2.45-4.90*i,0))
                ob.rotation_euler.z=a
                ob.name=house+'_'+role+'_'+ob.name
    box('ground',(0,0,-.13),(30,30,.26),.0)
    flush("Plinth")
    studio(1800,1040,14.55,28,(0,0,1),40)
    if '--save' in sys.argv:
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.shading.color_type='VERTEX'
                area.spaces.active.overlay.show_overlays=False
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'source','Knights.blend'),compress=True)
    if '--portrait' in sys.argv: render(os.path.join(root,'source','lineup.png'))
