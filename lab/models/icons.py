from kit import *
import kit
# every icon lives in a -1..1 box, facing +z
def bowl(c='orange',rim=None,y=0): 
    pts=[(math.cos(math.radians(a)),math.sin(math.radians(a))) for a in range(-90,1,9)]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=.86,location=(0,y,0),rotation=R((90,0,0))); o=bpy.context.object
    import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(0,0,-1) if False else (0,0,1),clear_inner=False,clear_outer=False)
    # keep lower half: rotated 90 about x maps local -? to world; test by matrix
    M=o.matrix_world.copy(); bpy.context.view_layer.update(); M=o.matrix_world
    dl=[v for v in bm.verts if (M@v.co).y>y+1e-3]; bmesh.ops.delete(bm,geom=dl,context='VERTS'); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(o.data); bm.free()
    fin(o,c); ring(rim or c,0,y,0,.86,.075,'y'); cyl('dark',0,y+.015,0,.80,.03,'y',bev=.01) ; cyl(rim or c,0,y-.86,0,.38,.14,'y')
def steam(y=.35,c='white',xs=(-.35,0,.35)):
    for i,x in enumerate(xs): tube(c,[(x,y,0),(x+.1,y+.15,0),(x-.06,y+.32,0),(x+.05,y+.5,0)],.065)
def note(c,x=0,y=0,s=1):
    pass
I={}
def dol(c,x,y,z,s):
    tube(c,[(x+s*.6,y+s*.55,z),(x,y+s*.85,z),(x-s*.6,y+s*.42,z),(x,y,z),(x+s*.6,y-s*.42,z),(x,y-s*.85,z),(x-s*.6,y-s*.55,z)],s*.2); tube(c,[(x,y+s*1.25,z),(x,y-s*1.25,z)],s*.13,smooth=False)
def ic(f): I[f.__name__.rstrip('_')]=f; return f
@ic
def music():
    plate('pink',[(-.42,.62),(.78,.9),(.78,.55),(-.42,.27)],.3); box('pink',-.36,-.05,0,.14,1.1,.24,.06); box('pink',.72,.15,0,.14,1.1,.24,.06)
    ball('pink',-.56,-.6,0,.33,(1.1,.85,.8),(0,0,20)); ball('pink',.52,-.4,0,.33,(1.1,.85,.8),(0,0,20))
@ic
def mic():
    with use(group(rz=-32)):
        ball('yellow',0,.5,0,.46); ring('grey',0,.22,0,.38,.09,'y'); cyl('orange',0,-.4,0,.19,1.15,'y',r2=.27,rot=(-90,0,0),bev=.06); ball('white',0,-.1,.27,.075)
@ic
def dance():
    c='teal'; ball('yellow',.18,.76,0,.23); tube(c,[(.1,.42),(0,.0),(.02,-.12)],.2,smooth=False); tube(c,[(.1,.38,0),(.5,.25,.1),(.72,.62,.1)],.1); tube(c,[(.02,.36,0),(-.4,.42,.1),(-.68,.12,.1)],.1)
    tube('purple',[(.05,-.15,0),(.42,-.4,.12),(.28,-.86,.05)],.125); tube('purple',[(-.05,-.15,0),(-.32,-.5,0),(-.7,-.66,-.1)],.125); ball('orange',.36,-.9,.08,.14,(1.4,.8,1)); ball('orange',-.8,-.62,-.1,.14,(1,1.2,1))
move=dance; I['move']=dance
def face(z,s=1,y=0,c='dark'):
    ball(c,-.24*s,y+.12*s,z,.085*s,(1,1.3,.6)); ball(c,.24*s,y+.12*s,z,.085*s,(1,1.3,.6)); tube(c,[(-.28*s,y-.14*s,z),(0,y-.32*s,z+.03),(.28*s,y-.14*s,z)],.055*s)
@ic
def pin():
    ball('red',0,.28,0,.62,(1,1,.8)); cyl('red',0,-.42,0,.04,.95,'y',r2=.50,rot=(-90,0,0),bev=.02) if kit.ST=='clay' else cyl('red',0,-.40,0,.03,1.0,'y',r2=.515,rot=(-90,0,0),bev=.01); ball('white',0,.3,.36,.25,(1,1,.75))
@ic
def chill():
    ball('blue',0,.22,0,.66,(1,1,.8)); cyl('blue',0,-.46,0,.03,.95,'y',r2=.53,rot=(-90,0,0),bev=.01); face(.5,.95,.24,'white')
@ic
def food(): bowl('orange','yellow',-.1); [ball('yellow',x,-.02,z,.2) for x,z in((-.4,.2),(.1,.35),(.45,0))]; ball('green',-.1,.02,-.2,.2); steam(.22)
@ic
def moon():
    pts=circ(0,0,.86,40,a0=50,a1=310)+[(.36+.72*math.cos(math.radians(a)),.02+.72*math.sin(math.radians(a))) for a in range(282,80,-8)]
    pts=circ(-.05,0,.86,40,a0=55,a1=305)+[(.33+.68*math.cos(math.radians(a)),.68*math.sin(math.radians(a))) for a in range(258,101,-8)]
    plate('purple',pts,.42,bev=.02,soft=14); plate('yellow',starp(.5,.35,.3,.13,4),.18,.05,.05)
I['after']=moon
@ic
def flame():
    def fl(c,s,z,y): plate(c,[(x*s,yy*s+y) for x,yy in((0,1),(.18,.62),(.52,.3),(.66,-.2),(.45,-.72),(0,-.9),(-.45,-.72),(-.64,-.2),(-.42,.2),(-.3,.05),(-.18,.5))],.34 if s>.9 else .22,z,.13*s+.02,smooth=True)
    fl('orange',.95,0,0); fl('yellow',.52,.2,-.34)
def carbody(c='red',y=0):
    plate(c,[(-.95,-.3),(-.95,.0),(-.8,.1),(-.55,.14),(-.38,.5),(.3,.5),(.55,.14),(.85,.08),(.95,-.05),(.95,-.3)],.8,0,.1); 
    for z in(.41,): plate('sky',[(-.42,.14),(-.3,.4),(-.05,.4),(-.05,.14)],.05,z,.02); plate('sky',[(.05,.14),(.05,.4),(.24,.4),(.42,.14)],.05,z,.02)
    for x in(-.52,.52): cyl('dark',x,-.34,.3,.25,.3,'z'); cyl('grey',x,-.34,.44,.12,.08,'z',bev=.03)
    ball('yellow',.9,-.06,.25,.09)
@ic
def car(): carbody('red')
@ic
def taxi(): carbody('yellow'); box('orange',-.04,.62,0,.34,.18,.3)
@ic
def truck():
    box('yellow',-.28,.12,0,1.2,.95,.8,.12); plate('orange',[(.32,-.35),(.32,.35),(.68,.35),(.92,.02),(.92,-.35)],.78,0,.08); box('white',-.3,.22,.4,.7,.34,.08,.03); 
    for i in range(4): box('red' if i%2==0 else 'white',-.58+i*.19,.5,.48,.19,.14,.22,.04)
    for x in(-.5,.55): cyl('dark',x,-.42,.3,.23,.3); cyl('grey',x,-.42,.44,.1,.08,bev=.03)
@ic
def fuel():
    box('red',-.2,0,0,.95,1.55,.6,.12); box('white',-.2,.36,.3,.62,.42,.08,.04); box('dark',-.2,-.82,0,1.15,.16,.7,.05); tube('dark',[(.3,-.2,0),(.55,-.35,0),(.6,-.1,0),(.62,.35,0),(.42,.6,0)],.07); box('yellow',.44,.6,0,.18,.26,.16,.05); plate('orange',[(-.2,.08),(-.06,-.18),(-.2,-.34),(-.34,-.18)],.1,.32,.03,smooth=True)
@ic
def drink():
    cyl('sky' if kit.ST=='polish' else 'white',0,.42,0,.06,.72,'y',r2=.72,rot=(-90,0,0),bev=.04); cyl('pink',0,.8,0,.64,.05,'y',bev=.02); cyl('white',0,-.3,0,.065,.85,'y'); cyl('white',0,-.76,0,.42,.1,'y'); tube('yellow',[(-.25,.55,.2),(.45,1.0,.1)],.04); ball('green',.0,.8,.28,.17); ball('red',.1,.84,.4,.06)
@ic
def home():
    box('cream',0,-.32,0,1.15,1.0,.8,.08); plate('red',[(0,.92),(.98,.1),(.86,-.04),(0,.6),(-.86,-.04),(-.98,.1)],1.0,0,.08); plate('cream',[(-.6,.15),(0,.66),(.6,.15)],.76,0,.03); plate('brown',rrect(0,-.54,.36,.56,.12),.1,.42,.03); ball('yellow',.1,-.55,.5,.045)
    box('red',.55,.66,-.1,.2,.4,.24,.04)
@ic
def money():
    box('green',0,.0,0,1.8,1.0,.2,.08); box('white',0,0,.09,1.45,.7,.06,.03) if False else None; cyl('white',0,0,.12,.3,.06); dol('green',0,0,.19,.2); 
    for x in(-.66,.66): ball('white',x,0,.1,.09,(1,1,.5))
    cyl('yellow',.6,-.5,.3,.32,.14,'z'); ring('orange',.6,-.5,.38,.22,.03)
@ic
def list_():
    for i,(y,c) in enumerate(((.55,'pink'),(0,'yellow'),(-.55,'teal'))): ball(c,-.68,y,0,.21); box(c,.24,y,0,1.2,.3,.3,.14)
@ic
def map_():
    for i,(x,c,r) in enumerate(((-.6,'green',22),(0,'yellow',-22),(.6,'teal',22))): box(c,x,-.05,0,.64,1.3,.13,.05,(0,r,0))
    tube('white',[(-.7,-.4,.16),(-.3,-.1,.14),(.1,-.35,.14),(.45,-.1,.16)],.045); 
    with use(group(.3,.35,.25,.52)): pin()
@ic
def venue():
    cyl('purple',0,-.15,0,.92,.62,'y',bev=.12); ring('yellow',0,.2,0,.84,.09,'y'); cyl('dark',0,.17,0,.76,.05,'y',bev=.01); 
    for a in range(-60,61,30): box('yellow',.93*math.sin(math.radians(a)),-.2,.93*math.cos(math.radians(a)),.2,.32,.08,.04,(0,a,0))
    box('pink',0,.32,0,.7,.2,.4,.06); [cyl('white',x,.62,0,.04,.45,'y') for x in(-.2,.2)]
@ic
def dice():
    with use(group(rx=12,ry=-28,rz=8)):
        box('pink',0,0,0,1.25,1.25,1.25,.22)
        for x,y in((-.32,.32),(.32,-.32),(0,0)): ball('white',x,y,.62,.12,(1,1,.4))
        for x,z in((-.3,.3),(.3,-.3),(-.3,-.3),(.3,.3)): ball('white',x,.62,z,.12,(1,.4,1))
        for y,z in((-.3,.3),(.3,-.3)): ball('white',.62,y,z,.12,(.4,1,1))
@ic
def chart():
    for x,h,c in((-.6,.7,'teal'),(0,1.15,'yellow'),(.6,1.65,'pink')): box(c,x,-.85+h/2,0,.44,h,.44,.1)
@ic
def sun():
    ball('yellow',0,0,0,.5,(1,1,.8))
    for i in range(8): a=math.radians(i*45); box('orange',.8*math.cos(a),.8*math.sin(a),0,.32,.18,.2,.08,(0,0,i*45))
@ic
def share():
    for x,y,c in((-.6,0,'pink'),(.55,.6,'yellow'),(.55,-.6,'teal')): ball(c,x,y,0,.31)
    tube('white',[(-.6,0),(.55,.6)],.08); tube('white',[(-.6,0),(.55,-.6)],.08)
def tk(c,c2):
    p=[(-.92,.5),(.92,.5),(.92,.2)]+[(.92+.2*math.cos(math.radians(a)),.2*math.sin(math.radians(a))) for a in range(100,261,20)]+[(.92,-.2),(.92,-.5),(-.92,-.5),(-.92,-.2)]+[(-.92+.2*math.cos(math.radians(a)),.2*math.sin(math.radians(a))) for a in range(-80,81,20)]+[(-.92,.2)]
    plate(c,p,.22,0,.06); plate(c2,starp(-.22,0,.33,.15),.12,.12,.035); [ball(c2,.42,y,.1,.055) for y in(-.32,-.1,.12,.33)]
@ic
def ticket():
    with use(group(rz=18)): tk('pink','yellow')
@ic
def train():
    box('blue',0,.1,0,1.15,1.4,.8,.24); plate('white',rrect(0,.36,.84,.5,.1),.08,.4,.03); plate('dark',rrect(0,.36,.72,.38,.08),.06,.44,.02); [ball('yellow',x,-.3,.4,.11,(1,1,.5)) for x in(-.33,.33)]; box('red',0,-.06,.39,1.0,.08,.06,.02)
    for x in(-.35,.35): box('dark',x,-.72,0,.16,.35,.5,.05,(0,0,-18 if x<0 else 18))
@ic
def parking(): box('blue',0,0,0,1.6,1.6,.34,.16); plate('blue',rrect(0,0,1.5,1.5,.4),.36,0,.1); text('white','P',0,0,.2,1.45,.14,.04)
@ic
def sprout():
    tube('green',[(0,-.8),(.03,-.3),(0,.1)],.09)
    for s in(-1,1): ball('green',s*.45,.38,0,.45,(1.1,.6,.35),(0,0,s*32)); 
    ball('brown',0,-.82,0,.5,(1.2,.38,.8))
@ic
def hand():
    c='tan'; ball(c,0,-.3,0,.5,(1,1.05,.5)); 
    for x,h,r in((-.36,.45,14),(-.13,.66,4),(.11,.64,-5),(.34,.44,-15)): tube(c,[(x*.9,-.15,0),(x*1.35,h,0)],.125,smooth=False)
    tube(c,[(.3,-.4,0),(.74,.02,.05)],.13,smooth=False); cyl('pink',0,-.86,0,.33,.22,'y')
def palmtree(s=1):
    tube('brown',[(-.1,-.9,0),(0,-.4,0),(.08,0,0),(.05,.36,0)],.12); 
    for i in range(7):
        a=math.radians(i*51.4); dx,dz=math.cos(a),math.sin(a); tube('green',[(.05,.38,0),(.05+dx*.42,.62,dz*.42),(.05+dx*.8,.36,dz*.8),(.05+dx*.9,.1,dz*.9)],.11)
    ball('yellow',.18,.26,.16,.12); ball('yellow',-.08,.26,.16,.12); 
@ic
def palm(): palmtree(); ball('yellow',0,-.92,0,.55,(1.1,.25,.8))
@ic
def bell(): ball('yellow',0,.22,0,.55,(1,1,1)); cyl('yellow',0,-.18,0,.78,.8,'y',r2=.55,rot=(-90,0,0),bev=.1); ball('orange',0,-.66,0,.2); ring('yellow',0,.8,0,.13,.05); ring('orange',0,-.52,0,.76,.07,'y')
@ic
def cal():
    box('white',0,-.12,0,1.5,1.35,.34,.12); box('red',0,.5,.0,1.52,.42,.38,.12); [cyl('dark',x,.74,0,.07,.36,'y') for x in(-.4,.4)]
    for i in range(3):
        for j in range(3): box('teal' if (i,j)!=(1,1) else 'orange',-.42+.42*i,.06-.32*j,.18,.24,.2,.08,.03)
@ic
def search(): ring('blue',-.16,.18,0,.52,.14); cyl('sky',-.16,.18,0,.48,.08,bev=.03); tube('orange',[(.28,-.28),(.76,-.76)],.17,smooth=False)
def cl(c='white',y=0): ball(c,-.42,y-.08,0,.38); ball(c,.05,y+.14,0,.5); ball(c,.5,y-.08,0,.36); box(c,0,y-.26,0,1.35,.4,.5,.19)
@ic
def cloud(): cl('white')
@ic
def partly():
    with use(group(.38,.42,-.4,.72)): sun()
    cl('white',-.2)
@ic
def fog(): cl('white',.25); box('grey',0,-.35,0,1.5,.17,.25,.08); box('grey',.1,-.68,0,1.1,.17,.25,.08)
@ic
def rain(): cl('grey',.25); [ball('blue',x,y,0,.13,(.8,1.5,.8),(0,0,-15)) for x,y in((-.45,-.4),(0,-.65),(.45,-.4))]
@ic
def snow(): cl('white',.25); [plate('sky',starp(x,y,.2,.09,6),.12,0,.03) for x,y in((-.45,-.42),(0,-.68),(.45,-.42))]
@ic
def storm(): cl('purple',.25); plate('yellow',[(.12,-.05),(-.3,-.55),(-.02,-.55),(-.16,-1),(.32,-.42),(.04,-.42),(.28,-.05)],.24,.2,.05)
@ic
def star(): plate('yellow',starp(0,-.04,.95,.45),.4,0,.13)
@ic
def person(): ball('orange',0,.42,0,.42); ball('teal',0,-.72,0,.78,(1,.8,.7))
@ic
def gear():
    for i in range(8): a=math.radians(i*45); box('grey',.72*math.cos(a),.72*math.sin(a),0,.4,.32,.34,.09,(0,0,i*45))
    ring('grey',0,0,0,.52,.2); ring('pink',0,0,.08,.3,.09)
@ic
def kbbq():
    cyl('dark',0,-.35,0,.85,.35,'y'); ring('red',0,-.16,0,.82,.08,'y'); [tube('grey',[(x,-.12,-.6),(x,-.12,.6)],.03) for x in(-.5,-.25,0,.25,.5)]
    ball('red',-.3,.05,.15,.33,(1.1,.35,.8)); ball('pink',-.3,.13,.15,.18,(1.1,.35,.8)); ball('brown',.38,.02,.1,.28,(1,.4,1)); steam(.32)
@ic
def ramen():
    bowl('red','yellow',-.12); cyl('yellow',0,-.05,0,.76,.05,'y'); [ring('cream',x,.0,z,.18,.045,'y') for x,z in((-.3,.3),(-.05,.45),(.2,.25))]; ball('white',.35,.02,.25,.22,(1,.55,1)); ball('orange',.35,.12,.27,.12,(1,.5,1)); ball('green',-.4,.02,-.05,.14)
    tube('brown',[(-.1,.0,-.1),(.75,.95,-.3)],.05,smooth=False); tube('brown',[(.1,.0,-.1),(.95,.8,-.3)],.05,smooth=False)
@ic
def tacos():
    p=circ(0,-.35,.85,28,a0=0,a1=180); 
    ps=[(x,y) for x,y in p]; plate('yellow',ps,.14,.22,.06); plate('yellow',ps,.14,-.22,.06)
    for i in range(7): a=math.radians(18+i*24); ball(('green','red','brown','green','red','green','brown')[i],.8*math.cos(a),-.35+.84*math.sin(a),0,.2)
@ic
def pho(): bowl('teal','white',-.12); cyl('tan',0,-.05,0,.76,.05,'y'); [ball('green',x,.0,z,.15,(1.2,.4,.8),(0,x*90,0)) for x,z in((-.35,.2),(.0,.45),(.2,.1))]; ball('red',.42,.0,.25,.13); steam(.22)
@ic
def korean():
    cyl('dark',0,-.42,0,.72,.66,'y',bev=.2); ring('brown',0,-.1,0,.72,.1,'y'); cyl('red',0,-.08,0,.66,.06,'y',bev=.02); ball('white',.2,.02,.2,.2,(1,.5,1)); ball('green',-.25,.0,.3,.14); [box('dark',s*.86,-.3,0,.24,.16,.3,.06) for s in(-1,1)]; steam(.2)
@ic
def diner():
    cyl('blue',-.12,-.2,0,.55,.9,'y',bev=.14); cyl('brown',-.12,.25,0,.45,.04,'y',bev=.01); ring('blue',.48,-.18,0,.26,.09); cyl('white',-.05,-.74,0,.85,.1,'y'); steam(.4,xs=(-.3,.05))
@ic
def karaoke():
    mic(); 
    with use(group(.62,-.45,.2,.34)): music()
@ic
def arcade(): box('blue',0,-.58,0,1.5,.5,1.0,.14); cyl('white',-.2,-.05,0,.08,.8,'y'); ball('red',-.2,.48,0,.33); cyl('yellow',.42,-.3,.15,.17,.14,'y'); cyl('pink',.42,-.3,-.25,.17,.14,'y')
def binpin(x,z,s=1):
    ball('white',x,-.35,z,.28*s,(1,1.75,1)); ball('white',x,.42,z,.18*s); cyl('white',x,.12,z,.13*s,.4,'y'); ring('red',x,.16,z,.12*s,.05*s,'y')
@ic
def bowl_(): binpin(-.4,-.1); ball('purple',.32,-.4,.25,.48); [ball('dark',.32+x,-.4+y,.25+.43,.06) for x,y in((-.1,.14),(.1,.14),(0,-.02))]
@ic
def spa(): 
    for y,c in((-.4,'teal'),(-.72,'blue')): tube(c,[(-.9,y),(-.6,y+.14),(-.3,y),(0,y+.14),(.3,y),(.6,y+.14),(.9,y)],.12)
    steam(-.05,xs=(-.4,0,.4)); steam(.35,xs=(-.3,.1,.5)) if False else None
@ic
def jazz():
    tube('yellow',[(-.62,.82,0),(-.42,.8,0),(-.3,.55,0),(-.22,-.2,0),(-.1,-.62,0),(.25,-.75,0),(.5,-.45,0),(.52,-.1,0)],.13); cyl('yellow',.55,.12,0,.12,.5,'y',r2=.4,rot=(-90,0,-4),bev=.04); [ball('white',-.13+.02*i,.35-.25*i,.13,.08) for i in range(4)]; cyl('dark',-.72,.82,0,.07,.26,'x')
@ic
def roof():
    for x,h,c in((-.6,.75,'blue'),(.02,1.15,'pink'),(.62,.6,'teal')):
        box(c,x,-.9+h/2,0,.56,h,.56,.07); [box('yellow',x+dx,-.9+h-.2-.26*j,.29,.13,.14,.04,.02) for dx in(-.12,.12) for j in range(int(h/.3))]
    with use(group(.02,.62,.1,.42)): drink()
@ic
def stars():
    with use(group(0,.12,0,rz=28)): cyl('purple',-.1,0,0,.24,.9,'x'); cyl('blue',.5,0,0,.3,.5,'x'); cyl('dark',-.62,0,0,.15,.25,'x'); ring('yellow',.72,0,0,.28,.05,'x')
    [tube('brown',[(0,-.05,0),(x,-.9,z)],.06,smooth=False) for x,z in((-.5,.2),(.45,.2),(0,-.4))]; plate('yellow',starp(-.55,.62,.24,.11),.12,0,.04)
@ic
def beach():
    ball('yellow',.4,.45,-.3,.38,(1,1,.6))
    for y,z,c in((-.15,-.1,'sky'),(-.45,.1,'blue'),(-.75,.3,'teal')): tube(c,[(-.9,y,z),(-.6,y+.17,z),(-.3,y,z),(0,y+.17,z),(.3,y,z),(.6,y+.17,z),(.9,y,z)],.16)
@ic
def pool(): ball('dark',0,0,0,.88); cyl('white',0,.05,.80,.42,.12,'z',bev=.05); (ring('dark',0,.17,.9,.1,.045),ring('dark',0,-.1,.9,.13,.05))
@ic
def boil():
    ball('red',0,-.12,0,.6,(1.1,.75,.6)); [ (ball('red',s*.75,.42,.05,.25,(1,1.1,.6)),tube('red',[(s*.5,.0,0),(s*.78,.2,0)],.1,smooth=False),ball('orange',s*.68,.66,.05,.13,(.6,1.4,.7),(0,0,s*18)),ball('white',s*.22,.3,.3,.13),ball('dark',s*.22,.32,.42,.06)) for s in(-1,1)]
    for s in(-1,1): [tube('red',[(s*.5,-.3,0),(s*.8,-.4-.18*i,0),(s*.86,-.6-.14*i,0)],.06) for i in range(2)]
@ic
def hotpot():
    cyl('grey',0,-.32,0,.8,.55,'y',bev=.15); ring('grey',0,-.06,0,.8,.09,'y'); cyl('red',0,-.05,0,.74,.05,'y'); box('white',0,-.02,0,.08,.12,1.45,.03,(0,28,0)); [ball(c,x,.02,z,.14) for c,x,z in(('green',-.4,.2),('cream',.35,.2),('yellow',.1,.45))]; steam(.22)
@ic
def hibachi(): 
    box('dark',0,-.68,0,1.6,.34,.9,.1); 
    with use(group(0,.16,0,.72)): flame()
@ic
def fine():
    for x,c in((-.38,'yellow'),(.38,'pink')):
        with use(group(x,0,0,rz=x*-30)): cyl(c,0,.4,0,.17,.8,'y',r2=.25,rot=(-90,0,0),bev=.05); cyl('white',0,-.35,0,.05,.75,'y'); cyl('white',0,-.74,0,.27,.09,'y')
    plate('yellow',starp(0,.86,.17,.07,4),.1,.2,.03)
@ic
def hotel(): ball('yellow',0,-.36,0,.75,(1,.95,1)); cyl('red',0,-.62,0,.95,.5,'y',bev=.1); ball('orange',0,.42,0,.13); 
@ic
def dimsum():
    for y in(-.6,-.2): cyl('tan',0,y,0,.82,.34,'y',bev=.06); ring('brown',0,y+.14,0,.81,.05,'y')
    [ball('white',x,.12,z,.26,(1,.85,1)) for x,z in((-.38,.2),(.34,.25),(0,-.3))]; [ball('pink',x,.33,z,.06) for x,z in((-.38,.2),(.34,.25),(0,-.3))]; steam(.42,xs=(-.2,.2))
@ic
def thai(): bowl('green','yellow',-.12); [ring('orange',x,.02,z,.2,.06,'y') for x,z in((-.3,.25),(.1,.4),(.3,.05))]; ball('red',-.1,.16,.1,.13,(2,.7,.7),(0,20,20)); ball('green',.4,.2,-.1,.2,(1,1,.4)); tube('brown',[(-.2,.1,-.1),(-.75,.95,-.2)],.05,smooth=False)
@ic
def pizza():
    plate('yellow',[(-.78,.45),(.78,.45),(0,-.95)],.2,0,.06); tube('brown',[(-.85,.5,0),(0,.68,0),(.85,.5,0)],.17); [cyl('red',x,y,.1,.16,.1) for x,y in((-.3,.2),(.3,.12),(0,-.32))]; ball('green',.02,.1,.12,.07); ball('green',-.12,-.05,.12,.06)
@ic
def dessert(): cyl('tan',0,-.45,0,.03,1.05,'y',r2=.42,rot=(-90,0,0),bev=.01); ball('pink',0,.2,0,.5); ball('white',0,.62,0,.34) ; ball('red',0,.98,0,.12); ring('pink',0,.05,0,.44,.1,'y')
@ic
def hall():
    box('cream',0,-.35,0,1.4,.95,.7,.06); plate('brown',rrect(.3,-.5,.36,.6,.08),.08,.37,.02); box('sky',-.3,-.35,.36,.5,.4,.08,.04)
    for i in range(6): box('red' if i%2==0 else 'white',-.75+i*.3,.3,.15,.3,.5,.75,.06,(-24,0,0)); 
@ic
def speak():
    with use(group(rz=-35)): ring('yellow',-.5,0,0,.34,.12); cyl('yellow',.28,0,0,.1,1.1,'x'); box('yellow',.5,-.2,0,.14,.34,.16,.05); box('yellow',.76,-.17,0,.14,.28,.16,.05)
@ic
def tent():
    cyl('pink',0,-.2,0,.95,1.25,'y',r2=.05,rot=(-90,0,0),bev=.04,seg=8,smooth=False); plate('dark',[(-.26,-.78),(.26,-.78),(0,0)],.08,.62,.02); cyl('brown',0,.6,0,.04,.5,'y'); plate('yellow',[(.03,.9),(.42,.76),(.03,.62)],.08,0,.02)
I['fest']=tent
@ic
def hut(): 
    box('tan',0,-.35,0,1.05,.7,.8,.08); [cyl('brown',x,-.35,.42,.08,.75,'y') for x in(-.48,.48)]; cyl('yellow',0,.3,0,.95,.72,'y',r2=.2,rot=(-90,0,0),bev=.1); ring('orange',0,.0,0,.88,.13,'y'); ball('orange',0,.7,0,.2); plate('dark',rrect(0,-.45,.36,.52,.17),.08,.41,.02); box('brown',0,-.78,0,1.4,.16,1.1,.05)
def arrow(s): 
    with use(group(rz=0 if s>0 else 180)): plate('yellow',[(0,-.9),(.75,-.1),(.3,-.1),(.3,.85),(-.3,.85),(-.3,-.1),(-.75,-.1)],.34,0,.1)
@ic
def down(): arrow(1)
@ic
def up(): arrow(-1)
def phone(c='dark',sc='sky'): box(c,0,0,0,1.0,1.8,.22,.1); plate(c,rrect(0,0,1.02,1.82,.22),.24,0,.06); plate(sc,rrect(0,.06,.82,1.4,.1),.06,.12,.02)
@ic
def phoneoff(): phone(); tube('red',[(-.8,.8,.3),(.8,-.8,.3)],.13,smooth=False)
@ic
def disco():
    random.seed(4); R0=.82
    for j in range(9):
        la=-80+j*20; n=max(4,round(20*math.cos(math.radians(la))))
        for i in range(n):
            lo=360*i/n+j*7; v=Vector((math.cos(math.radians(la))*math.sin(math.radians(lo)),math.sin(math.radians(la)),math.cos(math.radians(la))*math.cos(math.radians(lo))))
            if v.z<-.1: continue
            box(random.choice(('pink','lilac','blue','teal','yellow','white')),v.x*R0*.9,v.y*R0*.9-.08,v.z*R0*.9,.25,.25,.1,.03,(-la,lo,0),lump=0)
    ball('purple',0,-.08,0,.72); cyl('grey',0,.86,0,.1,.2,'y')
@ic
def zzz(): [text(c,'Z',x,y,0,s,.24,.05) for c,x,y,s in(('blue',-.45,-.4,1.2),('lilac',.25,.15,.95),('teal',.68,.62,.7))]
def spark(c,x,y,s,z=0): plate(c,starp(x,y,s,s*.36,4),.3*s+.1,z,.09*s+.02)
@ic
def new(): spark('teal',-.12,.1,.88); spark('yellow',.62,-.62,.36)
@ic
def sparkles(): spark('yellow',-.12,.1,.88); spark('pink',.62,-.6,.38); spark('white',.62,.7,.26)
def clk(c): cyl(c,0,0,0,.85,.34,bev=.12); cyl('white',0,0,.16,.66,.08,bev=.03); tube('dark',[(0,.4,.25),(0,0,.25),(.28,-.16,.25)],.07,smooth=False)
@ic
def timer(): 
    with use(group(0,-.12,0,.92)): clk('blue')
    cyl('orange',0,.82,0,.13,.26,'y'); box('orange',.62,.6,0,.2,.26,.2,.05,(0,0,-45))
@ic
def clock(): clk('teal')
@ic
def walk():
    c='green'; ball('yellow',.08,.76,0,.22); tube(c,[(.04,.42),(0,-.05)],.2,smooth=False); tube(c,[(.05,.38,.1),(.4,.12,.15),(.6,.3,.15)],.1); tube(c,[(0,.38,-.1),(-.35,.1,-.1),(-.42,-.18,-.1)],.1); tube('blue',[(.02,-.12,.05),(.34,-.45,.05),(.36,-.86,.05)],.125); tube('blue',[(0,-.12,-.05),(-.2,-.5,-.05),(-.55,-.8,-.05)],.125)
@ic
def compass(): cyl('teal',0,0,0,.88,.3,bev=.1); cyl('white',0,0,.13,.68,.08,bev=.03); [plate(c,p,.1,.24,.03) for c,p in(('red',[(.42,.42),(.13,-.13),(-.13,.13)]),('dark',[(-.42,-.42),(-.13,.13),(.13,-.13)]))]
@ic
def volcano(): cyl('brown',0,-.42,0,.95,.95,'y',r2=.36,rot=(-90,0,0),bev=.08); ball('red',0,.05,0,.36,(1,.4,1)); [tube('orange',p,.09) for p in([(-.1,.1,.3),(-.2,-.2,.55),(-.16,-.45,.7)],[(.15,.1,.3),(.25,-.1,.5)])]; [ball(c,x,y,0,r) for c,x,y,r in(('orange',-.3,.5,.13),('red',.1,.72,.17),('yellow',.38,.46,.1))]
@ic
def drum():
    cyl('red',0,-.25,0,.75,.75,'y',bev=.05); cyl('white',0,.14,0,.72,.08,'y'); [ring('yellow',0,y,0,.75,.07,'y') for y in(.12,-.6)]; [tube('tan',[(s*.7,.95,.1),(s*.1,.24,.3)],.06,smooth=False) for s in(-1,1)]; [ball('white',s*.1,.26,.3,.1) for s in(-1,1)]
@ic
def handshake(): tube('teal',[(-.95,-.2,0),(-.6,.0,0)],.27,smooth=False); tube('pink',[(.95,-.2,0),(.6,.0,0)],.27,smooth=False); ball('tan',-.14,.06,.05,.38,(1.2,.72,.7),(0,0,-10)); ball('brown',.2,.08,-.02,.38,(1.1,.8,.7)); [tube('tan',[(.0+.02*i,.26-.16*i,.3),(.36,.18-.16*i,.3)],.085) for i in range(3)]
@ic
def repeat():
    for s in(0,180):
        with use(group(rz=s)): tube('blue' if s else 'teal',circ(0,0,.62,14,a0=25,a1=165),.13); a=math.radians(20); plate('blue' if s else 'teal',[(.62-.32,.24),(.62+.32,.24),(.6,-.2)],.28,0,.06)
@ic
def warn(): plate('yellow',[(0,.86),(.95,-.72),(-.95,-.72)],.34,0,.14); box('dark',0,.05,.2,.17,.55,.12,.06); ball('dark',0,-.44,.2,.11)
@ic
def check(): plate('green',starp(0,0,.95,.76,10),.3,0,.07); tube('white',[(-.38,.0,.2),(-.1,-.28,.2),(.42,.32,.2)],.1,smooth=False)
@ic
def party(): 
    with use(group(rz=-38)): cyl('purple',0,-.42,0,.05,1.05,'y',r2=.46,rot=(-90,0,0),bev=.03); ring('yellow',0,.1,0,.44,.08,'y')
    for c,x,y,r in(('pink',.1,.75,.11),('teal',.55,.75,.12),('yellow',.8,.3,.12),('blue',.35,.42,.1),('orange',.78,-.08,.09)): ball(c,x,y,0,r)
    tube('pink',[(.15,.2,.1),(.3,.55,.1),(.55,.5,.1),(.6,.9,.1)],.05)
@ic
def link():
    with use(group(rz=40)): tube('blue',[(x*.42-.42,y*.3) for x,y in circ(0,0,1,24)],.13,cyc=True); tube('pink',[(x*.42+.42,y*.3,(.16 if y>0 else -.16)) for x,y in circ(0,0,1,24)],.13,cyc=True)
@ic
def globe():
    ball('blue',0,0,0,.86); [ball('green',*p,r,s) for p,r,s in(((-.35,.35,.62),.34,(1,.9,.5)),((.38,-.15,.66),.32,(.7,1.2,.4)),((-.2,-.5,.6),.2,(1,1,.5)),((.45,.55,.45),.2,(1,.6,.6)))]
@ic
def pencil():
    with use(group(rz=-42)): cyl('yellow',0,.1,0,.2,1.15,'y',seg=8); cyl('cream',0,-.62,0,.02,.36,'y',r2=.2,rot=(-90,0,0),bev=.01); ball('dark',0,-.78,0,.06); cyl('grey',0,.72,0,.21,.14,'y'); ball('pink',0,.84,0,.2)
@ic
def sunrise():
    ball('orange',0,-.1,-.1,.55,(1,1,.7)); [box('yellow',.86*math.cos(math.radians(a)),-.1+.86*math.sin(math.radians(a)),-.1,.3,.15,.18,.07,(0,0,a)) for a in(18,54,90,126,162)]; tube('blue',[(-.9,-.42,.3),(-.45,-.28,.3),(0,-.42,.3),(.45,-.28,.3),(.9,-.42,.3)],.16); tube('teal',[(-.7,-.76,.4),(-.25,-.64,.4),(.2,-.76,.4),(.7,-.64,.4)],.15)
@ic
def people(): 
    with use(group(.36,.12,-.3,.72)): ball('tan',0,.42,0,.4); ball('pink',0,-.72,0,.75,(1,.8,.7))
    with use(group(-.26,.02,.2,.8)): person()
@ic
def trophy(): cyl('yellow',0,.38,0,.3,.9,'y',r2=.56,rot=(-90,0,0),bev=.1); [ring('yellow',s*.6,.45,0,.24,.07) for s in(-1,1)]; cyl('yellow',0,-.25,0,.1,.45,'y'); box('brown',0,-.66,0,.85,.38,.6,.08); plate('white',starp(0,.45,.24,.11),.12,.46,.03)
@ic
def smile(): ball('yellow',0,0,0,.88,(1,1,.85)); face(.7,1.15,.02)
@ic
def camera(): box('pink',0,-.08,0,1.75,1.15,.55,.16); box('pink',-.05,.52,0,.7,.32,.45,.1); cyl('white',0,-.1,.3,.44,.16); cyl('dark',0,-.1,.4,.33,.14); ball('sky',-.08,0,.46,.12,(1,1,.4)); ball('yellow',.62,.28,.28,.1)
@ic
def antenna(): 
    cyl('grey',0,-.45,0,.07,.9,'y'); cyl('blue',0,-.85,0,.4,.14,'y'); ball('red',0,.08,0,.2)
    for s in(0,180): [tube(c,[(x,y+.08) for x,y in circ(0,0,r,10,a0=s-42,a1=s+42)],.085) for r,c in((.48,'yellow'),(.84,'orange'))]
@ic
def tag():
    with use(group(rz=-42)): plate('orange',[(-.55,.35),(0,.86),(.55,.35),(.55,-.85),(-.55,-.85)],.26,0,.09,holes=()); ring('white',0,.36,.12,.13,.05); dol('white',0,-.3,.17,.34)
@ic
def headphones(): tube('dark',circ(0,.0,.7,16,a0=0,a1=180),.11); [ (box('blue',s*.7,-.28,0,.36,.72,.55,.16),box('pink',s*.52,-.28,0,.14,.6,.5,.06)) for s in(-1,1)]
@ic
def trash(): cyl('teal',0,-.2,0,.5,1.2,'y',r2=.64,rot=(-90,0,0),bev=.08); cyl('blue',0,.5,0,.74,.18,'y'); ring('blue',0,.64,0,.18,.06); [box('white',x,-.2,.56,.08,.7,.1,.04) for x in(-.22,0,.22)]
@ic
def lock(): ring('grey',0,.32,0,.42,.12); box('yellow',0,-.32,0,1.35,1.05,.6,.16); ball('dark',0,-.22,.3,.14); box('dark',0,-.46,.3,.1,.3,.1,.04)
@ic
def heart(): plate('red',[(0,-.85),(-.55,-.35),(-.88,.12),(-.8,.58),(-.42,.74),(0,.42),(.42,.74),(.8,.58),(.88,.12),(.55,-.35)],.5,0,.2,smooth=True)
def base(style,name):
    random.seed(hash(name)%999); reset(style); lights(); cam(9,15.5)
    with use(group(rx=17,ry=-20,s=.93)): I[name]()
