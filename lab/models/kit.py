import bpy, math, random, os
from mathutils import Vector, Matrix, noise
W='/home/claude/work/'
PAL={'polish':dict(pink='FF5FA8',orange='FF8A3D',yellow='FFC933',teal='22CDB5',blue='4A9BFF',purple='8E63FF',red='FF4D5E',green='3FCF7A',white='FFFFFF',cream='FFE9C9',dark='2B2350',brown='B9743E',tan='FFC98A',grey='B9BFDD',sky='8FD0FF',lilac='CDB8FF'),
 'clay':dict(pink='E2725B',orange='DE6420',yellow='E9A820',teal='2F8C84',blue='4F86A0',purple='7D4468',red='B93622',green='7F9434',white='F5E6C8',cream='EBCB96',dark='46281A',brown='87502B',tan='D69A55',grey='B9A283',sky='8DB9B2',lilac='C99AA8')}
ST='polish'; MATS={}; VOX=None; LUMP=None
def lin(h):
    f=lambda c:(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)
    return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
ROOT=[None]
def reset(style):
    global ST,MATS
    ROOT[0]=None
    bpy.ops.wm.read_factory_settings(use_empty=True); ST=style; MATS={}
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=48; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=5; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=4; c.use_adaptive_sampling=True; c.adaptive_threshold=.06; c.caustics_reflective=False;c.caustics_refractive=False
    s.render.film_transparent=True; s.render.threads_mode='FIXED'; s.render.threads=2; s.render.use_persistent_data=False
    s.view_settings.view_transform='Khronos PBR Neutral' if style=='polish' else 'Standard'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
    if style=='polish': bg.inputs[0].default_value=(.80,.84,1,1); bg.inputs[1].default_value=.55
    else: bg.inputs[0].default_value=(1,.86,.68,1); bg.inputs[1].default_value=.42
def mat(name,rough=None,emit=0,glass=False,metal=0):
    k=(name,rough,emit,glass,metal)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(str(k)); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; I=b.inputs
    col=lin(PAL[ST].get(name,name)); I['Base Color'].default_value=col
    if ST=='polish':
        I['Roughness'].default_value=.24 if rough is None else rough; I['Coat Weight'].default_value=.9 if (rough or 0)<.6 else 0; I['Coat Roughness'].default_value=.08
        I['Subsurface Weight'].default_value=.12; I['Subsurface Radius'].default_value=(.3,.2,.2); I['Subsurface Scale'].default_value=.25; I['Metallic'].default_value=metal
        if glass: I['Transmission Weight'].default_value=.75; I['Roughness'].default_value=.05; I['IOR'].default_value=1.2
    else:
        I['Roughness'].default_value=.62; I['Specular IOR Level'].default_value=.32; I['Subsurface Weight'].default_value=.10; I['Subsurface Radius'].default_value=(.4,.2,.1); I['Subsurface Scale'].default_value=.12
        N=nt.nodes; L=nt.links; tc=N.new('ShaderNodeTexCoord')
        oi=N.new('ShaderNodeObjectInfo'); add=N.new('ShaderNodeVectorMath'); L.new(tc.outputs['Object'],add.inputs[0]); L.new(oi.outputs['Random'],add.inputs[1])
        # finger dents, then fingerprint ridges inside patches, then grain
        a=N.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=3.4; a.inputs['Detail'].default_value=2
        v=N.new('ShaderNodeTexWave'); v.wave_type='RINGS'; v.rings_direction='SPHERICAL'; v.inputs['Scale'].default_value=9; v.inputs['Distortion'].default_value=5; v.inputs['Detail'].default_value=1; v.inputs['Detail Scale'].default_value=.8
        pm=N.new('ShaderNodeTexNoise'); pm.inputs['Scale'].default_value=2.1; pm.inputs['Detail'].default_value=0
        rp=N.new('ShaderNodeMapRange'); rp.inputs[1].default_value=.52; rp.inputs[2].default_value=.66
        g=N.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value=38
        for t in(a,v,pm,g): L.new(add.outputs[0],t.inputs['Vector'])
        L.new(pm.outputs[0],rp.inputs[0])
        mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(v.outputs['Fac'],mu.inputs[0]); L.new(rp.outputs[0],mu.inputs[1])
        prev=None
        for src,st,di in((a.outputs[0],.55,.16),(mu.outputs[0],.35,.022),(g.outputs[0],.25,.02)):
            bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=st; bp.inputs['Distance'].default_value=di; L.new(src,bp.inputs['Height'])
            if prev: L.new(prev.outputs[0],bp.inputs['Normal'])
            prev=bp
        L.new(prev.outputs[0],I['Normal'])
        mx=N.new('ShaderNodeHueSaturation'); mx.inputs['Color'].default_value=col
        r2=N.new('ShaderNodeMapRange'); r2.inputs[3].default_value=.86; r2.inputs[4].default_value=1.14; L.new(a.outputs[0],r2.inputs[0]); L.new(r2.outputs[0],mx.inputs['Value']); L.new(mx.outputs[0],I['Base Color'])
    if emit: I['Emission Color'].default_value=col; I['Emission Strength'].default_value=emit
    MATS[k]=m; return m
def group(x=0,y=0,z=0,s=1,rx=0,ry=0,rz=0,parent=None):
    e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e); e.parent=parent or ROOT[0]; e.location=(x,y,z); e.scale=(s,s,s) if not isinstance(s,tuple) else s
    e.rotation_euler=[math.radians(a) for a in(rx,ry,rz)]; return e
class use:
    def __init__(s,e): s.e=e
    def __enter__(s): s.p=ROOT[0]; ROOT[0]=s.e; return s.e
    def __exit__(s,*a): ROOT[0]=s.p
def fin(o,c,bev=0,seg=4,smooth=True,lump=1.0,soft=0,vox=None,**mk):
    o.parent=ROOT[0]
    o.data.materials.clear(); o.data.materials.append(mat(c,**mk))
    if bev:
        m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=math.radians(35)
    if ST=='polish' and soft:
        r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=max(o.dimensions)/110; r.use_smooth_shade=True; q=o.modifiers.new('s','SMOOTH'); q.factor=.6; q.iterations=soft
    if ST=='clay' and lump and o.type=='MESH':
        d=max(o.dimensions) if max(o.dimensions)>0 else 1
        sm=max(1e-3,min(v for v in o.dimensions if v>1e-4)) if any(v>1e-4 for v in o.dimensions) else .1
        r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox or max(d/70,min(sm/4,.05)); r.use_smooth_shade=True
        s=o.modifiers.new('s','SMOOTH'); s.factor=.5; s.iterations=3
        t=bpy.data.textures.new('t','CLOUDS'); t.noise_scale=.33; dm=o.modifiers.new('d','DISPLACE'); dm.texture=t; dm.strength=min(.10,sm*.28)*lump; dm.mid_level=.5; dm.texture_coords='OBJECT'
        off=bpy.data.objects.new('o',None); bpy.context.collection.objects.link(off); off.location=(random.random()*9,random.random()*9,random.random()*9); dm.texture_coords_object=off
    if smooth and o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
    return o
def R(r): return tuple(math.radians(a) for a in r)
def ball(c,x,y,z,r,s=(1,1,1),rot=(0,0,0),**k):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=1,location=(x,y,z),rotation=R(rot)); o=bpy.context.object; o.scale=(r*s[0],r*s[1],r*s[2]); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,c,**k)
def box(c,x,y,z,w,h,d,bev=.08,rot=(0,0,0),**k):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=R(rot)); o=bpy.context.object; o.scale=(w,h,d); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,c,bev=min(bev,min(w,h,d)*.49),**k)
AX={'x':(0,90,0),'y':(90,0,0),'z':(0,0,0)}
def cyl(c,x,y,z,r,h,axis='z',bev=.05,r2=None,rot=None,seg=48,**k):
    bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z),rotation=R(rot or AX[axis])); return fin(bpy.context.object,c,bev=min(bev,h*.45,r*.45),**k)
def ring(c,x,y,z,RR,r,axis='z',rot=None,**k):
    bpy.ops.mesh.primitive_torus_add(major_radius=RR,minor_radius=r,major_segments=64,minor_segments=20,location=(x,y,z),rotation=R(rot or AX[axis])); return fin(bpy.context.object,c,**k)
def _curve(c,polys,fill,extr,bev,z,smooth,cyc,**k):
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='2D' if fill else '3D'; cu.resolution_u=10; cu.bevel_resolution=5; cu.extrude=extr; cu.bevel_depth=bev
    if fill: cu.fill_mode='BOTH'; cu.offset=-bev*.8
    for pts in polys:
        if smooth:
            sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
            for b,p in zip(sp.bezier_points,pts): b.co=(p[0],p[1],p[2] if len(p)>2 else 0); b.handle_left_type=b.handle_right_type='AUTO'
        else:
            sp=cu.splines.new('POLY'); sp.points.add(len(pts)-1)
            for b,p in zip(sp.points,pts): b.co=(p[0],p[1],p[2] if len(p)>2 else 0,1)
        sp.use_cyclic_u=cyc
    o=bpy.data.objects.new('c',cu); bpy.context.collection.objects.link(o); o.location=(0,0,z); cu.use_fill_caps=True
    bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    n=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(n); n.location=(0,0,z); bpy.context.view_layer.update()
    if ST=='polish':
        r=fin(n,c,**k); return r
    return fin(n,c,**k)
def tube(c,pts,r=.1,smooth=True,cyc=False,z=0,caps=True,**k):
    o=_curve(c,[pts],False,0,r,z,smooth,cyc,**k)
    if caps and not cyc:
        for p in(pts[0],pts[-1]): ball(c,p[0],p[1],(p[2] if len(p)>2 else 0)+z,r*.995,**k)
    return o
def plate(c,pts,d=.3,z=0,bev=.07,smooth=False,holes=(),**k):
    return _curve(c,[pts,*holes],True,max(.005,d/2-bev),bev,z,smooth,True,**k)
def circ(x,y,r,n=40,r2=None,a0=0,a1=360,close=False):
    N=n if a1-a0==360 else n+1
    return [(x+r*math.cos(math.radians(a0+(a1-a0)*i/n)),y+(r2 or r)*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(N)]
def rrect(x,y,w,h,r=.15,n=6):
    o=[]
    for cx,cy,a in((x+w/2-r,y+h/2-r,0),(x-w/2+r,y+h/2-r,90),(x-w/2+r,y-h/2+r,180),(x+w/2-r,y-h/2+r,270)):
        o+=[(cx+r*math.cos(math.radians(a+90*i/n)),cy+r*math.sin(math.radians(a+90*i/n))) for i in range(n+1)]
    return o
def starp(x,y,R1,r,n=5,a=90): return [(x+(R1 if i%2==0 else r)*math.cos(math.radians(a+180*i/n)),y+(R1 if i%2==0 else r)*math.sin(math.radians(a+180*i/n))) for i in range(2*n)]
def text(c,s,x,y,z,size,d=.12,bev=.03,font='fredoka',rot=(0,0,0),**k):
    cu=bpy.data.curves.new('t','FONT'); cu.body=s; cu.font=bpy.data.fonts.load(W+'f/'+font+'.ttf',check_existing=True); cu.size=size; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.extrude=d/2; cu.bevel_depth=bev; cu.offset=-bev*.75; cu.bevel_resolution=4; cu.resolution_u=8
    o=bpy.data.objects.new('t',cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    n=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(n); n.location=(x,y,z); n.rotation_euler=R(rot); bpy.context.view_layer.update(); return fin(n,c,**k)
def area(x,y,z,size,power,col=(1,1,1),tgt=(0,0,0)):
    l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=col; o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=(x,y,z)
    o.rotation_euler=(Vector(tgt)-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler(); return o
def lights(k=1):
    if ST=='polish':
        area(-3,4,5,2.2,460*k); area(-1.2,3.4,3.6,.5,46*k); area(4,1,4,3,120*k,(1,.75,.9)); area(1,3,-4,3,260*k,(.7,.8,1)); area(0,-4,3,3,60*k,(.75,.6,1))
    else:
        area(-3.2,4,4.2,1.6,430*k,(1,.93,.8)); area(4,0,4,3,70*k,(1,.75,.55)); area(1,3,-4,3,90*k,(1,.8,.6))
def cam(z=9,fov=16,x=0,y=0,ortho=None,tgt=None,rot=None):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=(x,y,z); c.angle=math.radians(fov)
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    if tgt: o.rotation_euler=(-math.atan2(y-tgt[1],z-tgt[2]),0,0)
    bpy.context.scene.camera=o; return o
def shoot(path,w,h,samples=48,transparent=True):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.cycles.samples=samples; s.render.film_transparent=transparent
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA' if transparent else 'RGB'; s.render.filepath=path; os.makedirs(os.path.dirname(path),exist_ok=True); bpy.ops.render.render(write_still=True)
