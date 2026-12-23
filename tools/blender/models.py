import json,struct,math,sys,numpy as np
src=open('ev.py').read(); exec(src[:src.index("# ---------------------------------------------------------------- Motive")])
OUT_M='/home/claude/grizzlynis-album/docs/models/'
import os; os.makedirs(OUT_M,exist_ok=True)
SAMPLES=1
def export(name,groups):
    """Gruppen -> {name,[{color,rough,metal,pos,nor,idx}]} als kompakte Binaerdatei (Int16-Positionen, Int8-Normalen)."""
    head=[];blob=b''; dg=bpy.context.evaluated_depsgraph_get(); dg.update()
    for gn,(pivot,objs) in groups.items():
        for o in objs:
            e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); mw=o.matrix_world
            m=o.data.materials[0]; b=[x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0]; col=list(b.inputs['Base Color'].default_value)[:3]
            nt=len(me.loop_triangles); V=np.array([mw@v.co for v in me.vertices]); cn=me.corner_normals; nm=mw.to_3x3().inverted().transposed()
            key={};P=[];N=[];I=[]
            for t in me.loop_triangles:
                for li in t.loops:
                    vi=me.loops[li].vertex_index; n=(nm@cn[li].vector).normalized(); k=(vi,round(n.x,2),round(n.y,2),round(n.z,2))
                    if k not in key: key[k]=len(P); P.append(V[vi]-np.array(pivot)); N.append((n.x,n.y,n.z))
                    I.append(key[k])
            P=np.array(P); P=np.stack([P[:,0],P[:,2],-P[:,1]],1); N=np.array(N); N=np.stack([N[:,0],N[:,2],-N[:,1]],1)
            s=float(np.abs(P).max()) or 1; pb=(P/s*32767).astype('<i2').tobytes(); nb=(N*127).astype('i1').tobytes(); wide=len(P)>65535; ib=np.array(I,'<u4' if wide else '<u2').tobytes()
            pad=lambda q:q+b'\0'*(-len(q)%4); o0=len(blob); blob+=pad(pb); o1=len(blob); blob+=pad(nb); o2=len(blob); blob+=pad(ib)
            head.append(dict(g=gn,piv=[pivot[0],pivot[2],-pivot[1]],c=[round(x,4) for x in col],r=round(b.inputs['Roughness'].default_value,2),m=round(b.inputs['Metallic'].default_value,2),s=s,p=[o0,len(P)],n=o1,i=[o2,len(I),int(wide)])); e.to_mesh_clear()
    h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); d=struct.pack('<4sI',b'GRZ1',len(h))+h+blob; open(OUT_M+name+'.bin','wb').write(d); print(name,len(d)//1024,'KB',len(head),'Teile')
def low(objs,r):
    for o in objs:
        if o.type=='MESH' and len(o.data.polygons)>300: d=o.modifiers.new('d','DECIMATE'); d.ratio=r
def new(before): return [o for o in bpy.context.scene.objects if o not in before and o.type in('MESH','CURVE')]
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)
def track(fn): b=set(bpy.context.scene.objects); fn(); return new(b)
# ---- Grizzly-Goalie (eigenes Maskottchen)
fresh(); fur=mat('fur',(.13,.062,.032),.95); lt=mat('lt',(.46,.27,.15),.9); dk=mat('dk',BK,.3); jer=mat('jer',OR,.6); bk=mat('bk',(.02,.02,.023),.6); wh=mat('wh',WH,.6)
G={}
G['head']=((0,0,2.05),track(lambda:(bearface((0,0,2.5),.62,fur,lt,dk))))
def torso():
    sph((0,0,1.45),.72,jer,(1.08,.82,1.02)); tor((0,0,.98),.6,.12,bk); [box((.0,-.6,1.5),(.62,.06,.5),bk,(.08,0,0),.05)]
    sph((0,-.645,1.45),.1,jer,(1.3,.3,1)); [sph((x,-.65,1.45+z),.05,jer,(1,.4,1.2)) for x,z in((-.14,.09),(-.05,.15),(.05,.15),(.14,.09))]
G['torso']=((0,0,1.0),track(torso))
def arm(q):
    def f(): tube([(.62*q,0,1.85),(.98*q,-.05,1.62),(1.2*q,-.2,1.4)],.23,jer,5); sph((1.28*q,-.26,1.34),.25,fur); sph((1.31*q,-.36,1.32),.24,bk,(1.05,.75,1.1))
    return f
G['armL']=((-.62,0,1.8),track(arm(-1))); G['armR']=((.62,0,1.8),track(arm(1)))
def leg(q):
    def f(): cyl((.36*q,0,.55),.27,.75,bk,(0,0,0),28,.31,.05); box((.36*q,-.27,.55),(.46,.16,.8),wh,(0,0,0),.08); box((.36*q,-.36,.55),(.3,.04,.55),jer,(0,0,0),.02); sph((.36*q,-.14,.13),.26,fur,(1,1.45,.55))
    return f
G['legL']=((-.36,0,.9),track(leg(-1))); G['legR']=((.36,0,.9),track(leg(1)))
bpy.context.view_layer.update()
for g in G.values(): low(g[1],.42)
export('goalie',G)
# ---- Ball
fresh(); o=ball((0,0,0),1,mat('b',WH,.35),(0,0,0)); o.modifiers.new('d','DECIMATE').ratio=.55; export('ball',{'ball':((0,0,0),[o])})
# ---- Stock: Schaufel als gebogene Platte mit Schlitzen, Schaft mit Griffband und Ringen
fresh(); b=set(bpy.context.scene.objects)
import bmesh
def outline():
    P=[(-.02,.16),(-.06,.02),(-.04,-.14),(.06,-.28),(.24,-.37),(.5,-.42),(.8,-.43),(1.05,-.4),(1.22,-.32),(1.29,-.2),(1.26,-.09),(1.14,-.03),(.9,-.01),(.6,.0),(.34,.03),(.16,.09),(.08,.16)]
    R=[];n=len(P)
    for i in range(n):
        p0,p1,p2,p3=[P[(i+k)%n] for k in(-1,0,1,2)]
        for t in [j/5 for j in range(5)]: R.append(tuple(.5*((2*p1[a])+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t**3) for a in(0,1)))
    return R
def plate(poly,th,m,name):
    bm=bmesh.new(); v=[bm.verts.new((x,-th/2,z)) for x,z in poly]; f=bm.faces.new(v); r=bmesh.ops.extrude_face_region(bm,geom=[f]); [setattr(q,'co',q.co+Vector((0,th,0))) for q in r['geom'] if isinstance(q,bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); me.materials.append(m); return o
bl=mat('bl',OR,.38); O=outline(); pl=plate(O,.085,bl,'pl')
def slot(cx,cz,L,w,ang):
    c,s_=math.cos(ang),math.sin(ang); pts=[(L/2-w/2+w/2*math.cos(a),w/2*math.sin(a)) for a in [(-90+22.5*k)*math.pi/180 for k in range(9)]]+[(-L/2+w/2+w/2*math.cos(a),w/2*math.sin(a)) for a in [(90+22.5*k)*math.pi/180 for k in range(9)]]; return [(cx+x*c-z*s_,cz+x*s_+z*c) for x,z in pts]
bm=bmesh.new(); cut=[]
for i in range(7): x=.2+i*.142; cut.append(slot(x+.02,-.125+.0*i,.17 if i else .13,.062,1.15)); 
for i in range(8): x=.14+i*.142; cut.append(slot(x,-.285-.02*math.sin(i/7*3.1),.15,.058,1.15))
for poly in cut:
    v=[bm.verts.new((x,-.2,z)) for x,z in poly]; f=bm.faces.new(v); r=bmesh.ops.extrude_face_region(bm,geom=[f]); [setattr(q,'co',q.co+Vector((0,.4,0))) for q in r['geom'] if isinstance(q,bmesh.types.BMVert)]
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('cut'); bm.to_mesh(me); bm.free(); co=bpy.data.objects.new('cut',me); bpy.context.scene.collection.objects.link(co); co.hide_render=True
bo=pl.modifiers.new('b','BOOLEAN'); bo.object=co; bo.solver='EXACT'; bpy.context.view_layer.objects.active=pl; pl.select_set(True); bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(co)
rim=tube([(x,0,z) for x,z in O]+[(O[0][0],0,O[0][1])],.062,bl,3)
mid_=tube([(.0,0,-.13),(.35,0,-.205),(.8,0,-.215),(1.24,0,-.2)],.04,bl,3)
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
ob=[]
for o in (pl,rim,mid_):                                   # alles gemeinsam zur Kelle biegen
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); q=bpy.data.objects.new('x',me); bpy.context.scene.collection.objects.link(q); me.materials.clear(); me.materials.append(bl)
    for v in me.vertices: x=max(0,v.co.x); v.co.y+= .16*math.sin(min(1,x/1.29)*math.pi*.5)**2 *1.3+ .05*(v.co.z*2.2)**2
    for f in me.polygons: f.use_smooth=True
    try: me.set_sharp_from_angle(angle=.7)
    except Exception: pass
    bpy.data.objects.remove(o)
nk=mat('nk',OR,.38); cyl((.01,0,.3),.105,.42,nk,(0,0,0),28,.092)
k=mat('sh',(.012,.012,.014),.16,.35); cyl((0,0,2.05),.078,3.3,k,(0,0,0),28,.074)
[cyl((0,0,z),r,h_,mat('rg%d'%i,c,.22),(0,0,0),28) for i,(z,r,h_,c) in enumerate(((.72,.0815,.34,OR),(.95,.081,.04,WH),(1.03,.081,.04,WH),(2.35,.0785,.05,OR),(2.45,.0785,.05,WH)))]
gp=mat('gp',(.045,.045,.05),.95); cyl((0,0,3.55),.09,1.35,gp,(0,0,0),28,.092); tube([(.093*math.cos(a),.093*math.sin(a),2.9+a*.0165) for a in [j*.5 for j in range(158)]],.012,mat('gw',(.09,.09,.1),.9),1); cyl((0,0,4.24),.105,.06,gp,(0,0,0),28)
bpy.context.view_layer.update(); p=new(b)
export('stock',{'stock':((0,0,0),p)})
# Kontrollbild
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.render.resolution_x=900; sc.render.resolution_y=500; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; [n for n in w.node_tree.nodes if n.type=='BACKGROUND'][0].inputs[0].default_value=(.6,.65,.7,1)
l=bpy.data.lights.new('a','AREA'); l.energy=300; l.size=2; o=bpy.data.objects.new('a',l); o.location=(-1,-3,3); o.rotation_euler=(.8,0,-.2); sc.collection.objects.link(o)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); cam.location=(.6,-4.2,.35); cam.rotation_euler=(math.radians(88),0,0); sc.camera=cam; sc.render.image_settings.file_format='JPEG'; sc.render.filepath='/tmp/stock.jpg'; bpy.ops.render.render(write_still=True)
# ---- Tor
fresh(); b=set(bpy.context.scene.objects); goal((0,0,0),1,mat('f',(.75,.03,.02),.35),mat('n',WH,.8)); p=new(b); 
for o in p:
    if o.type=='CURVE': o.data.bevel_resolution=1 if o.data.bevel_depth<.02 else 4; o.data.resolution_u=6
export('tor',{'tor':((0,0,0),p)})
