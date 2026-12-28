import sys; sys.path.insert(0,'/home/claude/work')
from icons import *
import kit
P=lambda: kit.ST=='polish'
def flower(c,x,y,z,s,mid='yellow',n=6,tilt=(0,0,0)):
    with use(group(x,y,z,s,*tilt)):
        for i in range(n): a=math.radians(i*360/n); ball(c,.55*math.cos(a),.55*math.sin(a),0,.36,(1.15,.8,.42),(0,0,i*360/n))
        ball(mid,0,0,.1,.32,(1,1,.6))
def mush(x,y,z,s,c='red'):
    with use(group(x,y,z,s)): cyl('white',0,.3,0,.2,.7,'y',r2=.26); ball(c,0,.72,0,.6,(1,.62,1)); [ball('white',.42*math.sin(a),.95-.1*abs(math.sin(a)),.36,.1,(1,1,.6)) for a in(-.9,.1,1.0)]
def frond(x,y,z,s,flip=1,c='green'):
    with use(group(x,y,z,s)):
        for a,l in((82,1.15),(52,1.2),(24,1.05),(-4,.8),(112,.9)):
            r=math.radians(a); dx=flip*math.cos(r); dy=math.sin(r)
            ball(c,dx*l*.5,dy*l*.5,.02*a/10,l*.56,(1,.2,.13),(0,0,flip*a if flip>0 else 180-a))
def speaker(x,y,z,s,c='purple',ry=0):
    with use(group(x,y,z,s,ry=ry)): box(c,0,0,0,.8,1.4,.7,.12); [(cyl('dark',0,yy,.34,r,.08,bev=.03),ring('yellow',0,yy,.37,r,.05),ball('pink',0,yy,.38,r*.42,(1,1,.5))) for yy,r in((-.25,.29),(.38,.17))]
def shack():
    if P():
        # deck
        box('brown',0,-1.62,0,3.5,.2,2.3,.09); 
        for i in range(6): box('tan',-1.45+i*.58,-1.5,.05,.54,.13,2.4,.05)
        [cyl('brown',x,-1.95,.8,.11,.6,'y') for x in(-1.35,-.55,.55,1.35)]
        for i in range(3): box('tan',0,-1.72-.2*i,1.35+.2*i,1.0,.12,.26,.05)
        cyl('cream',0,-.72,0,1.08,1.45,'y',bev=.12); [cyl('tan',1.12*math.sin(a),-.72,1.12*math.cos(a),.1,1.5,'y') for a in(-1.35,-.72,.72,1.35)]
        plate('pink',[(-.42,-1.42),(-.42,-.7)]+circ(0,-.72,.42,14,a0=180,a1=0)+[(.42,-1.42)],.16,1.03,.05); plate('FFD23F',[(-.3,-1.42),(-.3,-.72)]+circ(0,-.72,.3,14,a0=180,a1=0)+[(.3,-1.42)],.1,1.12,.02,emit=.35)
        [ (cyl('orange',s*.74,-.62,.82,.2,.1,rot=(0,s*42,0)),cyl('FFD36B',s*.755,-.62,.86,.14,.1,rot=(0,s*42,0),emit=1.2)) for s in(-1,1)]
        # roof: three soft scalloped tiers
        for R0,R1,y,h,c,n in((1.95,1.2,.12,.62,'FF8A1F',26),(1.5,.85,.62,.6,'FFA424',22),(1.05,.3,1.12,.72,'FFC238',16)):
            cyl(c,0,y+h/2,0,R0,h,'y',r2=R1,rot=(-90,0,0),bev=.06)
            for i in range(n): a=2*math.pi*i/n; ball(c,R0*.95*math.sin(a),y+.24,R0*.95*math.cos(a),math.pi*R0/n*1.25,(1,2.0,.8),(0,math.degrees(a),0))
        ring('FF5FA8',0,1.82,0,.24,.1,'y'); 
        for i in range(5): a=i*72+18; tube('FFD25C',[(0,1.8,0),(.28*math.sin(math.radians(a)),2.2,.28*math.cos(math.radians(a)))],.11)
        # string lights
        cols=('FF5FA8','22CDB5','FFE14D','8E63FF')
        for i in range(15): a=math.radians(-98+i*14); ball(cols[i%4],2.02*math.sin(a),-.16-.07*(i%2),2.02*math.cos(a),.105,emit=1.1)
        frond(-1.35,-1.45,.35,1.25,-1); frond(1.35,-1.45,.35,1.25,1); frond(-1.5,-1.45,.7,.7,-1,'teal'); frond(1.5,-1.45,.7,.7,1,'teal')
    else:
        for i in range(6): box(('brown','87502B','9A5E34')[i%3],-1.5+i*.6,-1.55,.05,.57,.24,2.4,.08)
        [cyl('dark',x,-1.92,.7,.14,.6,'y') for x in(-1.35,-.55,.55,1.35)]; [box('brown',0,-1.75-.2*i,1.35+.2*i,1.05,.15,.28,.06) for i in range(3)]
        cyl('cream',0,-.72,0,1.12,1.5,'y',r2=1.0,rot=(-90,0,0),bev=.1)
        # rainbow door
        for r,c in((.68,'dark'),(.57,'red'),(.46,'orange'),(.35,'yellow')): tube(c,[(-r,-1.4),(-r,-.8)]+circ(0,-.8,r,12,a0=180,a1=0)+[(r,-.8),(r,-1.4)],.085,z=1.06,smooth=False)
        plate('dark',[(-.28,-1.42),(-.28,-.8)]+circ(0,-.8,.28,10,a0=180,a1=0)+[(.28,-1.42)],.14,1.04,.03)
        # coil-pot roof
        cs=['brown','orange','yellow','cream','orange','red','yellow','orange','brown','yellow','orange']; 
        for i,c in enumerate(cs): t=i/(len(cs)-1); ring(c,0,.02+t*1.75,0,1.98*(1-t)**.72+.12,.2-.05*t,'y')
        ball('orange',0,.85,0,1.0,(1,.9,1),lump=.3); ball('red',0,1.98,0,.22)
        flower('white',-.05,.66,1.86,.42,'yellow',7,(-32,0,0)); flower('teal',-1.28,.5,1.5,.26,'orange',6,(-28,-40,0)); flower('pink',1.25,.55,1.5,.28,'yellow',6,(-28,40,0))
        mush(1.42,-1.45,.85,.62); mush(1.88,-1.45,.6,.4,'orange'); mush(-1.5,-1.45,.8,.52,'yellow'); frond(-1.4,-1.45,.0,1.15,-1); frond(1.4,-1.45,-.1,1.15,1)
def clouds(xs):
    for x,y,z,s,c in xs:
        with use(group(x,y,z,s)): [ball(c,a,b,0,r) for a,b,r in((-.75,-.05,.42),(-.2,.22,.6),(.45,.12,.52),(.95,-.1,.36))]; box(c,.1,-.25,0,2.0,.44,.7,.2)
def arcs(x,y,z,R0,w,cols,lump=1):
    for i,c in enumerate(cols): tube(c,[(x+R0-i*w*1.9,y-3)]+circ(x,y,R0-i*w*1.9,40,a0=0,a1=180)+[(x-R0+i*w*1.9,y-3)],w,z=z,caps=False,lump=lump,vox=.09)
def hills(items):
    for c,x,y,z,r,s in items: ball(c,x,y,z,r,s,lump=.6)
def sky(top,bot,z=-9,hgt=26,wid=40,y=0,mid=None):
    m=bpy.data.materials.new('sky'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); e=nt.nodes.new('ShaderNodeEmission'); r=nt.nodes.new('ShaderNodeValToRGB'); t=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(t.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs[1],r.inputs[0]); nt.links.new(r.outputs[0],e.inputs[0]); nt.links.new(e.outputs[0],o.inputs[0])
    r.color_ramp.elements[0].color=lin(bot); r.color_ramp.elements[1].color=lin(top)
    if mid: q=r.color_ramp.elements.new(.45); q.color=lin(mid)
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,y,z)); p=bpy.context.object; p.scale=(wid,hgt,1); p.data.materials.append(m); return p
def slab(c,z=-3,w=40,h=26,**k):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,z)); p=bpy.context.object; p.scale=(w,h,1); bpy.ops.object.transform_apply(location=False,scale=True); p.data.materials.append(mat(c,**k)); return p
RB=['brown','red','orange','yellow','cream']
S={}
def sc(f): S[f.__name__]=f; return f
def O(st,n): return f'{W}out/{st}/{n}.png'
@sc
def hut_big(st):
    lights(1.15 if P() else 1.45)
    with use(group(0,.13,0,1,rx=13)): shack()
    cam(17,18.6); shoot(O(st,'hut'),800,800,72)
@sc
def header(st):
    if P():
        sky('4B2BB8','FF8FC2',z=-10,hgt=14,mid='A255E8'); lights(3.2); area(0,2,-7,6,900,(1,.6,.9),(0,0,-10))
        arcs(0,-1.9,-4.5,5.6,.27,['FF5FA8','FF8A3D','FFC933','22CDB5','4A9BFF'])
        clouds([(-5.6,-.4,-3,1.0,'white'),(5.5,.0,-3.4,1.1,'white'),(-3.6,2.5,-6,.7,'lilac'),(4.2,2.7,-6.5,.6,'lilac')])
        hills([('6B45E0',-5.2,-4.6,-2.5,3.4,(1.4,.75,1)),('6B45E0',5.2,-4.7,-2.5,3.4,(1.4,.75,1)),('22CDB5',0,-5.6,-1,3.9,(1.7,.8,1)),('FF5FA8',-4.6,-4.1,.6,1.9,(1.5,.7,1)),('FF5FA8',4.6,-4.1,.6,1.9,(1.5,.7,1))])
        for x,y,z,r,c in((-3.1,.9,-1,.3,'yellow'),(3.2,1.3,-1.5,.36,'pink'),(-6,2.0,-2,.45,'teal'),(6.1,2.3,-2,.38,'orange'),(-2.4,-1.3,.5,.18,'blue'),(2.6,-.7,.4,.2,'yellow')): ball(c,x,y,z,r)
        with use(group(-4.15,-2.05,1.2,1.15)): palmtree()
        with use(group(4.25,-2.05,1.2,1.15)): palmtree()
        speaker(-2.75,-2.2,1.4,.72,'purple',18); speaker(2.75,-2.2,1.4,.72,'purple',-18)
        for x,y,s in((-1.9,2.7,.24),(1.7,2.85,.18),(-4.6,1.5,.2),(5,.95,.2)): plate('FFE98A',starp(x,y,s,s*.42),.12,-1,.03,emit=.6)
    else:
        slab('2F8C84',-3.2); lights(3.0)
        for i in range(20):   # sun rays
            a=math.radians(i*18+9); 
            if math.sin(a)<-.45: continue
            with use(group(0,-1.2,-2.9,rz=i*18+9)): plate('yellow' if i%2 else 'E8C27A',[(3.9,-.28),(9.4,-.62),(9.4,.62),(3.9,.28)],.22,0,.07,lump=.6)
        arcs(0,-1.4,-2.4,3.75,.2,RB,.6)
        hills([('green',-5.4,-4.7,-1.2,3.3,(1.45,.72,.6)),('green',5.4,-4.7,-1.2,3.3,(1.45,.72,.6)),('orange',0,-5.9,-.4,4.0,(1.8,.78,.6)),('brown',-4.6,-4.6,.8,2.0,(1.6,.7,.7)),('brown',4.6,-4.6,.8,2.0,(1.6,.7,.7))])
        clouds([(-5.3,1.9,-1.8,.72,'white'),(5.3,2.1,-1.8,.8,'white')])
        flower('pink',-4.7,-1.5,.8,.62,'yellow',7); flower('white',-3.3,-2.2,1.4,.48,'orange',7); flower('white',4.6,-1.4,.8,.62,'orange',7); flower('yellow',3.2,-2.2,1.4,.48,'red',6); flower('orange',-6.0,-2.2,1.2,.5,'cream',6); flower('pink',6.0,-2.3,1.2,.5,'cream',6)
        mush(-2.5,-2.9,1.5,.6); mush(2.45,-2.9,1.5,.5,'orange')
    cam(18,37); shoot(O(st,'header'),1520,760,28,False)
@sc
def title(st):
    lights(1.9)
    if P(): text('FFF6E6','The Show Shack',0,0,.2,1.5,.35,.07,'fredoka'); text('FF5FA8','The Show Shack',.03,-.06,-.22,1.5,.3,.15,'fredoka'); 
    else:
        for i,c in enumerate(('dark','red','orange','yellow')): text(c,'The Show Shack',.05*(3-i),-.055*(3-i),-.5+i*.15,1.42,.12,.075,'shrikhand',lump=.25,vox=.022)
        text('white','The Show Shack',0,0,.12,1.42,.2,.02,'shrikhand',lump=.25,vox=.022)
    bpy.context.view_layer.update(); cam(20,1,ortho=11.4,y=2.2,tgt=(0,0,0)); shoot(O(st,'title'),1280,230,64)
@sc
def skyp(st):
    if P():
        sky('8E7BFF','FFD9C2',z=-14,hgt=40,mid='E9A8F0'); lights(3.6)
        clouds([(-3.2,6.6,-4,1.1,'white'),(2.9,4.2,-5,1.25,'white'),(-3.4,1.2,-6,1.2,'white'),(3.6,-1.2,-5,1.05,'white')]); ball('FFE9A8',2.7,7.6,-9,1.6)
        for x,y,r,c in((-1.2,4.4,.3,'pink'),(3.8,1.6,.34,'teal'),(-3.9,-1.4,.3,'yellow'),(.6,8.2,.24,'blue')): ball(c,x,y,-3,r)
        hills([('A78BFF',-3.5,-7.6,-6,3.8,(1.2,.9,1)),('A78BFF',3.8,-7.9,-6,3.8,(1.2,.9,1)),('6FE0CF',0,-9.5,-3,4.4,(1.5,.8,1)),('FF9CCB',-3.6,-9.6,0,2.6,(1.4,.8,1)),('FF9CCB',4,-9.8,0,2.6,(1.4,.8,1))])
        for x in(-2.6,2.9):
            with use(group(x,-6.9,.5,1.2)): palmtree()
    else:
        slab('E8BE7A',-5); lights(3.4); arcs(0,-6.2,-4.2,6.4,.36,RB,.5); ball('F2C04A',0,-5.6,-4.2,2.4,(1,1,.3),lump=.4)
        clouds([(-2.9,6.6,-3.6,.95,'white'),(2.8,4.3,-3.6,1.05,'white'),(-3.3,2.2,-3.6,.75,'white')])
        flower('orange',3.4,7.4,-3.9,.6,'cream',7); flower('pink',-3.7,4.4,-3.9,.45,'yellow',6); flower('teal',.2,8.4,-3.9,.4,'yellow',6)
        hills([('green',-3.6,-8.9,-2.4,3.8,(1.3,.72,.5)),('teal',3.6,-9.2,-2.0,3.8,(1.3,.72,.5)),('orange',0,-10.4,-1,4.4,(1.5,.7,.5))])
        flower('white',-2.8,-7.0,-.4,.55,'orange',7); flower('yellow',2.9,-7.2,-.2,.55,'red',7); mush(-.9,-8.6,1,.7)
    cam(30,38); shoot(O(st,'sky'),720,1080,24,False)
@sc
def shorep(st):
    # horizon sits at mid-height
    if P():
        sky('2A1766','FF8F9E',z=-14,hgt=20,y=9,mid='8A3FC0'); lights(3.0); 
        cyl('FFC24D',0,1.6,-10,2.1,.7,'z',bev=.3,emit=.35); [ring(c,0,1.6,-10.6,r,.16) for r,c in((2.7,'FF8A3D'),(3.3,'FF5FA8'),(3.9,'8E63FF'))]
        clouds([(-3.9,5.4,-6,.8,'C9A6FF'),(4.0,4.0,-6,.9,'C9A6FF'),(-3.2,9.4,-7,.7,'9A78F0')])
        for i,(x,y,s) in enumerate(((-2,10.6,.18),(2.4,9.2,.22),(.4,11.6,.16),(-4,7.6,.16),(3.9,7.2,.16),(1.0,7.6,.13))): plate('FFE98A',starp(x,y,s,s*.42),.1,-4,.03,emit=.7)
        cs=('5B47D6','5347CF','4353D8','3C67E0','3A7FE6','37A0E0','2FBFD0','52D8C8')
        for i in range(9): y=-.35-i*1.15; tube(cs[min(i,7)],[(x,y+(.24+.03*i)*(1 if (k+i)%2 else -1),0) for k,x in enumerate([-9+1.35*j+(i%2)*.5 for j in range(14)])],.62+.045*i,z=-8+i*.75,caps=False)
        ball('FFD9A0',0,-13.2,-1,5.2,(2.2,.8,.7))
        for x,y,r,c in((-3.6,-9.6,.4,'pink'),(3.8,-9.4,.34,'yellow')): ball(c,x,y,2.6,r)
    else:
        slab('7D3B2A',-9); lights(3.0)
        arcs(0,-.2,-8.4,6.3,.38,['4A2A4E','7D4468','B93622','DE6420','E9A820'],.4); ball('yellow',0,-.1,-8.3,2.1,(1,1,.35),lump=.4)
        clouds([(-3.7,7.6,-7.6,.8,'EBCB96'),(3.8,8.7,-7.6,.7,'EBCB96')]); [plate('yellow',starp(x,y,s,s*.45),.16,-8.3,.05) for x,y,s in((-1.4,9.8,.3),(1.6,7.8,.24),(-4.4,10.2,.22),(4.3,6.6,.22))]
        cs=('1F5F63','2F8C84','256E70','4F86A0','2F8C84','3A7A92','5FA79E','8DB9B2')
        for i in range(9): y=-.35-i*1.15; tube(cs[min(i,7)],[(x,y+(.24+.03*i)*(1 if (k+i)%2 else -1),0) for k,x in enumerate([-9+1.35*j+(i%2)*.5 for j in range(14)])],.62+.045*i,z=-8+i*.75,caps=False,lump=.7)
        ball('tan',0,-13.2,-1,5.2,(2.2,.8,.5)); flower('pink',-3.5,-9.6,2.4,.5,'yellow',6); flower('white',3.6,-9.5,2.4,.5,'orange',7)
    cam(30,42); shoot(O(st,'shore'),780,1500,24,False)
@sc
def water(st):
    slab('1D4FB8' if P() else '1F5F63',-.6,rough=.9); lights(2.6)
    cs=('2F6BE0','2B86DE','2AA3D8','2389C9') if P() else ('256E70','2F8C84','1F5F63','3A7A92')
    for i in range(15): y=6.4-i*.88; tube(cs[i%4],[(x,y+.26*(1 if (k+i)%2 else -1),0) for k,x in enumerate([-7+1.25*j+(i%2)*.6 for j in range(12)])],.5,z=0,caps=False)
    for x,y in((-2.6,3.4),(2.4,1.0),(-1.6,-2.6),(2.9,-4.6)):
        if P(): ball('white',x,y,.6,.2); ball('white',x+.35,y+.1,.6,.13)
        else: flower('white',x,y,.7,.32,'yellow',7)
    cam(20,30,ortho=11); shoot(O(st,'water'),714,1000,24,False)
@sc
def nebula(st):
    slab('2A1670' if P() else '4B2B1E',-1.2,rough=.9); 
    if P(): lights(1.8); area(6,6,6,5,300,(.8,.6,1))
    else: lights(2.0); area(5,-3,6,5,150,(1,.8,.6))
    random.seed(11); T=8
    items=[]
    for _ in range(400):
        x,y=random.uniform(0,T),random.uniform(0,T); r=random.choice((.22,.35,.55,.85,1.1))
        if all(min(abs(x-a),T-abs(x-a))**2+min(abs(y-b),T-abs(y-b))**2>(r+q+.12)**2 for a,b,q,_ in items): items.append((x,y,r,random.random()))
        if len(items)>26: break
    pal=('4B2BB8','6B35C9','8A3FC0','3A3FC4','5A2AA0') if P() else ('6B3A22','7A3B26','5E4A2A','6A3448','34524E')
    for x,y,r,q in items:
        for dx in(-T,0,T):
            for dy in(-T,0,T):
                X,Y=x+dx-T/2,y+dy-T/2
                if abs(X)>T/2+1.3 or abs(Y)>T/2+1.3: continue
                random.seed(int(q*1e6)); c=pal[int(q*5)]
                if P(): ball(c,X,Y,-1,r,(1,1,.6))
                elif r>.5: flower(c,X,Y,-1.05,r*1.05,pal[(int(q*5)+2)%5],7)
                elif r>.3: ring(c,X,Y,-1.1,r*.7,.11); ball(pal[(int(q*5)+1)%5],X,Y,-1.1,r*.35,(1,1,.5))
                else: ball(c,X,Y,-1.1,r,(1,1,.5))
    cam(20,30,ortho=T); shoot(O(st,'nebula'),1024,1024,24,False)
@sc
def foodbg(st):
    lights(3)
    for n,x,y,s,rz in(('ramen',.1,-3.2,2.0,0),('tacos',-1.9,.0,1.05,12),('diner',2.0,-.4,1.05,0),('pizza',-.1,2.0,.95,-14),('dessert',2.1,2.9,.9,10),('dimsum',-2.0,3.5,.9,0)):
        with use(group(x,y,0,s,17,-20,rz)): I[n]()
    cam(30,22); shoot(O(st,'food-bg'),640,960,40)
@sc
def aftersbg(st):
    lights(3)
    for i,(x,h,c) in enumerate(((-2.9,2.6,'blue'),(-1.8,3.8,'purple'),(-.6,2.9,'pink'),(.6,4.4,'teal'),(1.8,3.2,'purple'),(2.9,2.4,'blue'))):
        with use(group(x,-5.4+h/2,0,rx=6,ry=-14)): box(c,0,0,0,1.0,h,1.0,.12); [box('yellow',dx,h/2-.4-.55*j,.52,.24,.3,.06,.03) for dx in(-.22,.22) for j in range(int(h/.6))]
    with use(group(1.5,3.6,0,1.35,10,-16)): moon()
    for n,x,y,s in(('karaoke',-1.9,1.5,1.0),('pool',.3,1.0,.7),('drink',-1.2,3.9,.85)):
        with use(group(x,y,.5,s,17,-20)): I[n]()
    cam(30,22); shoot(O(st,'afters-bg'),640,960,40)
@sc
def car(st):
    lights(1.6)
    body='FF4F9A' if P() else 'orange'; st2='FFC933' if P() else 'cream'
    plate(body,[(-2.9,-.32),(-2.95,.12),(-2.6,.3),(-1.35,.4),(-.72,.86),(.45,.88),(1.25,.42),(2.55,.26),(2.95,.0),(2.9,-.32)],1.7,0,.16); plate('sky',[(-.98,.42),(-.6,.74),(-.18,.76),(-.18,.42)],.08,.86,.03); plate('sky',[(-.04,.42),(-.04,.76),(.38,.76),(.9,.42)],.08,.86,.03)
    for i,c in enumerate((st2,'22CDB5' if P() else 'red')): box(c,0,.12-.14*i,.86,5.2,.09,.08,.03)
    for x in(-1.75,1.75): cyl('dark',x,-.4,.7,.52,.45,bev=.1); cyl('white',x,-.4,.92,.29,.1); ball(st2,x,-.4,.97,.12,(1,1,.5))
    ball('FFE98A',2.82,.1,.6,.15,emit=.6); ball('red',-2.88,.14,.6,.12,(.6,1,1))
    cam(20,10,y=1.2,ortho=6.7,tgt=(0,-.02,0)); shoot(O(st,'car'),528,160,64)
def ballframes(st,kind,n,step):
    lights(1.25); e=group(0,0,0,1,rx=18.3); t=group(0,0,0,1,parent=e)
    with use(t):
        if kind=='disco':
            pal=['FF5FA8','8E63FF','4A9BFF','22CDB5','FFC933','CDB8FF'] if P() else ['orange','yellow','teal','cream','red','pink']
            ball('2B2350' if P() else 'dark',0,0,0,.9,lump=0); N=24
            for j in range(11):
                la=-75+j*15; k=N if abs(la)<50 else (12 if abs(la)<70 else 6)
                for i in range(k):
                    lo=math.radians(360*i/k); r=math.radians(la); w=2*math.pi*math.cos(r)/k*.90
                    c=pal[(i*(N//k)+j*2)%6]
                    box(c,.93*math.cos(r)*math.sin(lo),.93*math.sin(r),.93*math.cos(r)*math.cos(lo),w,.225,.1,.03,(-la,math.degrees(lo),0),lump=0,**(dict(metal=.35,rough=.12) if P() else {}))
        else:
            ball('3A7BFF' if P() else 'blue',0,0,0,.93,lump=.2); import re,base64
            rows=re.search(r'"(Dw==[^"]+)"\.split',open('/home/claude/showshack/disco.js').read()).group(1).split('|')
            random.seed(2); me=None
            for j,r in enumerate(rows):
                la=-math.pi/2+(j+.5)*math.pi/len(rows); m=max(4,round(2*len(rows)*math.cos(la))); b=base64.b64decode(r)
                for i in range(m):
                    if b[i>>3]&(1<<(i&7)):
                        lo=-math.pi+(i+.5)*2*math.pi/m; p=(.93*math.cos(la)*math.sin(lo),.93*math.sin(la),.93*math.cos(la)*math.cos(lo)); cc=random.choice(('4FDD8A','3FCF7A','7BE58F') if P() else ('green','8D9F3C','6E8230'))
                        if cc not in GM:
                            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.052); o=bpy.context.object; o.data.materials.append(mat(cc)); [setattr(f,'use_smooth',True) for f in o.data.polygons]; GM[cc]=o.data; bpy.data.objects.remove(o)
                        o=bpy.data.objects.new('p',GM[cc]); bpy.context.collection.objects.link(o); o.parent=ROOT[0]; o.location=p
    cam(9,13,ortho=2.0*1.03); bpy.context.scene.render.use_persistent_data=True
    for f in range(n): t.rotation_euler[1]=math.radians(f*step); shoot(f'{W}out/{st}/fr/{kind}{f:03d}.png',220,220,16)
GM={}
@sc
def disco_fr(st): ballframes(st,'disco',30,3)   # pattern repeats every 90 deg
@sc
def globe_fr(st): GM.clear(); ballframes(st,'globe',120,3)
@sc
def ramen_big(st):
    lights(1.3)
    with use(group(0,0,0,1,rx=34)):
        ramen(); 
        with use(group(-.42,.12,-.05,.3,rx=-70)): flower('pink',0,0,0,1,'white',6) if P() else flower('white',0,0,0,1,'red',7)
    cam(9,15); shoot(O(st,'ramen'),480,480,64)
@sc
def texture(st):
    slab('EDEDED' if P() else 'white',0,8,8); lights(1.2); area(0,0,8,8,200); cam(9,30,ortho=4); shoot(O(st,'tex'),512,512,32,False)
@sc
def big_icons(st):
    for n in('music','mic','dance','chill','food','moon'):
        base(st,n); shoot(f'{W}out/{st}/ic/{n}@2.png',360,360,64)
if __name__=='__main__':
    import time
    for st in sys.argv[1].split(','):
        for n in (sys.argv[2].split(',') if sys.argv[2]!='all' else list(S)):
            t=time.time(); random.seed(5)
            try: reset(st); S[n](st); print('OK',st,n,round(time.time()-t,1),flush=True)
            except Exception as e: import traceback; print('FAIL',st,n,traceback.format_exc()[-500:],flush=True)
