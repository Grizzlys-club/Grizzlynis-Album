import sys,json,time,math,random,os
sys.path.insert(0,'/home/claude/work'); import evlib; from evlib import *
evlib.SAMPLES=int(sys.argv[1]); LG=json.load(open('/home/claude/work/logo.json')); LINK=lambda o:(bpy.context.scene.collection.objects.link(o),o)[1]
PNG='/home/claude/grizzlynis-album/docs/icons/grizzlys-badge.png'; COL=bpy.context
def empty(p,rot=(0,0,0),s=1): e=LINK(bpy.data.objects.new('e',None)); e.location=p; e.rotation_euler=rot; e.scale=(s,)*3; return e
def shape(polys,m,z,ext,bev,par):
    c=bpy.data.curves.new('l','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=ext; c.bevel_depth=bev; c.bevel_resolution=3
    for p in polys:
        sp=c.splines.new('POLY'); sp.points.add(len(p)-1); sp.use_cyclic_u=True
        for q,(x,y) in zip(sp.points,p): q.co=(x,y,0,1)
    o=LINK(bpy.data.objects.new('l',c)); c.materials.append(m); o.location=(0,0,z); o.parent=par; return o
def logo(p,R,ring=None,disc=None,white=None,bear=None,turn=-.12,tilt=0,roll=0,parts=(1,1,1,1),thick=.07):
    """Das echte Vereinslogo als dickes 3D-Emblem (nachgezeichnet, Formen unverändert)."""
    ring=ring or mat('lr',BK,.3,coat=.7); disc=disc or mat('ld',OR,.35,coat=.6); white=white or mat('lw',WH,.35,coat=.4); bear=bear or mat('lb',(.02,.02,.023),.42,coat=.5); e=empty(p,(math.pi/2+tilt,roll,turn),R)
    if parts[0]: shape(LG['full'],ring,0,thick,.018,e)
    if parts[1]: shape(LG['orange'],disc,thick+.02,.004,.003,e)
    if parts[2]: shape(LG['white'],white,thick+.03,.018,.008,e)
    if parts[3]: shape(LG['bear'],bear,thick+.045,.03,.022,e)
    return e
def px(e,R,x,y,out=.2):
    """Bildpunkt im Logo (620er-Raster) -> Ort im Raum."""
    bpy.context.view_layer.update(); return e.matrix_world@Vector(((x-309.5)/309.5,(310-y)/309.5,out))
def logomat(n,base,rough=.3,coat=.6,size=1.0,c=(0,0,0),par=None,emit=0,squeeze=1):
    """Farbe mit aufgedrucktem Logo (von vorne projiziert)."""
    m=mat(n,base,rough,coat=coat); t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); g=t.nodes.new('ShaderNodeTexCoord'); g.object=empty(c); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(-math.pi/2,0,0); mp.inputs['Scale'].default_value=(1,1,1); sc=t.nodes.new('ShaderNodeVectorMath'); sc.operation='MULTIPLY'; sc.inputs[1].default_value=(.5/size,.5/size/squeeze,0); ad=t.nodes.new('ShaderNodeVectorMath'); ad.operation='ADD'; ad.inputs[1].default_value=(.5,.5,0)
    im=t.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(PNG,check_existing=True); im.extension='CLIP'; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*base,1); geo=t.nodes.new('ShaderNodeSeparateXYZ'); lt=t.nodes.new('ShaderNodeMath'); lt.operation='LESS_THAN'; lt.inputs[1].default_value=0; mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L=t.links.new
    L(g.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],sc.inputs[0]); L(sc.outputs[0],ad.inputs[0]); L(ad.outputs[0],im.inputs[0]); L(g.outputs['Object'],geo.inputs[0]); L(geo.outputs[1],lt.inputs[0]); L(im.outputs[1],mu.inputs[0]); L(lt.outputs[0],mu.inputs[1]); L(mu.outputs[0],mx.inputs[0]); L(im.outputs[0],mx.inputs[7]); L(mx.outputs[2],b.inputs['Base Color'])
    if emit: L(mx.outputs[2],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    return m
F0=(.045,.027,.02); LT=(.33,.2,.12); C={}
def M(n,c,*a,**k):
    if n not in C: C[n]=mat(n,c,*a,**k)
    return C[n]
def bear(p,s=1,shirt=OR,arms='hang',badge=True,mouth='smile',shorts=BK,turn=0,trim=BK):
    """Das Bären-Maskottchen: dunkler Grizzly wie im Logo, im Grizzlys-Trikot mit Vereinslogo auf der Brust. p = Mitte der Füsse."""
    x,y,z=p; V=lambda a,b,c:(x+a*s,y+b*s,z+c*s); fur=M('bf',F0,.85,sheen=.9); lt=M('bl',LT,.85,sheen=.5); dk=M('bd',(.006,.006,.007),.18); w=M('bw',WH,.2)
    sh=mat('sh',shirt,.7,sheen=.3); 
    for q in(-1,1): sph(V(.3*q,0,.42),.27*s,fur,(1,1,1.35)); sph(V(.32*q,-.14,.14),.25*s,fur,(1,1.45,.62)); sph(V(.32*q,-.42,.12),.05*s,lt)
    sph(V(0,0,.78),.55*s,mat('so',shorts,.7),(1.05,.88,.6)); sph(V(0,0,1.18),.62*s,sh,(1.03,.86,1.02)); 
    t=tor(V(0,0,.86),.585*s,.035*s,mat('tr',trim,.6)); t.scale=(1.02,.86,1)
    if badge: d=cyl(V(0,-.555,1.22),.3*s,.02*s,logomat('lg',(0,0,0),.4,.3,.3*s,V(0,-.1,1.22)),(math.pi/2-.08,0,0),48)
    H=lambda q:{'hang':[(.5,0,1.5),(.78,-.08,1.15),(.8,-.2,.82)],'up':[(.5,0,1.5),(.88,-.1,1.75),(.98,-.2,2.2)],'hip':[(.5,0,1.5),(.98,0,1.2),(.62,-.32,.98)],'front':[(.5,0,1.5),(.74,-.3,1.22),(.42,-.72,1.12)],'wave':[(.5,0,1.5),(.88,-.1,1.75),(.98,-.2,2.2)] if q>0 else [(.5,0,1.5),(.78,-.08,1.15),(.8,-.2,.82)]}[arms]
    hands=[]
    for q in(-1,1):
        P=[V(a*q,b,c) for a,b,c in H(q)]; mid=[(P[0][i]+P[1][i]*1.4)/2.4 for i in range(3)]; tube(P,.155*s,fur); sph(P[0],.24*s,sh); tube([P[0],mid],.215*s,sh); sph(P[2],.2*s,fur); hands.append(P[2])
    # Kopf: runde Ohren und breite Schnauze wie beim Logo-Bären
    h=(0,-.05,2.12); K=lambda a,b,c:V(h[0]+a,h[1]+b,h[2]+c); sph(K(0,0,0),.6*s,fur,(1.08,.95,.95))
    for q in(-1,1): sph(K(.43*q,.05,.47),.2*s,fur); sph(K(.43*q,-.08,.47),.115*s,lt,(1,.6,1)); sph(K(.215*q,-.53,.1),.078*s,dk,(1,.6,1.12)); sph(K(.24*q,-.575,.135),.022*s,w); sph(K(.195*q,-.578,.075),.011*s,w); tube([K(.1*q,-.55,.235),K(.21*q,-.545,.275),K(.32*q,-.48,.235)],.022*s,lt)
    sph(K(0,-.46,-.14),.3*s,lt,(1.1,.85,.78)); sph(K(0,-.72,-.03),.1*s,dk,(1.35,.8,.85))
    if mouth=='smile': tube([K(-.17,-.66,-.2),K(-.08,-.715,-.27),K(0,-.725,-.23),K(.08,-.715,-.27),K(.17,-.66,-.2)],.018*s,dk)
    else: sph(K(0,-.62,-.285),.13*s,M('mo',(.12,.012,.015),.4),(1.15,.72,.8)); sph(K(0,-.675,-.34),.075*s,M('zu',(.75,.12,.14),.4),(1.1,.6,.6))
    return dict(head=K(0,0,0),top=K(0,.02,.5),face=K(0,-.5,.12),hands=hands,s=s,V=V)
def hat(b,k=.58): santahat(b['top'],k*b['s'])
def bunny(b):
    s=b['s']; x,y,z=b['top']; w=M('hw',WH,.8,sheen=.6); pk=M('hp',(.9,.32,.42),.7)
    for q in(-1,1): sph((x+.2*q*s,y,z+.42*s),.42*s,w,(.32,.2,1),(0,.16*q,0)); sph((x+.205*q*s,y-.06*s,z+.42*s),.32*s,pk,(.26,.14,1),(0,.16*q,0))
    t=tor((x,y+.02*s,z-.06*s),.42*s,.045*s,w,(math.pi/2,0,0)); t.scale=(1,1,.5)
def shades(b,c=BK):
    s=b['s']; x,y,z=b['face']; m=mat('gl',c,.08,coat=1)
    for q in(-1,1): box((x+.24*q*s,y-.12*s,z+.02*s),(.36*s,.06*s,.23*s),m,(0,0,.1*q),.05*s)
    tube([(x-.1*s,y-.14*s,z+.06*s),(x+.1*s,y-.14*s,z+.06*s)],.03*s,m)
def cap(b,c=OR):
    s=b['s']; x,y,z=b['top']; m=mat('cap',c,.7); sph((x,y,z-.07*s),.45*s,m,(1.05,1,.62)); sph((x,y-.42*s,z-.06*s),.32*s,m,(1.15,1,.12))
def wig(b,cols,seed=1):
    r=random.Random(seed); s=b['s']; x,y,z=b['head']
    for i in range(64):
        a=r.uniform(0,6.28); e=r.uniform(.12,1.5); v=(math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))
        if v[1]<-.55 and v[2]<.72: continue
        sph((x+v[0]*.63*s,y+v[1]*.6*s,z+v[2]*.6*s),r.uniform(.13,.19)*s,M('wig%s'%(cols[i%len(cols)],),cols[i%len(cols)],.8))
def cone(b,c,c2):
    s=b['s']; x,y,z=b['top']; cyl((x,y,z+.38*s),.32*s,.9*s,M('co%s'%(c,),c,.4),(0,0,0),40,.02*s); [tor((x,y,z+.05*s+.24*k*s),(.27-.085*k)*s,.03*s,M('cr%s'%(c2,),c2,.4)) for k in range(3)]; sph((x,y,z+.86*s),.1*s,M('cp',WH,.9))
def crown(b):
    s=b['s']; x,y,z=b['top']; g=M('kr',GO,.18,1); cyl((x,y,z+.06*s),.36*s,.2*s,g,v=48)
    for i in range(7): a=i*2*math.pi/7; cyl((x+.33*s*math.cos(a),y+.33*s*math.sin(a),z+.26*s),.09*s,.3*s,g,v=16,r2=.01); sph((x+.33*s*math.cos(a),y+.33*s*math.sin(a),z+.43*s),.045*s,M('kd',RD,.2))
def nose(b): s=b['s']; x,y,z=b['head']; sph((x,y-.78*s,z-.02*s),.14*s,M('cn',(.9,.02,.02),.25,coat=.8))
def beach(): sph((0,1.2,-2.55),3.4,sand2(),(1.9,1.5,.8))
def sand2(): return M('sand',(.72,.5,.25),.95)
def team(fn,rows=((-1.75,.9,.98),(-.6,1.0,1.0),(.6,1.0,1.0),(1.75,.9,.98),(-1.2,-.45,.94),(0,-.6,.96),(1.2,-.45,.94)),arms=('hip','hang','hang','hip','front','front','front'),base=.25):
    out=[]
    for i,(x,y,s) in enumerate(rows): b=bear((x,y,base+(.95 if y>0 else 0)),s*.98,arms=arms[i%len(arms)],mouth='open' if i%2 else 'smile'); fn(b,i); out.append(b)
    if base>=0: box((0,1.0,base+.42),(4.6,.8,.95),M('bk',(.03,.03,.035),.5)) 
    return out
def camera(z=2.9,tilt=87.2,lens=58,y=-10.6): c=bpy.context.scene.camera; c.location=(0,y,z); c.rotation_euler=(math.radians(tilt),0,0); c.data.lens=lens; c.data.dof.aperture_fstop=5
def ribbon(z,m,w=.55):
    for q in(-1,1): tube([(q*.1,.12,z),(q*.45,.2,z+1.2),(q*.9,.25,z+2.6)],.02,m); o=box((q*.42,.2,z+1.05),(w,.05,2.6),m,(0,.34*q,0),.01)
SN=lambda:mat('snow',(.85,.9,.96),.8)
# ================================================================ Weihnachten
def w1():
    reset((.03,.09,.22),(.35,.5,.85)); sn=SN(); drift(sn); e=logo((0,0,2.05),1.72); P=px(e,1.72,252,118,.16); h=empty((0,0,0)); n=set(bpy.data.objects); santahat((0,0,0),.62)
    for o in set(bpy.data.objects)-n: o.parent=h
    h.location=P+Vector((0,-.02,-.04)); h.rotation_euler=(.12,-.16,-.12); snowflakes(120,sn); r=random.Random(3)
    for i in range(34): a=math.pi*(.12+.76*i/33); sph((1.72*1.0*math.cos(a)*.995,-.06,2.05+1.72*math.sin(a)*.995),r.uniform(.07,.15),sn,(1.2,1,.8))
    ball((-1.75,-1.2,.42),.42,mat('b',OR,.3,coat=.6)); ball((1.8,-1.1,.36),.36,mat('b2',WH,.3,coat=.6))
def w2():
    reset((.04,.1,.24),(.4,.55,.9)); camera(3.1,86.4,60); sn=SN(); goal((0,2.3,.2),1.55,M('gr',(.6,.02,.02),.3,coat=.5),M('nt',WH,.6)); team(lambda b,i:hat(b)); [sph((x,-.3,-1.7),2.1,sn,(1.3,1,.93)) for x in(-2,0,2)]; snowflakes(110,sn,7); ball((-1.95,-1.7,.55),.3,mat('b',WH,.3,coat=.6)); ball((1.95,-1.7,.55),.3,mat('b2',OR,.3,coat=.6))
def w3():
    reset((.015,.06,.03),(.9,.7,.42)); go=mat('go',GO,.15,1); sph((0,0,2.05),1.5,logomat('k',(.75,.09,.01),.16,1,1.08,(0,0,2.05))); cyl((0,0,3.62),.32,.34,go,bev=.04); tor((0,0,3.94),.2,.045,go,(math.pi/2,0,0)); tube([(0,0,4.1),(0,.05,4.8),(0,0,6)],.03,go); nd=mat('n',(.01,.1,.035),.6); r=random.Random(4)
    for b in range(7):
        x0=-3+b; pts=[(x0+k*.35,.4+r.uniform(-.2,.2),4.95-.036*k*k+.25*math.sin(b)) for k in range(6)]; tube(pts,.05,mat('w',(.1,.05,.02),.8))
        for q in pts:
            for _ in range(16): a=r.uniform(0,6.28); tube([q,(q[0]+.28*math.cos(a)+.1,q[1]+.2*r.uniform(-1,1),q[2]+.34*math.sin(a))],.016,nd,2)
    hd=[sph((x,1.0,z),.42,mat('s%d'%i,c,.15,1)) for i,(x,z,c) in enumerate(((-1.95,1.3,GO),(1.95,1.9,GO),(-1.7,3.7,(.8,.8,.82))))]; snowflakes(30,mat('s',WH,.6),3)
def w4():
    reset((.2,.02,.02),(1,.75,.5)); g=mat('lk',(.36,.13,.035),.75); ic=mat('ic',(.88,.86,.8),.45,coat=.3); e=logo((0,0,2.1),1.75,g,mat('zo',(.62,.1,.015),.6),ic,mat('sc',(.075,.028,.012),.45,coat=.35),thick=.11); r=random.Random(5)
    for i in range(16): a=i*2*math.pi/16; c=(RD,(.02,.3,.08),YE,WH)[i%4]
    bo=mat('bo',RD,.5); bow((0,-.05,3.95),1.15,bo); [tube([(q*.08,0,3.95),(q*.5,.1,4.7),(q*.35,.2,6)],.05,bo) for q in(-1,1)]
    for q in(-1,1): n=26; P=[(q*1.75+q*.0,-.9,.25+k*.09) if k<n-9 else (q*1.75-q*.38*(1-math.cos((k-n+9)*.37)),-.9,.25+(n-9)*.09+.38*math.sin((k-n+9)*.37)) for k in range(n)]; tube(P,.13,ic); [tube(P[k:k+2],.137,bo) for k in range(0,n-1,3)]
    [sph((r.uniform(-2,2),r.uniform(-1.8,-1),.09),.09,mat('zk%d'%i,(YE,RD,(.02,.35,.1),WH)[i%4],.3,coat=.5)) for i in range(14)]; snowflakes(40,ic,4)
def w5():
    reset((.03,.06,.2),(.5,.6,1)); sn=SN(); gl=mat('gl',(1,1,1),0,trans=1,ior=1.06,coat=1); bk=mat('k',BK,.25,coat=.8); go=mat('go',GO,.18,1); cyl((0,0,.62),1.5,1.0,bk,v=72,r2=1.25,bev=.06); tor((0,0,1.14),1.24,.09,go); cyl((0,-1.42,.62),.44,.04,logomat('lb',(0,0,0),.35,.5,.44,(0,-.9,.62)),(math.pi/2-.24,0,0),64); sph((0,0,2.75),1.85,gl); cyl((0,0,1.35),1.28,.25,sn,v=64,r2=1.45); sph((0,.2,1.2),1.4,sn,(1,1,.3)); b=bear((0,.1,1.55),.88,arms='wave',mouth='open'); hat(b); stick((b['hands'][0][0],b['hands'][0][1]-.05,1.62),(0,.1,math.pi),M('sk',(.02,.02,.02),.3),M('sb',OR,.3),1.9); ball((.75,-.75,1.68),.16,M('ow',OR,.3)); r=random.Random(8)
    for _ in range(90):
        while True:
            q=[r.uniform(-1.7,1.7) for _ in range(3)]
            if sum(v*v for v in q)<2.8 and q[2]>-1: break
        sph((q[0],q[1],2.75+q[2]),r.uniform(.02,.045),sn)
def w6():
    reset((.03,.1,.2),(.5,.6,.95)); camera(2.9,86.6,58); sn=SN(); drift(sn); b=bear((.1,-.2,.02),1.6,RD,arms='front',mouth='open',shorts=RD,badge=True); hat(b,.6); w=M('wb',WH,.95,sheen=.8); s=1.6; x,y,z=b['head']; r=random.Random(2)
    [sph((x+.5*s*math.sin(a)*k,y-.38*s-.12*s*math.cos(a)*k,z-.3*s-.2*s*math.cos(a)*k),r.uniform(.11,.16)*s,w) for a in [i*.26-1.55 for i in range(13)] for k in(.55,1)]; tor(b['V'](0,0,.86),.6*s,.09*s,w); sk=mat('sack',(.3,.14,.05),.9); sph((-1.75,.6,1.15),1.1,sk,(1,.9,1.05)); tor((-1.75,.6,2.12),.5,.09,sk); [ball((-1.75+.38*math.cos(a),.6+.3*math.sin(a)-.1,2.35+(.25 if i==5 else 0)),.34,M('sb%d'%i,(OR,WH,YE,OR,WH,GO)[i],.3,coat=.5),(i,i,0)) for i,a in enumerate((0,1.25,2.5,3.8,5,1.5))]; stick((1.75,-1.0,.35),(0,-.06,0),M('kk',BK,.3,coat=.6),M('oo',OR,.35),4.6); snowflakes(120,sn,5)
# ================================================================ Fasnacht
def f1():
    reset((.16,.02,.32),(.85,.5,1)); e=logo((0,0,2.0),1.75); P=px(e,1.75,284,163,.2); go=M('go',GO,.2,1); pk=M('mk',(.75,.02,.3),.35,coat=.8)
    for q,s in((-1,1),(1,.86)): t=tor((P.x+.02+.27*q,P.y-.07,P.z+.0),.21*s,.075,pk,(math.pi/2,0,-.12)); t.scale=(1.2,.95,1); t=tor((P.x+.02+.27*q,P.y-.11,P.z),.275*s,.022,go,(math.pi/2,0,-.12)); t.scale=(1.15,.95,1)
    for k in range(5): a=.25+k*.3; tube([(P.x-.2,P.y-.05,P.z+.12),(P.x-.35-.3*math.sin(a),P.y-.08,P.z+.45+.25*math.cos(a)),(P.x-.45-.75*math.sin(a),P.y-.05,P.z+.55+.62*math.cos(a))],.07,M('fe%d'%k,(OR,TU,YE,PK,WH)[k],.6))
    for q in(-1,1): tube([(1.9*q,-.9,.1),(2.25*q,-.9,1.0),(1.75*q,-.9,1.8),(2.3*q,-.9,2.7),(1.8*q,-.9,3.7),(2.2*q,-.9,4.6)],.06,M('st%d'%q,(YE,TU)[q>0],.4))
    confetti(230,2)
def f2():
    reset((.02,.2,.24),(1,.75,.5)); camera(3.1,86.4,60); K=((OR,YE,PK),(TU,(.1,.5,.9)),(PK,(.6,.1,.8)))
    def d(b,i): (wig(b,K[i//2%3],i) if i in(1,3,5) else crown(b) if i==4 else cone(b,(PK,TU,OR,YE)[i%4],(YE,WH,TU,PK)[i%4])); i in(1,5,6) and nose(b)
    team(d,base=.02); confetti(260,5); [tube([(-2.9+k*.58,1.8,4.9-.3*math.sin(k*.6)) for k in range(11)],.02,M('sn',WH,.6))]; [cyl((-2.7+k*.6,1.75,4.6-.3*math.sin(k*.62)),.2,.34,M('wi%d'%(k%4),(OR,YE,TU,PK)[k%4],.5),(math.pi,0,0),3,.01) for k in range(10)]
def f3():
    reset((.35,.1,.01),(1,.85,.5)); camera(2.9,86.8,58); b=bear((0,.5,.02),1.62,TU,arms='up',mouth='open',badge=False,shorts=(.3,.03,.3)); cone(b,PK,YE); o=M('dr',OR,.3,coat=.7); go=M('go',GO,.18,1); d=(math.pi/2-.12,0,0); cyl((0,-.75,1.55),1.12,.85,o,d,72); [tor((0,-.75+s*-.43,1.55+s*.05),1.12,.07,go,d) for s in(-1,1)]; cyl((0,-1.2,1.6),1.08,.04,logomat('fell',(.8,.78,.72),.5,.1,.92,(0,-.6,1.6)),d,72); [tube([(1.1*math.cos(a),-.35,1.5+1.1*math.sin(a)),(1.1*math.cos(a+.2),-1.15,1.6+1.1*math.sin(a+.2))],.025,go) for a in [i*math.pi/8 for i in range(16)]]
    for q,hh in zip((-1,1),b['hands']): tube([hh,(hh[0]*.86,hh[1]-.35,hh[2]+.75)],.055,M('sl',(.5,.27,.1),.5)); sph((hh[0]*.86,hh[1]-.35,hh[2]+.78),.17,M('sk2',WH,.8))
    confetti(210,7)
def f4():
    reset((.05,.012,.02),(1,.7,.4)); g=mat('au',(.9,.52,.1),.22,1); g2=mat('au2',(.55,.27,.05),.42,1); lt=mat('au3',(1,.72,.25),.12,1); m=[M('b%d'%i,c,.6,sheen=.4) for i,c in enumerate((OR,BK,OR))]
    [box((-.36+.36*i,.15,4.3),(.36,.04,2.6),m[i],(0,0,0),.005) for i in range(3)]; tor((0,.02,3.72),.2,.06,g,(math.pi/2,0,0)); logo((0,0,1.95),1.72,g,g2,lt,g,turn=-.2,thick=.1); confetti(150,12,(OR,GO,WH,PK))
def f5():
    reset((.02,.012,.03),(.12,.06,.25)); br=M('br',(.1,.035,.03),.85); r=random.Random(1); [box((-3.2+k*.62+(.31 if j%2 else 0),.62,.16+j*.29),(.58,.3,.25),M('br%d'%(i:=r.randrange(4)),(.1+.03*i,.035,.032),.85),(0,0,0),.02) for j in range(20) for k in range(12)]; P=empty((0,.2,2.35),(math.pi/2,0,0),1.75); nw=mat('nw',(1,.36,.05),emit=13); no=mat('nw2',(1,.05,.32),emit=9)
    def neon(p,m,rad):
        c=bpy.data.curves.new('n','CURVE'); c.dimensions='3D'; c.bevel_depth=rad; sp=c.splines.new('POLY'); p=p[::2]; sp.points.add(len(p)-1); sp.use_cyclic_u=True
        for q,(x,y) in zip(sp.points,p): q.co=(x,y,0,1)
        o=LINK(bpy.data.objects.new('n',c)); c.materials.append(m); o.parent=P
    [neon(p,nw,.013) for p in LG['bear']]; t=mat('nt',(.1,.55,1),emit=10); L=[p for p in LG['white'] if len(p)>6]
    for p in L:
        cx=sum(a for a,_ in p)/len(p); cy=sum(b for _,b in p)/len(p); R=math.hypot(cx,cy); mx=max(math.hypot(a,b) for a,b in p); w=max(a for a,_ in p)-min(a for a,_ in p)
        if R>.7 and w<.4: neon(p,no,.0085)
    for R in(.985,): o=tor((0,.2,2.35),1.75*1.02,.03,t,(math.pi/2,0,0))
    confetti(70,3)
def f6():
    reset((.02,.12,.42),(.8,.8,1)); camera(2.9,86.8,58); b=bear((0,0,.02),1.6,YE,arms='up',mouth='open',shorts=(.65,.03,.3)); wig(b,(OR,YE,TU,PK,(.4,.1,.8)),4); nose(b); [sph((b['V'](.62*math.cos(a),.5*math.sin(a)-.04,1.62)),.17,M('kr%d'%(i%2),(WH,PK)[i%2],.8)) for i,a in enumerate([k*2*math.pi/14 for k in range(14)])]; CC=(OR,WH,TU,PK,YE); [ball((1.75*math.cos(a),-.5,3.0+1.72*math.sin(a)),.31,M('jb%d'%i,CC[i],.3,coat=.6),(i,a,0)) for i,a in enumerate([.35+k*.61 for k in range(5)])]; confetti(170,9)
# ================================================================ Ostern
def o1():
    reset((.14,.38,.14),(.75,.9,1)); grass(190); e=logo((0,0,1.95),1.7); P=px(e,1.7,252,118,.12); w=M('hw',WH,.8,sheen=.6); pk=M('hp',(.9,.32,.42),.7)
    for q in(-1,1): X=P.x+.18*q; sph((X,P.y,P.z+.52),.6,w,(.3,.2,1),(0,.17*q-.1,0)); sph((X,P.y-.09,P.z+.52),.45,pk,(.25,.12,1),(0,.17*q-.1,0))
    egg((-1.8,-1.1,.5),.55,mat('e1',YE,.3,coat=.6),(.1,.4,0)); egg((1.85,-1,.5),.55,mat('e2',TU,.3,coat=.6),(.1,-.4,0)); egg((1.2,-1.5,.36),.4,mat('e3',PK,.3,coat=.6),(.1,.5,0))
def o2():
    reset((.2,.42,.14),(.9,1,.9)); camera(3.1,86.4,60); grass(200,4); CC=(YE,TU,PK,OR,PK,TU,YE)
    def d(b,i):
        bunny(b)
        if i>3: x,y,z=b['hands'][0]; X=b['head'][0]; egg((X,y-.1,z+.12),.36,mat('oe%d'%i,CC[i],.3,coat=.7)); [tor((X,y-.1,z+.12+k),.285,.022,M('es',WH,.4)) for k in(-.08,.1)]
    team(d,base=.0)
def o3():
    reset((.3,.12,.03),(1,.85,.65)); ch=mat('c1',(.085,.03,.012),.32,coat=.45); c2=mat('c2',(.17,.065,.025),.35,coat=.4); wc=mat('c3',(.78,.6,.38),.38,coat=.4); logo((0,0,2.1),1.7,ch,c2,wc,ch,turn=-.2,thick=.13); fo=mat('fo',GO,.24,1); r=random.Random(3); n=54; V=[];Fc=[]
    for j in range(7):
        for i in range(n): a=2*math.pi*i/n; R=1.35+j*.11+.1*r.uniform(-1,1)*(j>1); V.append((R*math.cos(a),.24+(.02*j)-.16*math.sin(j*.5)+.08*r.uniform(-1,1),2.1+R*math.sin(a)))
    for j in range(6):
        for i in range(n): Fc.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    me=bpy.data.meshes.new('fo'); me.from_pydata(V,[],Fc); o=LINK(bpy.data.objects.new('fo',me)); me.materials.append(fo); o.modifiers.new('s','SOLIDIFY').thickness=.015; [egg((x,y,.4),.42,M('g%d'%i,c,.28,1),(.2,.9*q,0)) for i,(x,y,c,q) in enumerate(((-1.75,-1.2,(.85,.08,.05),1),(-.95,-1.6,(.1,.3,.8),-1),(1.0,-1.55,GO,1),(1.8,-1.15,(.1,.5,.15),-1)))]
def o4():
    reset((.02,.22,.26),(.75,.95,1)); egg((0,0,2.1),2.05,logomat('ei',(.8,.12,.012),.2,1,1.0,(0,0,1.95))); w=mat('w',WH,.35,coat=.5); bk=mat('k',BK,.3,coat=.5); R=lambda z:2.05*.78*math.sqrt(max(0,1-((z-2.1)/2.05)**2))*(1-.18*max(0,(z-2.1)/2.05))
    for z in(.72,3.35): [sph(((R(z+.1*math.sin(a*9))+.0)*math.cos(a),(R(z+.1*math.sin(a*9)))*math.sin(a),z+.1*math.sin(a*9)),.085,w) for a in [k*math.pi/28 for k in range(56)]]; [tor((0,0,z+q),R(z+q)-.005,.035,bk) for q in(-.28,.28)]
    grass(170,6)
def o5():
    reset((.1,.3,.6),(1,.95,.8)); camera(2.9,86.8,58); sh=mat('sch',(.85,.78,.66),.5,coat=.3); b=bear((0,.05,.75),1.5,arms='up',mouth='open')
    def shell(p,s,cut,up,rot):
        import bmesh; me=bpy.data.meshes.new('s'); V=[];Fc=[]; n=60; J=18; r=random.Random(4); zz=[(.13 if i%4<2 else -.11)+r.uniform(-.05,.05) for i in range(n)]
        for j in range(J+1):
            for i in range(n):
                a=2*math.pi*i/n; T=cut+zz[i]*.55; th=j/J*T; V.append((s*.92*math.sin(th)*math.cos(a),s*.92*math.sin(th)*math.sin(a),(1 if up else -1)*s*math.cos(th)))
        for j in range(J):
            for i in range(n): Fc.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
        me.from_pydata(V,[],Fc); o=LINK(bpy.data.objects.new('s',me)); me.materials.append(sh); o.location=p; o.rotation_euler=rot; o.modifiers.new('s','SOLIDIFY').thickness=.05; [setattr(q,'use_smooth',True) for q in me.polygons]
    shell((0,-.05,1.62),1.6,1.42,False,(0,0,0)); shell((b['top'][0],b['top'][1]+.05,b['top'][2]-.55),.98,1.05,True,(.05,.2,0)); cyl((0,-1.53,1.0),.5,.02,logomat('es',(.85,.78,.66),.4,.3,.5,(0,-1,1.0)),(math.pi/2+.36,0,0),64); grass(160,2)
def o6():
    reset((.45,.2,.35),(1,.9,.9)); camera(2.9,86.8,58); b=bear((0,.7,1.0),1.42,arms='front',mouth='smile'); bunny(b); m=mat('ko',(.45,.24,.08),.6); [tor((0,-.75,.2+k*.18),1.35+.06*k,.095,m) for k in range(7)]; [tube([(1.32*math.cos(a),-.75+1.32*math.sin(a),.1),(1.76*math.cos(a),-.75+1.76*math.sin(a),1.4)],.05,m) for a in [k*math.pi/13 for k in range(26)]]; CC=(OR,TU,YE,PK,WH,OR,TU); [egg((1.1*math.cos(a),-.8+.95*math.sin(a),1.52),.5,M('ke%d'%i,CC[i],.28,coat=.7),(.3*math.sin(i),.3*math.cos(i*2),0)) for i,a in enumerate([k*2*math.pi/7+.2 for k in range(7)])]; egg((0,-1.45,1.85),.68,logomat('le',(.82,.8,.75),.3,.6,.4,(0,-1,1.8))); grass(120,4)
# ================================================================ Sommer
def s1():
    reset((.02,.42,.68),(.7,.95,1)); beach(); e=logo((0,.1,2.1),1.7); P=px(e,1.7,292,166,.21); bk=M('sg',BK,.06,coat=1)
    fr=M('fr',(1,.55,.05),.25,coat=1); mi=mat('mi',(.02,.35,.75),.03,1)
    for q,s in((-1,1),(1,.92)): box((P.x+.33*q-.05,P.y-.06,P.z+.02),(.6*s,.07,.4*s),fr,(0,0,-.12),.12); box((P.x+.33*q-.05,P.y-.1,P.z+.02),(.5*s,.06,.3*s),mi,(0,0,-.12),.1)
    tube([(P.x-.12,P.y-.1,P.z+.08),(P.x+.05,P.y-.1,P.z+.08)],.045,fr); tube([(P.x-.64,P.y-.02,P.z+.08),(P.x-.95,P.y+.1,P.z+.14)],.045,fr); y=(1,.62,.05); sph((1.75,3,4.6),.62,mat('so',y,emit=3)); [tube([(1.75+.85*math.cos(a),3,4.6+.85*math.sin(a)),(1.75+1.15*math.cos(a),3,4.6+1.15*math.sin(a))],.06,mat('sr',y,emit=3)) for a in [k*math.pi/5 for k in range(10)]]
    ball((-1.7,-1.4,.55),.42,mat('b',WH,.3,coat=.6)); st=mat('ss',(.95,.3,.1),.6); [tube([(1.65,-1.3,.42),(1.65+.42*math.cos(a),-1.3+.1*math.sin(a),.42+.36*math.sin(a))],.1,st) for a in [k*2*math.pi/5+.31 for k in range(5)]]
def s2():
    reset((.02,.4,.66),(.8,.95,1)); camera(3.1,86.4,60); beach()
    def d(b,i): (shades(b,(BK,(.7,.03,.2),(.02,.3,.6))[i%3]) if i%3!=1 else None); (cap(b,(OR,BK,WH)[i%3]) if i%2 else None)
    team(d,base=.12); n=12; 
    ball((-1.9,-1.8,.5),.34,M('bb',YE,.3,coat=.6)); stick((2.25,-1.2,.45),(0,-.08,0),M('kk',BK,.3,coat=.6),M('oo',YE,.35),3.0)
def s3():
    reset((.8,.24,.3),(1,.9,.85)); wo=mat('ho',(.66,.42,.2),.65); box((0,0,.75),(.42,.16,1.7),wo,(0,0,0),.08); logo((0,0,2.75),1.68,mat('g1',(.32,.03,.12),.18,coat=1,trans=.25),mat('g2',(1,.38,.03),.15,coat=1,trans=.3),mat('g3',(.95,.9,.82),.3,coat=.8),mat('g4',(.12,.03,.03),.22,coat=1),thick=.13); pi=mat('dr',(.32,.03,.12),.15,coat=1); [tube([(x,-.12,z+.25),(x,-.14,z)],.085,pi) for x,z in((-.95,1.05),(-.55,.78),(.75,.92))]; [sph((x,-.14,z),.115,pi,(1,1,1.3)) for x,z in((-.95,1.02),(-.55,.74),(.75,.88))]; cyl((.1,-.4,.02),.75,.03,pi); r=random.Random(3); [box((r.uniform(-2.2,2.2),r.uniform(-1.6,.6),.17),(.34,.34,.34),mat('eis%d'%i,(.85,.95,1),.05,trans=.85,ior=1.2,coat=1),(r.uniform(0,.4),r.uniform(0,.4),r.uniform(0,3)),.05) for i in range(9)]
def s4():
    reset((.03,.45,.6),(1,.9,.7)); camera(4.2,79,58); s=M('sand',(.72,.5,.25),.95); s2=mat('sa2',(.5,.32,.14),.95); sph((0,1.2,-7.3),8,s,(1.6,1.4,.97)); t=mat('sa3',(.86,.66,.38),.95); logo((0,.2,1.9),1.62,s,s2,t,s,turn=-.1,tilt=-.28,thick=.13); r=random.Random(6); [sph((r.uniform(-2.8,2.8),r.uniform(-2.2,-.9),r.uniform(.12,.3)),r.uniform(.03,.09),s) for _ in range(120)]
    o=M('ei',OR,.35,coat=.5); cyl((-1.85,-1.5,.72),.4,.85,o,(0,0,0),48,.55); tor((-1.85,-1.5,1.14),.55,.05,o); tube([(-2.38,-1.5,1.12),(-2.3,-1.6,1.75),(-1.85,-1.62,1.92),(-1.4,-1.6,1.75),(-1.32,-1.5,1.12)],.035,M('hk',WH,.4)); sph((-1.85,-1.5,1.12),.5,s,(1,1,.3)); tube([(1.9,-1.6,.3),(1.75,-1.3,1.35)],.055,M('sg2',TU,.35)); box((1.93,-1.66,.32),(.42,.07,.5),M('sg2',TU,.35),(.28,.13,0),.03)
def s5():
    reset((.02,.05,.22),(.85,.85,1)); camera(3.05,86.2,58); b=bear((0,.2,0),1.42,arms='up',mouth='open'); go=mat('go',GO,.13,1); X,Y,Z=0,b['hands'][0][1],b['hands'][0][2]+.12; pr=[(0,0),(.42,0),(.42,.09),(.2,.16),(.1,.3),(.1,.45),(.3,.55),(.72,.8),(.86,1.15),(.88,1.55),(.93,1.58),(.88,1.6),(.82,1.55),(.74,1.15),(.5,.8),(0,.7)]; n=72; V=[];Fc=[]
    for r,z in pr:
        for i in range(n): a=2*math.pi*i/n; V.append((X+r*math.cos(a),Y+r*math.sin(a),Z+z*.95-.05))
    for j in range(len(pr)-1):
        for i in range(n): Fc.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    me=bpy.data.meshes.new('p'); me.from_pydata(V,[],Fc); o=LINK(bpy.data.objects.new('p',me)); me.materials.append(go); [setattr(p,'use_smooth',True) for p in me.polygons]; q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=2
    [tube([(X+.82*q,Y,Z+1.3),(X+1.3*q,Y,Z+1.35),(X+1.28*q,Y,Z+.85),(X+.62*q,Y,Z+.7)],.06,go) for q in(-1,1)]
    for q in(-1,1): h=b['hands'][0 if q<0 else 1]; tube([h,(X+.42*q,Y-.1,Z+.35)],.2,M('bf',F0,.85)); sph((X+.42*q,Y-.12,Z+.4),.24,M('bf',F0,.85))
    confetti(210,4,(OR,GO,WH))
def s6():
    reset((.01,.42,.55),(.65,.95,1)); camera(3.0,85.4,58); wa=mat('wa',(.02,.5,.65),.05,trans=.4,ior=1.33,coat=1); sph((0,0,-7.3),8,wa,(1.6,1,1)); b=bear((0,.05,.15),1.45,arms='wave',mouth='open'); shades(b); cap(b,OR)
    for i in range(12): a0=i*math.pi/6; tube([(1.62*math.cos(a0+k*math.pi/36),1.4*math.sin(a0+k*math.pi/36),1.1) for k in range(7)],.5,M('ri%d'%(i%2),(OR,WH)[i%2],.25,coat=.8),10)
    cyl((0,-1.915,1.12),.36,.03,logomat('rl',(0,0,0),.3,.7,.36,(0,-1,1.12)),(math.pi/2,0,0),64); ball((1.85,-1.5,.95),.42,M('yb',YE,.3,coat=.6)); r=random.Random(3); [tor((x,y,.72+z),R,.02,M('wv',WH,.3)) for x,y,z,R in((0,0,-.05,2.5),(1.85,-1.5,-.08,.6))]
# ================================================================ Vereinsfoto-Rahmen (das Foto selbst kommt erst in der App dazu, hier ist an der Stelle ein Loch)
def foto(ev):
    from bpy_extras.object_utils import world_to_camera_view as wc
    import json as J
    A={'w':((.03,.09,.24),(.4,.55,.9)),'f':((.16,.02,.34),(.9,.6,1)),'o':((.12,.38,.16),(.85,1,.95)),'s':((.02,.42,.68),(.75,.95,1)),'si':((.03,.03,.14),(.45,.4,.8)),'se':((.06,.22,.5),(.95,.95,1)),'au':((.1,.4,.68),(1,1,.95)),'ag':((.25,.01,.02),(.9,.6,.5)),'ra':((.05,.02,.1),(.5,.35,.6))}[ev]; reset(*A); sc=bpy.context.scene; sc.render.resolution_x=1210; sc.render.resolution_y=855; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.film_transparent=True
    c=sc.camera; c.location=(0,-12,2.05); c.rotation_euler=(math.pi/2,0,0); c.data.lens=66; c.data.dof.use_dof=False; W,H,Z=4.95,1.905,1.745
    fr=mat('ra',{'w':(.75,.74,.7),'f':(.95,.6,.02),'o':(.8,.78,.72),'s':(.6,.36,.15),'si':(.95,.6,.12),'se':(.75,.74,.7),'au':(.5,.3,.12),'ag':(.8,.79,.75),'ra':(.4,.2,.08)}[ev],.4,coat=.4); r=random.Random(5); t=.2
    [box((0,-1,Z+q*(H/2+t/2)),(W+2*t,.2,t),fr,(0,0,0),.05) for q in(-1,1)]; [box((q*(W/2+t/2),-1,Z),(t,.2,H-.004),fr,(0,0,0),.05) for q in(-1,1)]
    ho=mat('ho',(0,0,0)); n=ho.node_tree; n.nodes.clear(); a=n.nodes.new('ShaderNodeHoldout'); o=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(a.outputs[0],o.inputs[0]); bpy.ops.mesh.primitive_plane_add(size=1,location=(0,-.98,Z),rotation=(math.pi/2,0,0)); q=last(ho,False); q.scale=(W+.1,H+.1,1); q.visible_shadow=False; q.visible_diffuse=False; q.visible_glossy=False
    top=Z+H/2+t
    for i,x in enumerate((-1.65,-.55,.55,1.65)):
        b=bear((x,-.35,top-1.5-.06*(i in(0,3))),.87,arms='hang',badge=False,mouth='open' if i%2 else 'smile'); [sph((x+.3*p,-1.08,top+.03),.14,M('bf',F0,.85),(1,.9,.8)) for p in(-1,1)]
        if ev=='w': hat(b)
        if ev=='f': (wig(b,((OR,YE,PK),(TU,(.1,.5,.9)))[i%2],i),nose(b)) if i in(0,2) else cone(b,(PK,TU)[i//2],YE)
        if ev=='o': bunny(b)
        if len(ev)==2:
            import ev6 as X
            {'si':lambda:(cone(b,(PK,GO,TU,OR)[i],WH)),'se':lambda:X.tricorn(b,((.35,.015,.03),X.ZH)[i%2]),'au':lambda:X.hiker(b),'ag':lambda:cap(b,(X.SR,WH)[i%2]),'ra':lambda:X.beanie(b,(X.VI,OR,TU,YE)[i])}[ev]()
        if ev=='s': (shades(b),cap(b,(OR,WH)[i//2]) if i%2 else None)
    if ev=='w': sn=SN(); [sph((r.uniform(-W/2-.2,W/2+.2),-1,top+.0),r.uniform(.07,.13),sn,(1.5,1,.6)) for _ in range(60)]; snowflakes(110,sn,5); [sph((-W/2-.1+(W+.2)*i/22,-1.13,Z-H/2-.1+.05*math.sin(i*1.4)),.06,mat('li%d'%i,((1,.12,.02),(1,.6,.1),(.05,.4,1),(.1,.8,.2))[i%4],emit=8)) for i in range(23)]
    if ev=='f': confetti(190,3); [tube([(q*2.95,-1.2,.1+k*.0),(q*3.2,-1.2,1.0),(q*2.85,-1.2,1.9),(q*3.2,-1.2,2.8),(q*2.9,-1.2,3.7)],.055,M('sx%d'%q,(TU,PK)[q>0],.4)) for q in(-1,1) for k in(0,)]
    if ev=='o': [egg((x,-1.35,.5),.34,mat('fe%d'%i,(YE,TU,PK,OR,TU,PK)[i],.28,coat=.7),(0,.25*(-1)**i,0)) for i,x in enumerate((-2.75,-2.25,-1.9,1.95,2.35,2.8))]; [tube([(x,-1.25-.1*r.random(),.2),(x+r.uniform(-.1,.1),-1.3,.2+r.uniform(.25,.5))],.02,M('gg%d'%(int(x*9)%2),((.05,.28,.03),(.12,.42,.05))[int(x*9)%2],.6),1) for x in [r.uniform(-3.2,3.2) for _ in range(150)]]
    if ev=='s': [sph((x,-1.2,.05),.5,sand2(),(1.9,.8,.55)) for x in(-2.8,-1.4,0,1.4,2.8)]; ball((-2.55,-1.5,.62),.32,M('bb',WH,.3,coat=.6)); ball((2.6,-1.5,.58),.28,M('bb2',YE,.3,coat=.6))
    if ev in('si','ag'):
        n0=set(bpy.data.objects); confetti(200,3,(GO,WH,PK,TU) if ev=='si' else (WH,(.75,.012,.015)))
        for q in set(bpy.data.objects)-n0:
            if q.location.y<.6 and abs(q.location.x)<3.4: bpy.data.objects.remove(q)
    if ev=='au': [tube([(x,-1.25-.1*r.random(),.2),(x+r.uniform(-.1,.1),-1.3,.2+r.uniform(.25,.5))],.02,M('gg',(.08,.35,.04),.6),1) for x in [r.uniform(-3.2,3.2) for _ in range(150)]]
    bpy.context.view_layer.update(); p=wc(sc,c,Vector((-W/2,-1.1,Z+H/2))); u=wc(sc,c,Vector((W/2,-1.1,Z-H/2))); print('RECHTECK',ev,[round(v,4) for v in(p.x,1-p.y,u.x-p.x,p.y-u.y)],flush=True)
def w7(): foto('w')
def f7(): foto('f')
def o7(): foto('o')
def s7(): foto('s')
if __name__=='__main__':
    ALL=[k+str(i) for k in 'wfos' for i in range(1,8)]; only=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2]!='alle' else ALL
    for k in only:
        t=time.time(); C.clear()
        import evlib as E; E._ball=None if E._ball is None else E._ball
        try:
            globals()[k](); sc=bpy.context.scene; sc.render.resolution_percentage=40 if E.SAMPLES<20 else 80; sc.render.filepath=E.OUT+k+('.png' if k[1]=='7' else '.jpg'); bpy.ops.render.render(write_still=True); print('FERTIG',k,round(time.time()-t,1),flush=True)
        except Exception as e:
            import traceback; print('FEHLER',k,repr(e)[:200],traceback.format_exc().split('\n')[-4],flush=True)
