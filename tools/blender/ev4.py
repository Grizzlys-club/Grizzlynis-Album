import sys; sys.path.insert(0,'/home/claude/work')
import ev3; from ev3 import *; from ev3 import SN
import evlib as E
def tree(x,y,h,m,sn=None):
    for k in range(4): cyl((x,y,.35+h*(.12+k*.2)),h*(.33-.065*k),h*.34,m,v=20,r2=.02); sn and cyl((x,y,.35+h*(.2+k*.2)),h*(.2-.04*k),h*.19,sn,v=20,r2=.015)
# ---- Weihnachten
def w8():
    reset((.12,.012,.02),(.9,.6,.4)); g=mat('g',(.012,.12,.04),.35,coat=.6); o=mat('o',OR,.3,coat=.6); w=mat('w',WH,.35,coat=.5)
    for lv,(n,R) in enumerate(((8,1.5),(7,1.18),(5,.84),(3,.45))):
        for i in range(n): a=2*math.pi*i/n+lv*.5; ball((R*math.cos(a),R*math.sin(a),.45+lv*.72),.47,[g,g,o,g,w][(i*2+lv)%5],(a,lv,.3))
    logo((0,-.1,3.75),.78,mat('gr',(.9,.52,.1),.2,1)); [sph((math.cos(t)*(1.85-.44*t/3.1),math.sin(t)*(1.85-.44*t/3.1),.35+t*.2),.07,M('li',(1,.62,.2),emit=14)) for t in [k*.42 for k in range(34)]]; go=M('go',GO,.18,1); gift((-1.85,-1.0,0),.75,mat('r',OR,.35,coat=.4),go,.4); gift((1.9,-1.05,0),.62,mat('bk',BK,.35,coat=.5),mat('oo',OR,.3),-.3)
def w9():
    reset((.02,.1,.06),(1,.8,.6)); camera(2.9,86.8,58); o=mat('o',OR,.3,coat=.6); go=M('go',GO,.16,1); b=bear((0,.1,.55),1.45,arms='up',mouth='open'); hat(b); s=2.7; box((0,0,.95),(s,s*.8,1.9),o); [box((x,y,1.95),(a,c,.16),o,(r,0,0)) for x,y,a,c,r in((0,-1.3,s,.6,.6),(0,1.3,s,.6,-.6))]; [box((q*1.55,0,1.98),(.6,s*.8,.12),o,(0,.55*q,0)) for q in(-1,1)]; box((-.95,-.02,.95),(.3,s*.8+.06,1.93),go,(0,0,0),.01); box((.95,-.02,.95),(.3,s*.8+.06,1.93),go,(0,0,0),.01); cyl((0,-1.1,.98),.62,.05,logomat('lg2',(0,0,0),.3,.5,.62,(0,-.5,.98)),(math.pi/2,0,0),64); confetti(130,4,(GO,OR,WH,RD))
def w10():
    reset((.02,.12,.3),(.5,.75,1)); sn=SN(); drift(sn); ic=mat('i1',(.45,.8,1),.08,trans=.75,ior=1.3,coat=1); logo((0,0,2.1),1.7,ic,mat('i2',(.75,.92,1),.25,trans=.4,ior=1.3),mat('i3',(.95,.98,1),.3,coat=.6),mat('i4',(.12,.42,.75),.06,trans=.55,ior=1.3,coat=1),turn=-.2,thick=.14); r=random.Random(5)
    for i in range(24): a=math.pi*(1.08+.84*i/23); x,z=1.7*math.cos(a),2.1+1.7*math.sin(a); L=r.uniform(.2,.62); cyl((x,-.02,z-L/2+.04),r.uniform(.05,.09),L,ic,(math.pi,0,0),12,.005)
    snowflakes(130,sn,4); [box((x,y,.2),(s,s,s),ic,(r.random(),r.random(),r.random()),.05) for x,y,s in((-1.9,-1.2,.5),(1.75,-1.35,.42),(-1.2,-1.6,.3),(2.2,-.8,.35))]
def w11():
    reset((.03,.05,.16),(.45,.55,.95)); camera(2.7,87.4,56); sn=SN(); drift(sn); goal((0,1.0,0),1.5,M('gr',(.6,.02,.02),.3,coat=.5),M('nt',WH,.6)); b=bear((0,0,.02),1.45,BK,arms='wave',mouth='open',trim=OR); hat(b); [box(((.3*q)*1.45,-.42,.6),(.5,.22,.95),M('pd',OR,.5),(0,0,0),.08) for q in(-1,1)]; h=b['hands'][1]; ball((h[0]+.15,h[1]-.3,h[2]+.2),.32,M('b',WH,.3,coat=.6)); [sph((-2.2+i*.4,.95,2.72+.1*math.cos(i*1.6)),.08,M('l%d'%(i%3),(OR,(1,.7,.2),(.1,.6,.9))[i%3],emit=9)) for i in range(12)]; snowflakes(120,sn,9)
def w12():
    reset((.1,.012,.016),(.6,.35,.25)); go=M('go',GO,.18,1); logo((0,.55,2.35),1.42); nd=[mat('n%d'%i,c,.6) for i,c in enumerate(((.01,.1,.035),(.02,.17,.05)))]; r=random.Random(2)
    for i in range(520): a=r.uniform(0,6.28); q=1.75+r.uniform(-.3,.3); x,y,z=q*math.cos(a),-.1+.8*q*math.sin(a),.35+r.uniform(-.12,.2); tube([(x,y,z),(x+r.uniform(-.3,.3),y+r.uniform(-.25,.25),z+r.uniform(.02,.32))],.022,nd[i%2],1)
    for i,(x,y) in enumerate(((-1.55,-.75),(-.55,-1.35),(.55,-1.35),(1.55,-.75))): cyl((x,y,.95),.24,.95,M('ke',OR,.4,coat=.3),v=40,bev=.03); sph((x,y,1.62),.1,M('fl',(1,.6,.15),emit=30),(.75,.75,1.7)); tor((x,y,.52),.28,.05,go)
    [sph((1.75*math.cos(a),-.1+1.4*math.sin(a),.62),.13,M('be%d'%(k%2),(RD,GO)[k%2],.2,(0,1)[k%2],coat=.8)) for k,a in enumerate([i*.42 for i in range(15)])]
def w13():
    reset((.04,.12,.28),(.55,.7,1)); camera(2.8,87,58); sn=SN(); drift(sn); C['bf']=mat('bf',(.86,.9,.95),.95,sheen=.6); C['bl']=mat('bl',(.8,.86,.93),.95); b=bear((0,0,.02),1.55,(.84,.88,.94),arms='hang',badge=True,shorts=(.84,.88,.94)); x,y,z=b['V'](0,-.05,1.68); tor((x,y,z),.72,.2,M('sc',OR,.85,sheen=.6)); box((x+.5,y-.62,z-.55),(.3,.12,1.0),M('sc',OR,.85),(0,.1,0)); hx,hy,hz=b['top']; k=mat('zy',BK,.35,coat=.4); cyl((hx,hy,hz+.02),.85,.08,k,(0,.1,0)); cyl((hx+.04,hy,hz+.5),.55,.95,k,(0,.1,0),bev=.04); cyl((hx+.01,hy,hz+.17),.565,.18,M('ob',OR,.4),(0,.1,0)); [tree(q,2.2,h,M('tg',(.012,.12,.05),.7),sn) for q,h in((-2.4,2.9),(2.5,3.4))]; stick((1.7,-.6,.35),(0,-.1,0),M('kk',(.3,.14,.05),.6),M('oo',OR,.35),4.0); snowflakes(130,sn,3)
# ---- Fasnacht
def f8():
    reset((.02,.16,.2),(1,.75,.5)); camera(2.9,86.8,58); b=bear((0,0,.02),1.6,(.55,.03,.03),arms='hip',mouth='open',shorts=(.05,.05,.12)); s=1.6; x,y,z=b['face']; k=M('pk',BK,.5); sph((x+.215*s,y-.05*s,z-.02),.17*s,k,(1,.35,1)); tube([(x+.62*s,y+.5*s,z-.08),(x+.2*s,y-.09*s,z+.12*s),(x-.25*s,y+.02*s,z+.35*s),(x-.55*s,y+.4*s,z+.45*s)],.03*s,k); hx,hy,hz=b['top']; cyl((hx,hy,hz-.02),.62*s,.5,k,v=48,r2=.45*s); h=sph((hx,hy-.12*s,hz+.26),.72*s,k,(1.05,.2,.55)); d=cyl((hx,hy-.29*s,hz+.3),.26*s,.03,logomat('ph',(0,0,0),.4,.3,.26*s,(hx,hy,hz+.3)),(math.pi/2-.05,0,0),48); go=M('go',GO,.2,1); tor((x-.53*s,y+.28*s,z+.18*s),.09*s,.022*s,go,(0,math.pi/2,0)); ch=mat('tr',(.28,.12,.04),.6); box((-1.85,-.9,.42),(1.1,.75,.7),ch); [box((-1.85+q*.4,-.9,.43),(.1,.79,.74),go,(0,0,0),.01) for q in(-1,1)]; [ball((-1.85+.3*math.cos(a),-.95+.2*math.sin(a),.95),.24,M('gb',GO,.16,1),(a,1,0)) for a in(0,1.3,2.6,3.9,5.2)]; confetti(150,8)
def f9():
    reset((.2,.015,.03),(1,.75,.4)); camera(2.9,86.8,58); b=bear((0,0,.02),1.6,arms='hip',mouth='smile'); s=1.6; crown(b); go=M('go',GO,.18,1); r2=mat('mt',(.5,.01,.03),.75,sheen=.6); w=M('he',WH,.95,sheen=.8)
    import bmesh; V=[];Fc=[]
    for j in range(12):
        t=j/11
        for i in range(25): a=math.pi*(-.12+1.24*i/24); R=(.62+.62*t+.05*math.sin(i*1.9)*t)*s; V.append((R*math.cos(a),.1+.8*R*math.sin(a),(1.62-1.55*t)*s))
    for j in range(11):
        for i in range(24): Fc.append((j*25+i,j*25+i+1,(j+1)*25+i+1,(j+1)*25+i))
    me=bpy.data.meshes.new('m'); me.from_pydata(V,[],Fc); o=LINK(bpy.data.objects.new('m',me)); me.materials.append(r2); o.modifiers.new('s','SOLIDIFY').thickness=.06; [setattr(p,'use_smooth',True) for p in me.polygons]; tor(b['V'](0,-.02,1.62),.62*s,.13*s,w); [sph((V[j*25+e][0],V[j*25+e][1],V[j*25+e][2]),.13*s*.9,w) for j in range(0,12) for e in(0,24)]
    h=b['hands'][1]; stick((2.0,-.75,.3),(0,-.02,0),go,go,4.3); ball((2.0,-.75,4.75),.28,M('zo',OR,.25,coat=.8)); confetti(120,3,(GO,WH,OR))
def f10():
    reset((.05,.02,.25),(.6,.5,1)); camera(2.9,86.8,58); b=bear((0,0,.02),1.55,(.12,.04,.4),arms='wave',mouth='open',shorts=(.12,.04,.4)); s=1.55; x,y,z=b['top']; m=mat('zh',(.12,.04,.4),.6,sheen=.3); go=M('go',GO,.2,1,emit=.4); cyl((x,y,z),.85*s*.8,.08,m); cyl((x+.05,y,z+.85),.5*s*.9,1.7,m,(0,.1,0),48,.03); r=random.Random(4); [cyl((x+.05+.1*q[1]+q[0]*.42*(1-q[1]*.75),y-.62*(1-q[1]*.72)*s*.62,z+.15+q[1]*1.4),.1,.03,go,(math.pi/2,q[0],0),5) for q in((-.6,.1),(.3,.08),(-.1,.32),(.4,.35),(-.35,.55),(.1,.7))]; h=b['hands'][1]; tube([h,(h[0]+.35,h[1]-.25,h[2]+.85)],.04,M('zs',BK,.3,coat=.7)); st=(h[0]+.38,h[1]-.27,h[2]+.95); sph(st,.13,M('zl',(1,.7,.2),emit=25)); e=logo((-1.42,-1.0,1.0),.6,turn=.25); [sph((-1.42+.85*math.cos(a),-1.0,1.0+.85*math.sin(a)),.05,M('gz',(1,.75,.3),emit=14)) for a in [k*.57 for k in range(11)]]; [sph((r.uniform(-2.6,2.6),r.uniform(-1,1.8),r.uniform(.6,5)),r.uniform(.02,.055),M('gz',(1,.75,.3),emit=14)) for _ in range(70)]
def f11():
    reset((.05,.06,.34),(.8,.7,1)); k=M('k',BK,.25,coat=.7); o=M('o',OR,.3,coat=.6); go=M('go',GO,.18,1); an=.62; R=(0,an,0); dx,dz=math.sin(an),math.cos(an); cyl((-.55,0,1.5),.72,2.7,o,R,64,.9); [tor((-.55+x*dx,0,1.5+x*dz),.76+.07*i,.09,go,R) for i,x in enumerate((-1.25,1.32))]; cyl((-1.05,-.95,.95),.85,.16,k,(math.pi/2,0,0),64,bev=.03); cyl((-1.05,-1.05,.95),.68,.04,logomat('rd',(0,0,0),.3,.6,.68,(-1.05,-.5,.95)),(math.pi/2,0,0),64); b=bear((.55,.0,2.05),.95,arms='up',mouth='open'); cone(b,PK,YE); r=random.Random(3); [ball((.9+t*.9+r.uniform(-.5,.5),r.uniform(-.7,.4),4.1+t*.7+r.uniform(-.5,.5)),.2,M('b%d'%i,(WH,YE,PK,TU,OR)[i%5],.3,coat=.5),(i,i,0)) for i,t in enumerate((.3,.7,1.0,1.4,-.9,-1.6,-2.2))]; confetti(230,12)
def f12():
    reset((.03,.005,.07),(.5,.2,.8)); ch=mat('cr',(.85,.85,.9),.07,1); logo((0,0,2.25),1.68,ch,mat('d1',(.8,.05,.5),.12,1),mat('d2',(1,.85,.4),.08,1),mat('d3',(.1,.35,.95),.1,1),turn=-.2,thick=.12); r=random.Random(7); sph((1.75,.6,4.55),.55,mat('dk',(.8,.8,.85),.15,1)); [box((1.75+.56*math.cos(u)*math.cos(v),.6+.56*math.sin(u)*math.cos(v),4.55+.56*math.sin(v)),(.1,.1,.1),ch,(v,u,0),.005) for v in [-1.3+.22*j for j in range(12)] for u in [k*.24 for k in range(26)]]; tube([(1.75,.6,5.1),(1.75,.6,7)],.02,ch); [sph((r.uniform(-3,3),r.uniform(1,3),r.uniform(.3,5.4)),r.uniform(.04,.13),M('dl%d'%(i%4),((1,.1,.6),(.1,.6,1),(1,.7,.1),(.5,.2,1))[i%4],emit=10)) for i in range(70)]
def f13():
    reset((.02,.1,.4),(1,.8,.6)); camera(2.7,88,58); b=bear((0,0,.02),1.6,OR,arms='hip',mouth='smile',shorts=RD); s=1.6; x,y,z=b['face']; m=mat('ma',(.5,.01,.02),.4); [sph((x+.215*q*s,y-.0*s,z-.0),.2*s,m,(1.25,.32,.8)) for q in(-1,1)]; [sph((x+.215*q*s,y-.075*s,z-.0),.085*s,M('bw2',WH,.2),(1.1,.5,.9)) for q in(-1,1)]; [sph((x+.215*q*s,y-.115*s,z-.0),.045*s,M('bd',(.006,.006,.007),.18),(1,.6,1)) for q in(-1,1)]; V=[];Fc=[]
    for j in range(14):
        t=j/13
        for i in range(21): u=i/20*2-1; V.append((u*(.5+1.35*t)*s+.25*t*t,(.35+.5*t+.1*math.sin(i*1.3+t*5)*t)*s,(1.62-1.15*t+.35*t*t+.1*u*math.sin(t*4))*s))
    for j in range(13):
        for i in range(20): Fc.append((j*21+i,j*21+i+1,(j+1)*21+i+1,(j+1)*21+i))
    me=bpy.data.meshes.new('c'); me.from_pydata(V,[],Fc); o=LINK(bpy.data.objects.new('c',me)); me.materials.append(mat('ca',(.5,.01,.02),.7,sheen=.5)); o.modifiers.new('s','SOLIDIFY').thickness=.03; [setattr(p,'use_smooth',True) for p in me.polygons]; tor(b['V'](0,0,1.6),.5*s,.07*s,M('go',GO,.2,1)); confetti(170,15)
# ---- Ostern
def o8():
    reset((.35,.2,.4),(1,.92,.9)); camera(2.6,88,60); grass(170,6)
    for i,(x,y,c) in enumerate(((-1.35,.3,TU),(1.35,.3,YE),(0,-.75,OR))):
        b=bear((x,y,.25),1.0,arms='up' if i!=2 else 'front',mouth='open' if i!=1 else 'smile'); bunny(b); m=mat('sh%d'%i,c,.3,coat=.6); V=[];Fc=[]; n=48
        for j in range(15):
            for k in range(n): a=2*math.pi*k/n; T=1.5+(.12 if k%4<2 else -.1); th=j/14*T; V.append((x+1.0*math.sin(th)*math.cos(a),y+1.0*math.sin(th)*math.sin(a),1.12-1.1*math.cos(th)))
        for j in range(14):
            for k in range(n): Fc.append((j*n+k,j*n+(k+1)%n,(j+1)*n+(k+1)%n,(j+1)*n+k))
        me=bpy.data.meshes.new('e'); me.from_pydata(V,[],Fc); o=LINK(bpy.data.objects.new('e',me)); me.materials.append(m); o.modifiers.new('s','SOLIDIFY').thickness=.04; [setattr(p,'use_smooth',True) for p in me.polygons]; cyl((x,y-.99,.95),.36,.02,logomat('se%d'%i,c,.3,.5,.36,(x,y-.5,.95)),(math.pi/2+.12,0,0),48)
def o9():
    reset((.42,.16,.02),(1,.85,.6)); nest(.45,1.55); egg((0,-.05,2.2),1.85,logomat('ge',GO,.14,.6,.9,(0,-.05,2.05))); m=bpy.data.materials['ge']; next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs['Metallic'].default_value=.85; [sph((r[0],r[1],r[2]),.05,M('gz',(1,.8,.4),emit=16)) for r in [(random.Random(i).uniform(-2.6,2.6),random.Random(i+50).uniform(-1.5,1),random.Random(i+99).uniform(1,5)) for i in range(34)]]; [egg((x,-1.35,.95),.36,M('ke%d'%i,c,.28,coat=.7),(.2,q,0)) for i,(x,c,q) in enumerate(((-.95,TU,.4),(.95,PK,-.4)))]; grass(110,3)
def tulip(x,y,h,c,g):
    tube([(x*.92,y,0),(x*.97,y,h*.5),(x,y,h)],.045,g); [sph((x+.12*math.cos(a),y+.12*math.sin(a),h+.27),.29,c,(.55,.55,1.05),(.12*math.sin(a),.12*math.cos(a),0)) for a in(0,1.57,3.14,4.71)]; tube([(x*.92,y,.05),(x+.18,y-.12,.5),(x+.2,y-.08,1.0)],.06,g)
def o10():
    reset((.14,.4,.55),(1,1,.9)); camera(2.8,87,58); b=bear((0,.2,.02),1.5,arms='front',mouth='smile'); g=M('tg',(.05,.28,.05),.5); CC=(OR,YE,PK,WH,(.4,.1,.7)); r=random.Random(5); T=[M('tu%d'%i,c,.4,coat=.2) for i,c in enumerate(CC)]; [tulip(x,y,h,T[i%5],g) for i,(x,y,h) in enumerate([(-2.4+.44*k,-1.4+.5*(k%2),.85+.5*r.random()+(.55 if abs(k-5.5)>3.4 else 0)) for k in range(12)])]; hx,hy,hz=b['top']; [sph((hx+.62*math.cos(a),hy+.6*math.sin(a),hz+.02),.17,T[i%5]) for i,a in enumerate([k*.449 for k in range(14)])]; p,q,z=b['V'](0,-.86,1.12); [tulip(p+dx*.8,q,z+h,T[i%5],g) for i,(dx,h) in enumerate(((-.42,.25),(0,.4),(.42,.25)))] if False else None; grass(150,8)
def o11():
    reset((.35,.6,.75),(1,1,.92)); r=random.Random(9); G=mat('hg',(.07,.28,.03),.85); e=logo((0,.1,2.1),1.72,G,mat('h2',(.75,.36,.02),.8),mat('h3',(.85,.82,.7),.8),mat('h4',(.025,.13,.02),.9),turn=-.12,thick=.12); bpy.context.view_layer.update(); ms=[M('gl%d'%i,c,.7) for i,c in enumerate(((.05,.25,.02),(.1,.4,.04)))]
    for i in range(420):
        a=r.uniform(0,6.28); q=r.uniform(.955,1.01); v=e.matrix_world@Vector((q*math.cos(a),q*math.sin(a),r.uniform(-.05,.1)))
        if v.z<4.2: tube([v,v+Vector((math.cos(a)*.1+r.uniform(-.06,.06),-r.uniform(0,.12),math.sin(a)*.1+r.uniform(0,.14)))],.018,ms[i%2],1)
    P=[M('bl%d'%i,c,.5) for i,c in enumerate((WH,PK,YE,(.35,.25,.85)))]; Y=M('bm',YE,.5)
    for i in range(26):
        a=i*2*math.pi/26+r.uniform(-.06,.06); c=e.matrix_world@Vector((1.02*math.cos(a),1.02*math.sin(a),.1)); s=r.uniform(.09,.14); [sph((c.x+s*math.cos(t),c.y-.05,c.z+s*math.sin(t)),s*.62,P[i%4],(1,.45,1)) for t in [k*1.257 for k in range(5)]]; sph((c.x,c.y-.1,c.z),s*.45,Y,(1,.6,1))
    grass(190,2); [egg((x,-1.35,.42),.42,M('ke%d'%i,c,.28,coat=.7),(.1,q,0)) for i,(x,c,q) in enumerate(((-1.7,PK,.4),(1.75,TU,-.4)))]
def o12():
    reset((.5,.35,.08),(1,.95,.8)); camera(2.8,87,58); b=bear((-.7,0,.02),1.4,arms='wave',mouth='open'); bunny(b); h=b['hands'][1]; m=M('lo',(.5,.27,.1),.5); tube([(h[0]-.3,h[1]-.1,h[2]-.35),(h[0]+.75,h[1]-.45,h[2]+.35)],.07,m); sph((h[0]+.95,h[1]-.5,h[2]+.42),.32,m,(1,1,.4)); egg((h[0]+.95,h[1]-.52,h[2]+.88),.46,logomat('le2',(.82,.8,.75),.3,.6,.3,(h[0]+.95,h[1]-.3,h[2]+.84))); [box((x,1.7,.75),(.22,.08,1.5),M('za',WH,.5),(0,0,0),.03) for x in [-3+.42*k for k in range(15)]]; [box((0,1.78,z),(6.6,.06,.14),M('za',WH,.5),(0,0,0),.02) for z in(.45,1.1)]; grass(180,5); [egg((x,-1.4,.38),.38,M('ke%d'%i,c,.28,coat=.7),(.1,q,0)) for i,(x,c,q) in enumerate(((-1.9,TU,.4),(1.3,PK,-.4),(1.95,YE,.3)))]
def o13():
    reset((.1,.35,.12),(1,.95,.75)); camera(2.8,87,58); b=bear((0,.25,.02),1.5,arms='front',mouth='open'); bunny(b); c=mat('ru',(.95,.24,.02),.45,coat=.3); g=M('kr',(.04,.3,.04),.6); an=1.15; x,y,z=b['V'](0,-.86,1.05); cyl((x+.1,y-.05,z),.02,2.9,c,(0,an,0),48,.44); [tor((x+.1+t*math.sin(an),y-.05,z+t*math.cos(an)),.235+.075*t*1.95/1.4,.018,M('rr',(.75,.15,.01),.5),(0,an,0)) for t in(-.7,-.2,.3,.8,1.2)]; ex,ez=x+.1+1.45*math.sin(an),z+1.45*math.cos(an); sph((ex,y-.05,ez),.43,c,(.5,1,1),(0,an-math.pi/2,0)); [tube([(ex,y-.05,ez),(ex+.45,y-.05+.2*q,ez+.3+.18*k),(ex+.6+.12*k,y-.05+.35*q,ez+.6+.3*k)],.06,g) for k in(-1,0,1,2) for q in(-1,1)]; grass(180,7); [cyl((x,y,.35),.02,.9,c,(math.pi,0,0),24,.2) and [tube([(x,y,.45),(x+.1*q,y,.9)],.035,g) for q in(-1,0,1)] for x,y in((-1.9,-1.2),(1.9,-1.3),(-2.3,.4))]
# ---- Sommer
def s8():
    reset((.01,.38,.6),(.8,.95,1)); camera(2.9,86.8,58); beach(); b=bear((-.45,0,.14),1.45,(.02,.4,.6),arms='wave',mouth='open',shorts=OR); shades(b); P=empty((1.45,.35,2.45),(0,.08,0)); L=logomat('bo',(.92,.9,.84),.15,1,.52,(0,0,0),squeeze=1); bd=sph((0,0,0),1,L,(.72,.09,2.35)); bd.parent=P; bd.location=(0,0,0); [box((0,-.0,0),(.05,.2,4.4),M('st',OR,.3),(0,0,0),.01)] ; o=bpy.context.object; o.parent=P; o.location=(0,.02,0)
    g=next(n for n in L.node_tree.nodes if n.type=='TEX_COORD').object; g.location=(1.45,.35,2.6); ball((-2.0,-1.3,.6),.36,M('b',YE,.3,coat=.6))
def s9():
    reset((.75,.25,.2),(1,.92,.85)); camera(2.9,86.8,58); b=bear((-.3,0,.02),1.5,arms='wave',mouth='open'); cap(b,WH); h=b['hands'][1]; x,y,z=h[0]+.35,h[1]-.3,h[2]+.15; wa=M('wa',(.62,.33,.1),.6); cyl((x,y,z),.03,1.0,wa,(0,0,0),40,.4); [ball((x+a,y+c,z+q),.4,M('gl%d'%i,cc,.35,coat=.4),(i,0,0)) for i,(a,c,q,cc) in enumerate(((-.25,0,.68,PK),(.28,-.05,.68,OR),(0,-.02,1.22,(.75,.55,.35))))]; sph((x,y,z+1.68),.11,M('ki',RD,.2,coat=1)); n=16; [tube([(-2.9+k*.62,1.9,5.0-.35*math.sin((k%4)/4*math.pi)),(-2.9+(k+1)*.62,1.9,5.0-.35*math.sin(((k+1)%4)/4*math.pi))],.02,M('w',WH,.5)) for k in range(9)]; [cyl((-2.6+k*.6,1.85,4.55),.2,.36,M('wi%d'%(k%3),(OR,WH,TU)[k%3],.5),(math.pi,0,0),3,.01) for k in range(9)]; ball((-1.95,-1.2,.36),.36,M('b',WH,.3,coat=.6))
def s10():
    reset((.02,.45,.68),(.85,.97,1)); beach(); m=logomat('wb',(.9,.88,.84),.12,1,1.02,(0,0,2.15)); sph((0,0,2.05),1.6,m)
    for i in range(6): a=i*math.pi/3+.26; [tube([(1.605*math.sin(t)*math.cos(a),1.605*math.sin(t)*math.sin(a),2.05+1.605*math.cos(t)) for t in [.05+k*.31 for k in range(11)]],.045,M('sr%d'%(i%2),(OR,TU)[i%2],.2,coat=1))] if math.sin(a)<-.2 and abs(math.cos(a))>.8 or math.sin(a)>0 else None
    [tor((0,0,2.05+q*1.2),1.06,.06,M('sr%d'%(q>0),(OR,TU)[q>0],.2,coat=1)) for q in(-1,1)]; st=M('ss',(.95,.3,.1),.6); [tube([(1.75,-1.3,.42),(1.75+.42*math.cos(a),-1.3+.1*math.sin(a),.42+.36*math.sin(a))],.1,st) for a in [k*2*math.pi/5+.31 for k in range(5)]]; r=random.Random(4); [sph((r.uniform(-2.2,2.2),r.uniform(-1.8,-.9),.32),r.uniform(.05,.1),M('mu%d'%(i%3),(WH,(1,.75,.6),(.9,.6,.5))[i%3],.3,coat=.6),(1.3,1,.5)) for i in range(14)]
def s11():
    reset((.02,.42,.62),(.9,.97,1)); camera(2.7,87.4,56); beach(); goal((0,1.0,.15),1.5,M('gr',(.75,.03,.02),.3,coat=.5),M('nt',WH,.6)); b=bear((0,0,.14),1.45,YE,arms='wave',mouth='open',shorts=TU); shades(b,(.6,.02,.1)); cap(b,OR); h=b['hands'][1]; ball((h[0]+.15,h[1]-.3,h[2]+.22),.32,M('b',WH,.3,coat=.6)); stick((-1.85,-.9,.45),(0,-.12,0),M('kk',BK,.3,coat=.6),M('oo',OR,.35),3.2)
def s12():
    reset((.95,.2,.03),(1,.55,.3)); y=mat('sn',(1,.42,.06),emit=1.7); cyl((0,2.8,2.5),2.45,.05,y,(math.pi/2,0,0),96); wa=mat('wa',(.5,.08,.12),.08,coat=1); box((0,3.0,.0),(14,6,.3),wa,(0,0,0),.02); logo((0,0,2.05),1.6)
    k=mat('pa',(.03,.012,.02),.7)
    for q in(-1,1):
        X=2.3*q; pts=[(X-.35*q*math.sin(t*.45),1.5,t) for t in [j*.45 for j in range(11)]]; tube(pts,.09,k); T=pts[-1]
        for a in [j*math.pi/4.5 for j in range(9)]:
            f=[(T[0]+math.cos(a)*r,T[1]+math.sin(a)*r*.5,T[2]+.4*math.sin(r*1.9)-.32*r*r) for r in [j*.2 for j in range(8)]]; tube(f,.03,k); [tube([f[j],(f[j][0]-math.sin(a)*u*.24+math.cos(a)*.08,f[j][1],f[j][2]-.24)],.026,k,1) for j in range(1,8) for u in(-1,1)]
def s13():
    reset((.01,.3,.48),(.55,.95,1)); camera(2.8,87,58); s=sand2(); sph((0,.6,-2.2),3,s,(1.9,1.4,.8)); b=bear((0,0,.18),1.5,arms='up',mouth='smile',shorts=TU); S=1.5; x,y,z=b['face']; box((x,y-.08*S,z),(.95*S,.16*S,.42*S),M('tm',OR,.3,coat=.6),(0,0,0),.1*S); box((x,y-.15*S,z),(.8*S,.08*S,.3*S),mat('gs',(.3,.8,.95),.03,trans=.3,coat=1),(0,0,0),.08*S); tube([(x+.62*S,y+.35*S,z-.35*S),(x+.78*S,y+.3*S,z+.1*S),(x+.72*S,y+.3*S,z+1.0*S)],.065*S,M('sc',YE,.3,coat=.6)); r=random.Random(5); bu=mat('bu',(1,1,1),0,trans=1,ior=1.05,coat=1); [sph((r.uniform(-2.5,2.5),r.uniform(-1.5,1),r.uniform(.8,5.2)),r.uniform(.05,.17),bu) for _ in range(38)]
    for i,(fx,fz,c,d) in enumerate(((-1.95,3.6,OR,1),(1.95,1.5,YE,-1),(-2.0,1.35,PK,1))): m=M('fi%d'%i,c,.35,coat=.6); sph((fx,-.7,fz),.32,m,(1.25,.5,.85)); cyl((fx-.5*d,-.7,fz),.26,.34,m,(0,math.pi/2*d,0),20,.02); sph((fx+.2*d,-.88,fz+.07),.06,M('bw2',WH,.2)); sph((fx+.22*d,-.93,fz+.07),.03,M('bd',(.006,.006,.007),.18))
    for x in(-2.3,-1.7,2.0,2.5): tube([(x,.7,.1),(x+.15,.7,.8),(x-.12,.7,1.5),(x+.1,.7,2.1)],.07,M('al',(.03,.35,.12),.6))
if __name__=='__main__':
    ALL=[k+str(i) for k in 'wfos' for i in range(8,14)]; only=sys.argv[2].split(',') if len(sys.argv)>2 else ALL
    for k in only:
        t=time.time(); C.clear()
        try:
            globals()[k](); sc=bpy.context.scene; sc.render.resolution_percentage=40 if E.SAMPLES<20 else 80; sc.render.filepath=E.OUT+k+'.jpg'; bpy.ops.render.render(write_still=True); print('FERTIG',k,round(time.time()-t,1),flush=True)
        except Exception as e:
            import traceback; print('FEHLER',k,repr(e)[:200],[l for l in traceback.format_exc().split('\n') if 'ev4' in l][-1:],flush=True)
