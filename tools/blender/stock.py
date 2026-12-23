# Unihockeystock wie echte Turnierstöcke: gebogene Gitterkelle, farbige Kante, Carbon-Schaft mit Schriftzug, gewickeltes Griffband
import sys,math,os; ROOT='/home/claude/grizzlynis-album/'; src=open(ROOT+'tools/blender/models.py').read(); os.chdir('/home/claude/work')
exec(src[:src.index('# ---- Grizzly-Goalie')]); import bmesh
fresh(); before=set(bpy.context.scene.objects); U=4.25/0.96; k=U/100; c=lambda z:z*k
BL,ED,GR,AC=(.9,.1,.1),(.1,.9,.1),(.1,.1,.9),(.9,.9,.1)   # Platzhalterfarben: Kelle, Kante, Griff, Schrift – im Spiel frei wählbar
bl=mat('bl',BL,.32); ed=mat('ed',ED,.4)
def cr(P,n,closed=False):
    R=[];N=len(P)
    for i in range(N if closed else N-1):
        g=lambda q:P[(i+q)%N] if closed else P[max(0,min(N-1,i+q))]
        p0,p1,p2,p3=g(-1),g(0),g(1),g(2)
        for j in range(n):
            t=j/n; R.append(tuple(.5*((2*p1[a])+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t**3) for a in range(len(p1))))
    if not closed: R.append(P[-1])
    return R
# Kelle in cm: Ober- und Unterkante als Kurven, (u: Ferse 0 → Spitze 1, v: oben 0 → unten 1)
TOP=cr([(0.6,1.2),(3.2,-.4),(6.5,-1.3),(10.5,-1.75),(14.5,-1.5),(18.2,-.5),(21.4,1.0),(23.4,2.3)],12)
BOT=cr([(-1.9,-1.5),(-1.2,-5.0),(1.2,-8.6),(5.8,-10.9),(11.3,-11.5),(16.8,-10.6),(21.6,-7.9),(24.9,-4.1),(25.9,-.8)],12)
def at(L,u):
    D=[0]
    for a,b in zip(L,L[1:]): D.append(D[-1]+math.dist(a,b))
    s=u*D[-1]
    for i in range(1,len(D)):
        if D[i]>=s-1e-9: t=(s-D[i-1])/((D[i]-D[i-1]) or 1); return tuple(L[i-1][a]+(L[i][a]-L[i-1][a])*t for a in(0,1))
    return L[-1]
def P(u,v): a,b=at(TOP,u),at(BOT,u); return (a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v)
def bend(x,z): w=max(0,x)/25; return 3.3*w*w-1.15*math.sin(min(1,w)*math.pi)*max(0,1-((z+4)/6.2)**2)     # vorgebogen, mit Mulde
def strip(pts,w,th,m,round_=True,closed=False,off=0):
    """Steg mit abgerundetem Rechteck-Profil entlang einer Linie in der Kellenfläche"""
    n=len(pts); bm=bmesh.new(); rows=[]; h=w/2; t=th/2; e=min(h,t)*.42
    prof=[(-h+e,-t),(h-e,-t),(h,-t+e),(h,t-e),(h-e,t),(-h+e,t),(-h,t-e),(-h,-t+e)]
    for i,(x,z) in enumerate(pts):
        a=pts[i-1] if i or closed else pts[0]; b=pts[(i+1)%n] if i<n-1 or closed else pts[-1]; tx,tz=b[0]-a[0],b[1]-a[1]; l=math.hypot(tx,tz) or 1; nx,nz=-tz/l,tx/l
        rows.append([bm.verts.new(((x+nx*p)*k,(bend(x+nx*p,z+nz*p)+q+off)*k,(z+nz*p)*k)) for p,q in prof])
    for i in range(n if closed else n-1):
        A,B=rows[i],rows[(i+1)%n]
        for j in range(8): bm.faces.new((A[j],A[(j+1)%8],B[(j+1)%8],B[j]))
    if not closed: bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('r',me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    for f in me.polygons: f.use_smooth=True
    me.set_sharp_from_angle(angle=.9); return o
line=lambda a,b,n=10:[P(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n+1)]
tip=cr([TOP[-1],(24.5,2.6),(25.6,1.6),BOT[-1]],5); heel=[BOT[0],(-1.7,.6),(-1.0,1.9),TOP[0]]
frame=cr([p for i,p in enumerate(TOP) if i%6==0][::1]+tip[1:-1:3]+[p for i,p in enumerate(BOT[::-1]) if i%6==0]+heel[1:-1],3,True)
strip(frame,1.15,1.25,bl,closed=True)
# Farbige Laufkante unten
strip([ (x,z) for x,z in [ (P(u/40,1.035)) for u in range(10,40)] ],.62,1.34,ed)
# Längsrippen (folgen der Biegung) und Querstege: oben dicht, zur Spitze offen
for v,w in ((.30,.6),(.56,.66),(.80,.55)): strip([P(u/28,v+.03*math.sin(u/28*3.1)) for u in range(0,29)]+[(P(1,v)[0]+1.0,P(1,v)[1]+.75)],w,.95,bl)
D=[((.10,0),(.03,.56)),((.22,0),(.07,1)),((.22,0),(.34,.56)),((.36,0),(.20,1)),((.36,0),(.50,.80)),((.50,0),(.34,1)),((.50,0),(.63,.80)),((.63,0),(.48,1)),((.63,0),(.76,.80)),((.76,0),(.62,1)),((.76,0),(.87,.80)),((.88,0),(.75,1)),((.88,0),(.95,.7)),((.97,0),(.87,1))]
for a,b in D: strip(line(a,b),.52,.85,bl)
# Verstärkung am Hals: Dreieck aus drei kräftigen Streben
for b in ((.13,1),(.24,.80),(.30,.30)): strip([(0+(P(*b)[0])*i/8,.9+(P(*b)[1]-.9)*i/8) for i in range(9)],.95,1.15,bl)
def shaft(z0,z1,r0,r1,m,seg=24,rings=1,y=.92):
    bm=bmesh.new(); L=[]
    for j in range(rings+1):
        t=j/rings; r=r0+(r1-r0)*t; L.append([bm.verts.new((r*k*math.cos(a),r*k*y*math.sin(a),c(z0+(z1-z0)*t))) for a in [i/seg*2*math.pi for i in range(seg)]])
    for j in range(rings):
        for i in range(seg): bm.faces.new((L[j][i],L[j][(i+1)%seg],L[j+1][(i+1)%seg],L[j+1][i]))
    bm.faces.new(L[0][::-1]); bm.faces.new(L[-1]); me=bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('s',me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    for f in me.polygons: f.use_smooth=len(f.vertices)==4
    return o
for z0,z1,a,b in((-1.4,.4,1.0,1.75),(.4,5.6,1.75,1.55),(5.6,6.0,1.55,1.38)): shaft(z0,z1,a,b,bl,28)
sh=mat('sh',(.016,.016,.019),.24,.35); shaft(5.5,66,1.24,1.36,sh,28); ac=mat('ac',AC,.3)
for z,h_,r in((9,.5,1.262),(33.5,.5,1.31),(35,.22,1.314),(62.4,.5,1.36)): shaft(z,z+h_,r+.02,r+.022,ac,28)
# Schriftzug, um den Schaft gewickelt
f=bpy.data.fonts.load('/home/claude/work/st/grz.ttf')
def word(t,z,size,m,ang=-math.pi/2):
    cu=bpy.data.curves.new('t','FONT'); cu.body=t; cu.font=f; cu.size=size; cu.space_character=1.12; cu.align_y='CENTER'; cu.resolution_u=2; o=bpy.data.objects.new('t',cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm=bmesh.new(); bm.from_mesh(me)
    bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if abs(e.verts[0].co.y-e.verts[1].co.y)>.4],cuts=3); bmesh.ops.triangulate(bm,faces=bm.faces)
    for v in bm.verts: zz=z+v.co.x; r=1.24+(zz-5.5)/60.5*.12+.022; a=ang-v.co.y/r; v.co=(r*k*math.cos(a),r*.92*k*math.sin(a),c(zz))
    bmesh.ops.reverse_faces(bm,faces=bm.faces); bm.normal_update(); bm.to_mesh(me); bm.free(); q=bpy.data.objects.new('w',me); bpy.context.scene.collection.objects.link(q); me.materials.clear(); me.materials.append(m); return q
for a in(-math.pi/2,math.pi/2): word('GRIZZLYS',11,3.6,ac,a)
wh=mat('wt',(.85,.85,.85),.4); [word('UNIHOCKEY',38,1.7,wh,a) for a in(-math.pi/2,math.pi/2)]
# Griffband 31 cm, spiralförmig mit Überlappung, Endkappe
gp=mat('gp',GR,.88); bm=bmesh.new(); seg=22; Lp=2.05; n=int(seg*(96.2-66)/Lp); prev=None
def V(j,r,z): a=j/seg*2*math.pi; return bm.verts.new((c(r)*math.cos(a),c(r)*.93*math.sin(a),c(z)))
for j in range(n+1):
    z=64.3+j/seg*Lp; row=[V(j,1.42,z-.12),V(j,1.60,z+.10),V(j,1.66,z+.45),V(j,1.60,z+1.6),V(j,1.47,z+2.2)]
    if prev: [bm.faces.new((prev[i],row[i],row[i+1],prev[i+1])) for i in range(4)]
    prev=row
me=bpy.data.meshes.new('grip'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('grip',me); bpy.context.scene.collection.objects.link(o); me.materials.append(gp)
for q in me.polygons: q.use_smooth=True
shaft(64.4,96.6,1.44,1.46,gp,18); shaft(63.6,64.9,1.5,1.62,sh,24); shaft(96.2,97.6,1.62,2.0,gp,26); shaft(97.6,98.5,2.0,1.95,gp,26); shaft(98.5,98.9,1.95,1.5,gp,26)
bpy.context.view_layer.update(); p=new(before); export('stock',{'stock':((0,0,0),p)})
# Produktbilder der Farben (Auswahl «Mein Stock»), gleiche Werte wie STICKS in games3d.js
COL=[('grizzly','#ff5a0a','#101012','#1a1a1d','#ff6b00'),('pink','#ff1f8f','#d9f21a','#e9e9ec','#ff3fa0'),('mint','#7ff0b4','#ff5b52','#f0f0f2','#8df5c2'),('blau','#1747ff','#f4f4f6','#1a1a1d','#4a7bff'),('weiss','#f3f3f5','#f0b429','#f0f0f2','#f0b429'),('tuerkis','#4fb6a4','#15181a','#1a1a1d','#5fd0bd'),('rot','#e8213b','#ffffff','#1a1a1d','#ff3b52'),('neon','#b8ff1f','#ff2fb0','#16161a','#b8ff1f')]
lin=lambda h:tuple((lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)(int(h[j:j+2],16)/255) for j in(1,3,5))+(1,)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=int(os.environ.get('SM','48')); sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; [n for n in w.node_tree.nodes if n.type=='BACKGROUND'][0].inputs[0].default_value=(.32,.33,.36,1)
for loc,e,z_ in(((-2,-4,4),420,2),((4,-3,1),160,1.5),((1,3,3),200,2)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=z_; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector((.4,0,1))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.location=(1.5,-11,1.7); cam.data.type='ORTHO'; cam.data.ortho_scale=5.0
q=(Vector((.32,0,1.9))-Vector(cam.location)).to_track_quat('-Z','Y'); from mathutils import Quaternion; cam.rotation_euler=(q@Quaternion((0,0,1),math.radians(-32))).to_euler()
sc.render.resolution_x=520; sc.render.resolution_y=620; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; os.makedirs('/tmp/stk',exist_ok=True)
for n,*C in COL:
    for m,h_ in zip((bl,ed,gp,ac),C): [x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Base Color'].default_value=lin(h_)
    sc.render.filepath=f'/tmp/stk/{n}.png'; bpy.ops.render.render(write_still=True)
