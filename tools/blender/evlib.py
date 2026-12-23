import bpy,math,random,sys,time
from mathutils import Vector,Euler,Matrix
OUT='/home/claude/work/ev3/'
SAMPLES=40
def reset(bgA,bgB):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=SAMPLES; sc.cycles.use_denoising=True
    sc.render.resolution_x=682; sc.render.resolution_y=942; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=90
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - High Contrast'; sc.view_settings.exposure=.1
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(*bgB,1); bg.inputs[1].default_value=.55
    out=w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0],out.inputs[0])
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.location=(0,-10.6,2.9); cam.rotation_euler=(math.radians(87.2),0,0); cam.data.lens=58; cam.data.dof.use_dof=True; cam.data.dof.focus_distance=10.3; cam.data.dof.aperture_fstop=2.2; sc.camera=cam
    for loc,e,s,c in(((-4,-5,6),900,3,(1,.93,.84)),((5,-3,4),420,3,bgA),((0,4,5),900,4,(1,.55,.2))):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=s; l.color=c; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector((0,0,1.2))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    # Boden + Hohlkehle
    M=mat('floor',bgA,rough=.42); n=24; vs=[];fs=[]
    prof=[(-9,0)]+[(3+3*math.sin(t/12*math.pi/2),3-3*math.cos(t/12*math.pi/2)) for t in range(13)]+[(6,14)]
    for y,z in prof: vs+= [(-14,y,z),(14,y,z)]
    for i in range(len(prof)-1): fs.append((2*i,2*i+1,2*i+3,2*i+2))
    me=bpy.data.meshes.new('f'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('f',me); sc.collection.objects.link(o); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(M)
def mat(n,c,rough=.35,metal=0,emit=0,coat=0,trans=0,ior=1.45,sheen=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
    if b is None:
        b=m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); o=m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(b.outputs[0],o.inputs[0])
    I=b.inputs; I['Base Color'].default_value=(*c,1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Coat Weight'].default_value=coat; I['Transmission Weight'].default_value=trans; I['IOR'].default_value=ior; I['Sheen Weight'].default_value=sheen
    if emit: I['Emission Color'].default_value=(*c,1); I['Emission Strength'].default_value=emit
    return m
def last(m,smooth=True):
    o=bpy.context.object; o.data.materials.append(m)
    if smooth: [setattr(p,'use_smooth',True) for p in o.data.polygons]
    return o
def sph(p,r,m,s=(1,1,1),rot=(0,0,0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=56,ring_count=32,radius=r,location=p,rotation=rot); o=last(m); o.scale=s; return o
def cyl(p,r,h,m,rot=(0,0,0),v=48,r2=None,bev=0):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=p,rotation=rot); o=last(m,False)
    if v>12:
        for f in o.data.polygons: f.use_smooth=abs(f.normal.z)<.95
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3
    return o
def box(p,s,m,rot=(0,0,0),bev=.05): bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=last(m,False); o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=4; return o
def tor(p,R,r,m,rot=(0,0,0)): bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=64,minor_segments=20,location=p,rotation=rot); return last(m)
def tube(pts,r,m,res=6):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.use_fill_caps=True; s=c.splines.new('NURBS'); s.points.add(len(pts)-1)
    for q,a in zip(s.points,pts): q.co=(*a,1)
    s.use_endpoint_u=True; s.order_u=min(4,len(pts)); o=bpy.data.objects.new('t',c); bpy.context.scene.collection.objects.link(o); c.materials.append(m); return o
_ball=None
def ball(p,r,m,rot=(.3,.2,.4),inner=None,scale=(1,1,1)):
    """Unihockeyball: Hohlkugel mit 26 Löchern (Kugel minus Zylinder)."""
    global _ball
    if _ball:
        me=bpy.data.meshes.new('ball'); me.from_pydata(*_ball); o=bpy.data.objects.new('ball',me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
        try: me.set_sharp_from_angle(angle=.6)
        except Exception: pass
        o.location=p; o.rotation_euler=rot; o.scale=tuple(r*k for k in scale)
        if inner: sph(p,r*.86,inner,scale)
        return o
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,radius=1); o=last(m)
    so=o.modifiers.new('s','SOLIDIFY'); so.thickness=.09
    import bmesh
    bm=bmesh.new(); N=26
    for i in range(N):
        y=1-2*(i+.5)/N; t=i*math.pi*(3-math.sqrt(5)); d=Vector((math.cos(t)*math.sqrt(1-y*y),y,math.sin(t)*math.sqrt(1-y*y)))
        bmesh.ops.create_cone(bm,cap_ends=True,segments=28,radius1=.155,radius2=.155,depth=.6,matrix=Matrix.Translation(d)@d.to_track_quat('Z','Y').to_matrix().to_4x4())
    me=bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free(); h=bpy.data.objects.new('h',me); bpy.context.scene.collection.objects.link(h); h.hide_render=True; h.hide_viewport=False
    b=o.modifiers.new('b','BOOLEAN'); b.object=h; b.operation='DIFFERENCE'; b.solver='EXACT'
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    for x in ('s','b'): bpy.ops.object.modifier_apply(modifier=x)
    bpy.data.objects.remove(h); None
    _ball=([tuple(v.co) for v in o.data.vertices],[],[tuple(f.vertices) for f in o.data.polygons])
    try: bpy.ops.object.shade_auto_smooth(angle=.6)
    except Exception: pass
    o.location=p; o.rotation_euler=rot; o.scale=tuple(r*k for k in scale)
    if inner: sph(p,r*.86,inner,scale)
    return o
OR=(.86,.12,.01); BK=(.012,.012,.014); WH=(.82,.82,.8); GO=(.95,.6,.12); RD=(.62,.012,.02); GR=(.015,.16,.05); BL=(.02,.16,.62); YE=(.95,.6,.02); PK=(.9,.12,.3); TU=(.02,.5,.55)
def stick(p,rot,shaft,blade,L=4.2,s=1):
    """Unihockeyschläger mit Schaufel (Gitter) und Griffband."""
    e=bpy.data.objects.new('e',None); bpy.context.scene.collection.objects.link(e); parts=[]
    parts.append(cyl((0,0,L/2),.075,L,shaft,v=24)); parts.append(cyl((0,0,L-.55),.1,1.1,mat('g',BK,.8),v=24))
    out=[(0,0,.12),(-.05,0,-.1),(.05,0,-.36),(.42,0,-.5),(.95,0,-.47),(1.18,0,-.3),(1.12,0,-.12),(.8,0,-.06),(.4,0,-.02),(.08,0,.1)]
    parts.append(tube(out+[out[0]],.05,blade))
    for i in range(6): parts.append(tube([(.12+i*.17,0,.02-.03*i),(.2+i*.17,0,-.42)],.022,blade,3))
    parts.append(tube([(.05,0,-.2),(1.1,0,-.24)],.022,blade,3))
    for o in parts: o.parent=e
    e.location=p; e.rotation_euler=rot; e.scale=(s,)*3; return e
def snowflakes(n,m,seed=1):
    r=random.Random(seed)
    for _ in range(n): sph((r.uniform(-3.4,3.4),r.uniform(-3,3.5),r.uniform(.2,5.6)),r.uniform(.02,.055),m)
def confetti(n,seed=1,cols=(OR,YE,TU,PK,WH)):
    r=random.Random(seed); ms=[mat('c%d'%i,c,.4) for i,c in enumerate(cols)]
    for _ in range(n): bpy.ops.mesh.primitive_plane_add(size=r.uniform(.09,.18),location=(r.uniform(-2.7,2.7),r.uniform(-2,2.5),r.uniform(.05,5.3)),rotation=(r.uniform(0,6),r.uniform(0,6),r.uniform(0,6))); o=last(r.choice(ms),False); o.scale=(1,.55,1); o.modifiers.new('s','SOLIDIFY').thickness=.01
def drift(m,z=0):
    for x,y,r in((-2.3,1.4,1.7),(2.2,1.8,1.9),(0,2.6,2.2)): sph((x,y,z-r*.62),r,m,(1.5,1,1))
def bearface(p,s,fur,lt,dark):
    """Eigener kleiner Grizzly-Kopf (Maskottchen, frei erfunden)."""
    x,y,z=p; V=lambda a,b,c:(x+a*s,y+b*s,z+c*s)
    sph(p,s,fur,(1.06,.96,.98))
    for q in(-1,1): sph(V(.72*q,.02,.76),.34*s,fur); sph(V(.72*q,-.2,.76),.2*s,lt,(1,.6,1)); sph(V(.36*q,-.86,.2),.105*s,dark); sph(V(.39*q,-.95,.24),.03*s,mat('w',WH,.2)); tube([V(.2*q,-.92,.42),V(.36*q,-.89,.5),V(.55*q,-.78,.4)],.05*s,dark)
    sph(V(0,-.78,-.2),.44*s,lt,(1.1,.85,.8)); sph(V(0,-1.14,-.02),.15*s,dark,(1.25,.8,.85)); tube([V(-.2,-1.08,-.34),V(-.1,-1.13,-.42),V(0,-1.14,-.32),V(.1,-1.13,-.42),V(.2,-1.08,-.34)],.028*s,dark)
def santahat(p,s,tilt=.25):
    x,y,z=p; red=mat('red',RD,.75,sheen=.5); wh=mat('fluff',WH,.95,sheen=.8)
    pts=[(0,0,0,.92),(.02,0,.35,.78),(.1,0,.75,.55),(.3,0,1.05,.36),(.62,0,1.1,.22),(.85,0,.85,.13)]
    c=bpy.data.curves.new('h','CURVE'); c.dimensions='3D'; c.bevel_depth=1*s; c.bevel_resolution=10; sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=4
    for q,a in zip(sp.points,pts): q.co=(a[0]*s,a[1]*s,a[2]*s,1); q.radius=a[3]
    c.resolution_u=20; o=bpy.data.objects.new('h',c); o.location=p; o.rotation_euler=(0,tilt*0,0); bpy.context.scene.collection.objects.link(o); c.materials.append(red)
    tor((x,y,z+.04*s),.88*s,.2*s,wh); sph((x+.88*s,y,z+.72*s),.24*s,wh)
def bow(p,s,m):
    x,y,z=p
    for q in(-1,1): o=tor((x+.34*q*s,y,z+.2*s),.27*s,.09*s,m,(math.pi/2,0,0)); o.scale=(1.2,1,1.6); o.rotation_euler=(math.pi/2,-.5*q,0)
    sph((x,y,z+.1*s),.14*s,m)
def gift(p,s,a,b,rot=0):
    x,y,z=p; q=(0,0,rot); box((x,y,z+.5*s),(s,s,s),a,q); box((x,y,z+1.04*s),(1.1*s,1.1*s,.2*s),a,q); box((x,y,z+.57*s),(1.13*s,.2*s,1.18*s),b,q,.01); box((x,y,z+.57*s),(.2*s,1.13*s,1.18*s),b,q,.01); bow((x,y,z+1.16*s),s*.9,b)
def goal(p,s,fr,net):
    x,y,z=p; w,h,d=1.6*s,1.75*s,.9*s; r=.06*s
    tube([(x-w,y,z),(x-w,y,z+h),(x-w,y,z+h)],r,fr); tube([(x+w,y,z),(x+w,y,z+h),(x+w,y,z+h)],r,fr); cyl((x,y,z+h),r,2*w,fr,(0,math.pi/2,0),24); cyl((x,y+d,z+.04),r*.7,2*w,fr,(0,math.pi/2,0),16)
    for q in(-1,1): tube([(x+w*q,y,z+h),(x+w*q,y+d*.5,z+h*.95),(x+w*q,y+d,z)],r*.7,fr)
    for i in range(15): t=-w+2*w*i/14; tube([(x+t,y,z+h),(x+t,y+d*.55,z+h*.8),(x+t,y+d,z)],.011*s,net,2)
    for i in range(1,8): k=i/8; yy=d*(1-(1-k)**1.6); tube([(x-w,y+yy,z+h*(1-k)),(x+w,y+yy,z+h*(1-k))],.011*s,net,2)


def nest(z=.35,R=1.5):
    r=random.Random(5); ms=[mat('s%d'%i,c,.8) for i,c in enumerate(((.42,.25,.08),(.55,.36,.13),(.3,.16,.05)))]
    for i in range(190):
        a=r.uniform(0,6.28); q=R+r.uniform(-.28,.28); zz=z+r.uniform(-.28,.3); L=r.uniform(.35,.8); tube([(q*math.cos(a),q*math.sin(a),zz),((q+.12)*math.cos(a+L*.5),(q+.12)*math.sin(a+L*.5),zz+r.uniform(-.12,.12)),(q*math.cos(a+L),q*math.sin(a+L),zz+r.uniform(-.15,.15))],.03,ms[i%3],2)
    cyl((0,0,z-.2),R,.25,ms[2])

def grass(n,seed=1):
    r=random.Random(seed); ms=[mat('gr%d'%i,c,.6) for i,c in enumerate(((.06,.3,.03),(.12,.42,.05)))]
    for i in range(n): x,y=r.uniform(-3.2,3.2),r.uniform(-2.4,2.6); hh=r.uniform(.2,.5); tube([(x,y,0),(x+r.uniform(-.05,.05),y,hh*.6),(x+r.uniform(-.2,.2),y,hh)],.018,ms[i%2],1)

def egg(p,s,m,rot=(0,0,0),stripes=None):
    o=sph(p,s,m,(.78,.78,1),rot)
    for v in o.data.vertices:
        if v.co.z>0: f=1-.18*(v.co.z/s); v.co.x*=f; v.co.y*=f
    return o
