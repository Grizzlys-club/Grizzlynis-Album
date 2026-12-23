import sys; sys.path.insert(0,'/home/claude/work')
from ev4 import *; from ev3 import SN; from ev5 import wide
import ev3, evlib as E
R=random.Random
def em(n,c,e): return M(n,c,emit=e*(.2 if e>3 else .5))
def firework(x,z,r,c,y=2.6,n=22,seed=1):
    q=R(seed); m=em('fw%s'%(c,),c,11)
    for i in range(n):
        a=i*2*math.pi/n; k=r*q.uniform(.85,1.08); p=[(x+math.cos(a)*k*t,y,z+math.sin(a)*k*t-.16*r*t*t) for t in(.28,.6,.85,1)]; tube(p,.016*r+.006,m,2); sph(p[-1],.05*r+.012,m)
def cam(z=2.85,t=86.9,l=58): camera(z,t,l)
def B(p=(0,0,.02),s=1.55,**k): return bear(p,s,**k)
def top(b,dy=0,dz=0): x,y,z=b['top']; return (x,y+dy,z+dz)
def tricorn(b,c=(.03,.05,.25),tr=GO):
    s=b['s']; x,y,z=b['top']; m=M('tk%s'%(c,),c,.7,sheen=.4); g=M('tg%s'%(tr,),tr,.3,.6); sph((x,y,z+.1*s),.42*s,m,(1,1,.75))
    for a in(-math.pi/2,math.pi/6,5*math.pi/6): 
        u=a+math.pi/3; P=[(x+.62*s*math.cos(a+d),y+.55*s*math.sin(a+d),z+(.02+.32*math.sin((d)/(2*math.pi/3)*math.pi))*s) for d in[i*2*math.pi/3/8 for i in range(9)]]; tube(P,.085*s,m); tube([(p[0]*1.0,p[1]-.02,p[2]+.08*s) for p in P],.022*s,g)
def beanie(b,c,c2=WH):
    s=b['s']; x,y,z=b['top']; m=M('be%s'%(c,),c,.95,sheen=.7); w=M('bw3%s'%(c2,),c2,.95,sheen=.7); sph((x,y+.02,z-.04*s),.47*s,m,(1.06,1,.85)); tor((x,y+.02,z-.05*s),.44*s,.09*s,w); sph((x,y,z+.42*s),.14*s,w)
def tophat(b,c=BK,band=OR):
    s=b['s']; x,y,z=b['top']; k=M('zh%s'%(c,),c,.35,coat=.4); cyl((x,y,z),.6*s,.05*s,k); cyl((x,y,z+.33*s),.38*s,.64*s,k,bev=.03); cyl((x,y,z+.11*s),.39*s,.12*s,M('zb%s'%(band,),band,.4))
def scarf(b,c): s=b['s']; x,y,z=b['V'](0,-.04,1.66); m=M('sc%s'%(c,),c,.9,sheen=.6); tor((x,y,z),.46*s,.12*s,m); box((x+.3*s,y-.48*s,z-.35*s),(.2*s,.08*s,.62*s),m,(0,.1,0))
def pack(b,c):
    s=b['s']; m=M('ru%s'%(c,),c,.7); [tube([b['V'](.3*q,-.42,1.62),b['V'](.36*q,-.58,1.3),b['V'](.42*q,-.4,.95)],.05*s,m) for q in(-1,1)]; sph(b['V'](0,.62,1.35),.52*s,m,(1.15,.7,1.2))
def grip(b,i,o=(0,-.1,0)): h=b['hands'][i]; return (h[0]+o[0],h[1]+o[1],h[2]+o[2])
def flag(p,w,h,m,wave=.12,mast=None):
    x,y,z=p; V=[];F=[]; n=16
    for i in range(n+1):
        for j in(0,1): V.append((x+w*i/n,y+wave*math.sin(i*.75),z-h*j+.05*math.sin(i*.6)))
    for i in range(n): F.append((2*i,2*i+2,2*i+3,2*i+1))
    me=bpy.data.meshes.new('fl'); me.from_pydata(V,[],F); uv=me.uv_layers.new(); 
    for l in me.loops: k=l.vertex_index; uv.data[l.index].uv=((k//2)/n,1-(k%2))
    o=LINK(bpy.data.objects.new('fl',me)); me.materials.append(m); o.modifiers.new('s','SOLIDIFY').thickness=.02; [setattr(q,'use_smooth',True) for q in me.polygons]; return o
def swiss(p,s,y=-.03): x,yy,z=p; w=M('ck',WH,.5); box((x,yy+y,z),(.62*s,.04,.19*s),w,(0,0,0),.005); box((x,yy+y-.004,z+.216*s),(.19*s,.04,.215*s),w,(0,0,0),.002); box((x,yy+y-.004,z-.216*s),(.19*s,.04,.215*s),w,(0,0,0),.002)
def fire(x,y,z,s,n=44,seed=2):
    q=R(seed)
    for i in range(n): a=q.uniform(0,6.28); d=q.uniform(0,.62)*s; h=q.uniform(.4,1.5)*s*(1-d/(s*.9)); cyl((x+d*math.cos(a),y+d*math.sin(a)*.6,z+h/2),.15*s,h,em('fi%d'%(i%3),((1,.16,.01),(1,.4,.03),(1,.75,.2))[i%3],(5,7,9)[i%3]),(q.uniform(-.18,.18),q.uniform(-.18,.18),0),10,.005)
def logs(x,y,z,s,n=9): 
    m=M('ho',(.2,.09,.035),.8); [cyl((x,y,z),.11*s,2.0*s,m,(math.pi/2,0,k*math.pi/n),14) for k in range(n)]
def mountain(x,y,h,w,sn,m=(.12,.16,.2)): cyl((x,y,h/2),w,h,M('be%s'%(m,),m,.8),(0,0,x),7,.02); sn and cyl((x,y,h*.82),w*.36,h*.37,sn,(0,0,x),7,.02)
def night(c=(.02,.03,.12),w=(.25,.3,.6)): reset(c,w)
def stars(n,seed=3,e=9): q=R(seed); [sph((q.uniform(-3.4,3.4),q.uniform(2,3.4),q.uniform(1.4,5.8)),q.uniform(.012,.035),em('st',(1,.92,.7),e)) for _ in range(n)]
# ================================================================ Silvester
def si1():
    night(); stars(60); e=logo((0,0,2.0),1.7); P=px(e,1.7,252,118,.14); h=mat('ph',GO,.2,1); n=set(bpy.data.objects); cyl((0,0,.55),.46,1.2,mat('p1',PK,.35),v=48,r2=.02); [tor((0,0,.12+.3*k),.42-.115*k,.045,h) for k in range(4)]; sph((0,0,1.2),.15,mat('p2',WH,.9)); H=empty((0,0,0))
    for o in set(bpy.data.objects)-n: o.parent=H if o is not H else None
    H.location=P+Vector((0,0,-.12)); H.rotation_euler=(.1,-.2,0); firework(-1.7,4.7,.9,(1,.55,.1)); firework(1.8,4.3,.8,(.15,.55,1),seed=4); confetti(150,3,(GO,OR,WH,PK))
def si2():
    night((.05,.02,.16),(.5,.4,.9)); camera(3.1,86.4,60); [firework(x,z,r,c,3,20,i) for i,(x,z,r,c) in enumerate(((-2.1,5.2,.8,(1,.5,.1)),(0,5.5,.7,(1,.1,.4)),(2.1,5.1,.85,(.1,.6,1))))]; team(lambda b,i:(cone(b,(GO,PK,TU)[i%3],WH) if i%2 else (tophat(b),shades(b,(.7,.45,.05)))),base=.02); confetti(230,6,(GO,WH,PK,TU))
def si3():
    night((.03,.03,.1),(.5,.45,.7)); go=mat('go',GO,.17,1); d=(math.pi/2,0,0); cyl((0,.1,2.3),1.9,.35,go,d,96,bev=.06); cyl((0,-.1,2.3),1.68,.05,logomat('zi',(.86,.84,.78),.35,.5,.95,(0,.2,2.3)),d,96); k=mat('k',BK,.3); [box((1.5*math.sin(a),-.15,2.3+1.5*math.cos(a)),(.07,.05,.24 if i%3 else .36),go if i%3 else k,(0,a,0),.01) for i,a in enumerate([j*math.pi/6 for j in range(12)])]; r=mat('ze',OR,.3,coat=.5); box((-.05,-.2,2.75),(.12,.05,1.0),r,(0,-.09,0),.03); box((0,-.24,2.9),(.07,.05,1.35),k,(0,0,0),.02); sph((0,-.25,2.3),.11,go); [cyl((.95*q,.1,.42),.13,.6,go,(0,.35*q,0)) for q in(-1,1)]; confetti(170,4,(GO,WH,OR)); stars(40)
def si4():
    night((.1,.05,.01),(1,.8,.5)); g=mat('g',(1,.74,.32),.1,1); logo((0,0,2.1),1.72,g,mat('g2',(.12,.07,.02),.3,.6),mat('g3',(1,.93,.75),.12,1),g,turn=-.22,thick=.13); q=R(4); [sph((q.uniform(-2.7,2.7),q.uniform(-1.6,2.4),q.uniform(.1,5.3)),q.uniform(.015,.06),em('gl',(1,.8,.35),12)) for _ in range(150)]
def si5():
    night(); cam(); b=B((-.55,0,.02),1.45,arms='wave',mouth='open'); cone(b,TU,YE); r=mat('ra',OR,.3,coat=.6); w=mat('rw',WH,.4); cyl((1.45,-.3,2.2),.42,1.9,r,v=48); cyl((1.45,-.3,3.5),.42,.75,w,v=48,r2=.02); cyl((1.45,-.72,2.35),.33,.03,logomat('rl',(0,0,0),.3,.4,.33,(1.45,-.3,2.35)),(math.pi/2,0,0),48); [box((1.45+.52*math.cos(a),-.3+.52*math.sin(a),1.45),(.5,.06,.6),w,(0,0,a),.02) for a in(0,2.09,4.19)]; fire(1.45,-.3,.25,.62,30); firework(-2,4.8,.7,(1,.6,.1)); stars(60)
def si6():
    night((.04,.03,.09),(.7,.6,.8)); cam(); b=B((0,0,.02),1.6,shirt=(.015,.015,.02),arms='wave',mouth='smile',shorts=BK); tophat(b); s=1.6; w=M('he',WH,.6); x,y,z=b['V'](0,-.5,1.58); ro=M('fl',OR,.4); [sph((x+.17*q,y-.05,z),.17,ro,(1.2,.55,.9)) for q in(-1,1)]; sph((x,y-.12,z),.08,ro); h=grip(b,1,(.1,-.25,.1)); gl=mat('gw',(.9,.95,1),.02,trans=.9,ior=1.1,coat=1); cyl((h[0],h[1],h[2]+.55),.06,.75,gl); cyl((h[0],h[1],h[2]+1.2),.12,.75,gl,v=40,r2=.3); cyl((h[0],h[1],h[2]+1.1),.115,.5,mat('sa',(1,.45,.05),.1,coat=1),v=40,r2=.24); firework(-1.9,4.6,.8,(1,.6,.1)); confetti(120,9,(GO,WH))
def si7(): ev3.foto('si')
def si8():
    night((.015,.02,.09),(.2,.25,.6)); [firework(0,2.3,r,c,1.0,n,i) for i,(r,c,n) in enumerate(((2.9,(1,.5,.08),34),(2.35,(1,.1,.35),28),(3.3,(.12,.5,1),30)))]; logo((0,0,2.3),1.35); stars(40)
def si9():
    reset((.03,.2,.06),(.8,1,.7)); cam(2.7,87.4); g=mat('kl',(.03,.33,.06),.4,coat=.5)
    for a in(math.pi/4,3*math.pi/4,5*math.pi/4,7*math.pi/4):
        c=(1.15*math.cos(a),.25,2.55+1.15*math.sin(a)); [sph((c[0]+.42*math.cos(a+q),c[1],c[2]+.42*math.sin(a+q)),.72,g,(1,.28,1)) for q in(-.95,.95)]; sph(c,.75,g,(1,.26,1))
    tube([(0,.25,2),(.2,.2,1),(-.1,.1,.05)],.11,g); logo((0,-.1,2.55),1.05); m=mat('mk',(.65,.02,.02),.2,coat=1); k=mat('k',BK,.3,coat=.5)
    for x in(-1.7,1.7): sph((x,-1.2,.42),.55,m,(1.1,1,.8)); sph((x,-1.65,.42),.3,k); [sph((x+a,-1.52-c,.72+d),.09,k) for a,c,d in((-.3,0,.02),(.3,0,.02),(0,-.02,.13))]; [sph((x+.1*q,-1.92,.5),.05,M('w',WH,.2)) for q in(-1,1)]
    grass(90,2)
def si10():
    night((.03,.02,.12),(.6,.5,.95)); camera(2.6,87.6,56)
    c=bpy.data.curves.new('t','FONT'); c.body='2027'; c.size=2.15; c.extrude=.22; c.bevel_depth=.035; c.align_x='CENTER'; 
    try: c.font=bpy.data.fonts.load('/tmp/barlow.ttf')
    except Exception: pass
    o=LINK(bpy.data.objects.new('t',c)); o.location=(0,-.4,.06); o.rotation_euler=(math.pi/2,0,0); c.materials.append(mat('zz',GO,.16,1)); b=B((0,.5,1.35),1.15,arms='up',mouth='open'); cone(b,PK,YE); firework(-2,4.7,.8,(1,.5,.1)); firework(2,4.5,.8,(.1,.6,1),seed=3); confetti(170,8,(GO,WH,PK,TU))
def si11():
    night((.04,.01,.1),(.5,.3,.9)); m=mat('mi',(.85,.87,.95),.06,1); r=1.5; C=(0,.2,2.6)
    for j in range(17):
        v=-1.42+j*.1775; n=max(6,int(46*math.cos(v)))
        for i in range(n): u=i*2*math.pi/n; box((C[0]+r*math.cos(u)*math.cos(v),C[1]+r*math.sin(u)*math.cos(v),C[2]+r*math.sin(v)),(.05,.18,.235),m,(0,-v,u),.008) if math.sin(u)<.3 else None
    sph(C,1.44,mat('in',(.1,.1,.14),.4)); tube([(0,.2,4.1),(0,.2,7)],.03,m); cyl((0,-1.4,2.6),.85,.05,logomat('dl',(0,0,0),.25,.7,.85,(0,-.9,2.6)),(math.pi/2,0,0),72); q=R(3); [sph((q.uniform(-3,3),q.uniform(1,3),q.uniform(.3,5.4)),q.uniform(.04,.12),em('dl%d'%(i%4),((1,.1,.6),(.1,.6,1),(1,.7,.1),(.5,.2,1))[i%4],10)) for i in range(60)]
def si12():
    night(); cam(); b=B((0,0,.02),1.58,arms='up',mouth='open',shirt=(.05,.08,.35)); beanie(b,OR); scarf(b,WH); q=R(2)
    for i in(0,1):
        h=grip(b,i,(0,-.15,0)); t=(h[0]*1.12,h[1]-.25,h[2]+.75); tube([h,t],.03,M('dr',(.3,.3,.32),.4,1)); sph(t,.12,em('wk',(1,.75,.35),30)); [tube([t,(t[0]+L*math.cos(a)*math.cos(e),t[1]+L*math.sin(e)*.6,t[2]+L*math.sin(a)*math.cos(e))],.012,em('wf',(1,.7,.25),16),1) for a,e,L in[(q.uniform(0,6.28),q.uniform(-1,1),q.uniform(.3,.75)) for _ in range(44)]]
    stars(70)
def si13():
    reset((.35,.03,.12),(1,.7,.8)); o=mat('kr',OR,.3,coat=.6); go=M('go',GO,.17,1); an=.5; dx,dz=math.sin(an),math.cos(an); cyl((-.6,0,1.45),.62,2.2,o,(0,an,0),64,.78); [tor((-.6+t*dx,0,1.45+t*dz),rr,.07,go,(0,an,0)) for t,rr in((-1.05,.65),(1.05,.8))]; cyl((-.6+.05,-.72,1.42),.52,.03,logomat('kl',(0,0,0),.3,.4,.52,(-.55,-.3,1.42)),(math.pi/2,0,0),48); q=R(5); C2=(OR,YE,TU,PK,WH); [tube([(.0+t*(1.1+.25*i)+.12*math.sin(t*7+i),-.2+.1*i,2.6+t*(1.9-.22*i)+.12*math.cos(t*7)) for t in[j*.12 for j in range(11)]],.045,M('ss%d'%i,C2[i],.4)) for i in range(5)]; confetti(260,3)
# ================================================================ Sechseläuten
ZH=(.01,.12,.42)
def zurich(p,w,h):   # Zürcher Fahne: diagonal geteilt weiss/blau
    m=mat('zh',WH,.6); t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); u=t.nodes.new('ShaderNodeUVMap'); s=t.nodes.new('ShaderNodeSeparateXYZ'); g=t.nodes.new('ShaderNodeMath'); g.operation='GREATER_THAN'; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*ZH,1); mx.inputs[7].default_value=(*WH,1); L=t.links.new; L(u.outputs[0],s.inputs[0]); L(s.outputs[1],g.inputs[0]); L(s.outputs[0],g.inputs[1]); L(g.outputs[0],mx.inputs[0]); L(mx.outputs[2],b.inputs['Base Color']); return flag(p,w,h,m)
def boeoegg(x,y,z,s):
    w=mat('bo',(.85,.85,.82),.9); k=M('bk2',BK,.6); [sph((x,y,z+a*s),r*s,w) for a,r in((.75,.85),(1.85,.6),(2.65,.42))]; cyl((x,y,z+3.02*s),.5*s,.06*s,k); cyl((x,y,z+3.3*s),.33*s,.5*s,k); cyl((x,y-.5*s,z+2.65*s),.06*s,.4*s,M('ka',(.9,.3,.02),.5),(math.pi/2,0,0),16,.01); [sph((x+.15*q*s,y-.38*s,z+2.78*s),.05*s,k) for q in(-1,1)]; tube([(x-.1*s,y-.4*s,z+2.5*s),(x+.25*s,y-.75*s,z+2.47*s)],.035*s,M('pf',(.3,.13,.05),.6)); [sph((x,y-(.82 if a<1.2 else .58)*s,z+a*s),.06*s,k) for a in(.9,1.7,2.0)]; tube([(x-.5*s,y,z+2*s),(x-1.15*s,y-.1,z+2.35*s)],.05*s,M('ar',(.2,.1,.04),.8)); tube([(x+.5*s,y,z+2*s),(x+1.15*s,y-.1,z+2.3*s)],.05*s,M('ar',(.2,.1,.04),.8))
def se1():
    reset((.04,.16,.4),(.8,.9,1)); e=logo((0,0,1.95),1.7); P=px(e,1.7,252,118,.14); b=dict(s=1.0,top=(P.x,P.y+.02,P.z-.06)); tricorn(b,(.35,.015,.03)); [firework] and None; q=R(2); [(tube([(x,-1.1,0),(x*1.02,-1.1,h)],.03,M('sg',(.05,.28,.05),.5)),[sph((x+.1*math.cos(a),-1.15+.05*math.sin(a),h+.08*math.sin(a)),.11,M('bl%d'%(i%3),(RD,WH,YE)[i%3],.5)) for a in[k*1.05 for k in range(6)]]) for i,(x,h) in enumerate([(-2.3+.28*k+(2.2 if k>5 else 0),.35+.3*q.random()) for k in range(12)])]
def se2(): reset((.05,.2,.45),(.9,.95,1)); camera(3.1,86.4,60); C2=((.35,.015,.03),ZH,(.02,.2,.08)); team(lambda b,i:tricorn(b,C2[i%3]),base=.02); zurich((-3.2,1.9,5.7),2.4,1.5); confetti(60,3,(WH,ZH,RD))
def se3(): reset((.05,.1,.22),(1,.7,.45)); logs(0,.3,.35,.95,11); logs(0,.3,.6,.7,9); fire(0,.2,.45,.8,46); boeoegg(0,.35,1.15,.98); cyl((0,-.58,2.05),.36,.03,logomat('bl',(0,0,0),.4,.3,.36,(0,-.2,2.05)),(math.pi/2,0,0),48); stars(20)
def se4():
    reset((.05,.01,.005),(1,.35,.1)); logo((0,0,2.15),1.65,mat('ko',(.02,.012,.01),.6),em('gl',(1,.17,.01),2.4),em('g2',(1,.5,.08),5),mat('k2',(.03,.012,.01),.5)); fire(-1.2,.2,.0,.9,34,3); fire(1.2,.2,.0,.9,34,4); fire(0,.6,0,1.0,34,5); q=R(6); [sph((q.uniform(-2.6,2.6),q.uniform(-1.5,1.5),q.uniform(.6,5.4)),q.uniform(.012,.04),em('fu',(1,.45,.08),16)) for _ in range(150)]
def se5():
    reset((.1,.35,.14),(.9,1,.9)); cam(); b=B((0,.1,.02),1.5,arms='front',mouth='open',shirt=(.35,.015,.03)); tricorn(b,(.35,.015,.03)); w=mat('st',(.8,.76,.68),.7); m=mat('ma',(.12,.05,.02),.9); tube([(.55,-1.1,2.35),(-.55,-.95,.1)],.07,M('sk',(.5,.3,.12),.6)); sph((.75,-1.2,2.75),.42,w,(.75,.7,1.15),(0,-.35,0)); sph((1.1,-1.3,2.5),.3,w,(1.35,.8,.8),(0,.45,0)); [cyl((.62+.02*q,-1.2+.16*q,3.25),.1,.32,w,v=16,r2=.01) for q in(-1,1)]; [sph((.45-.03*k,-1.1,3.05-.17*k),.15,m) for k in range(6)]; sph((.98,-1.52,2.8),.055,M('au',BK,.2)); tor((1.02,-1.3,2.55),.27,.035,M('rz',OR,.5),(0,1.2,0)); grass(150,3)
def se6(): reset((.06,.25,.55),(.9,.95,1)); cam(); b=B((-.35,0,.02),1.5,arms='wave',mouth='open'); tricorn(b,ZH); h=grip(b,1,(.12,-.1,0)); tube([(h[0],h[1],.1),(h[0]+.05,h[1],5.3)],.05,M('ma',(.5,.3,.12),.5)); sph((h[0]+.05,h[1],5.35),.1,M('go',GO,.2,1)); zurich((h[0]-2.55,h[1]+.05,5.2),2.55,1.5)
def se7(): ev3.foto('se')
def se8():
    reset((.4,.12,.2),(1,.9,.95)); cam(); b=B((0,0,.02),1.55,arms='front',mouth='smile',shirt=ZH); tricorn(b,ZH); x,y,z=b['V'](0,-.95,1.15); cyl((x,y,z-.2),.12,.95,M('pa',WH,.7),v=32,r2=.62); q=R(3); [[sph((x+px_+.12*math.cos(a),y-.12+.06*math.sin(a),z+.42+pz+.12*math.sin(a)),.115,M('bq%d'%(i%4),(RD,WH,YE,PK)[i%4],.5)) for a in[k*1.257 for k in range(5)]]+[sph((x+px_,y-.22,z+.42+pz),.07,M('bm',YE,.5))] for i,(px_,pz) in enumerate(((-.45,0),(0,-.08),(.45,0),(-.25,.33),(.25,.33),(0,.55),(-.62,.3),(.62,.3)))]
def se9():
    reset((.08,.2,.42),(.9,.9,1)); cam(); b=B((0,.25,.02),1.55,arms='front',mouth='open',shirt=(.35,.015,.03)); tricorn(b,(.35,.015,.03)); go=M('go',GO,.18,1); cyl((0,-.95,1.15),.78,1.05,mat('tr',WH,.4),v=64); [tor((0,-.95,1.15+q*.52),.79,.07,mat('re%d'%q,ZH,.4)) for q in(-1,1)]; [tube([(.79*math.cos(a),-.95+.79*math.sin(a),.65),(.79*math.cos(a+.2),-.95+.79*math.sin(a+.2),1.65)],.02,go) for a in[k*.35 for k in range(18)]]; cyl((0,-1.76,1.15),.42,.03,logomat('tl',(0,0,0),.4,.3,.42,(0,-1.3,1.15)),(math.pi/2,0,0),48); [tube([(.55*q,-.75,2.0),(.1*q,-1.0,1.75)],.045,M('sl',(.5,.27,.1),.5)) for q in(-1,1)]; confetti(70,5,(WH,ZH,RD))
def se10():
    reset((.08,.28,.55),(1,.9,.75)); s=mat('sa',(.5,.42,.32),.85); g=mat('ku',(.12,.3,.24),.6); go=M('go',GO,.2,1)
    for q in(-1,1): X=1.05*q; box((X,1.2,2.0),(1.15,1.1,4.0),s); [box((X+.26*a,.62,z),(.26,.08,.62),mat('fe',(.03,.04,.06),.2),(0,0,0),.06) for a in(-1,1) for z in(1.6,2.7,3.5)]; cyl((X,1.2,4.35),.66,.5,s,v=8,r2=.6); sph((X,1.2,4.55),.6,g,(1,1,1.05)); cyl((X,1.2,5.3),.1,.6,g,r2=.02); sph((X,1.2,5.6),.07,go)
    box((0,1.5,1.4),(1.2,1.0,2.8),s); logo((0,-.4,1.75),1.25); box((0,-1.6,-.2),(12,2.2,.5),mat('wa',(.02,.2,.35),.06,coat=1),(0,0,0),.01)
def se11(): reset((.2,.1,.04),(1,.85,.65)); w=mat('h1',(.32,.16,.06),.7); logo((0,0,2.1),1.72,w,mat('h2',(.55,.32,.14),.75),mat('h3',(.75,.53,.3),.7),mat('h4',(.12,.05,.018),.65),thick=.13); logs(-1.7,-1.1,.3,.45,6); logs(1.7,-1.1,.3,.45,6); q=R(4); [box((q.uniform(-2.2,2.2),q.uniform(-1.9,-.8),.05),(.16,.07,.03),M('sp',(.6,.4,.2),.8),(0,0,q.uniform(0,3)),.005) for _ in range(40)]
def se12(): night((.03,.03,.09),(.45,.35,.5)); cam(); b=B((-.2,0,.02),1.55,arms='wave',mouth='smile',shirt=(.35,.015,.03)); tricorn(b,(.03,.03,.04)); h=grip(b,1,(.05,-.15,0)); tube([(h[0],h[1],h[2]-.7),(h[0]+.05,h[1],h[2]+.75)],.07,M('fa',(.3,.15,.05),.7)); cyl((h[0]+.05,h[1],h[2]+.85),.1,.3,M('fk',(.1,.1,.1),.5),r2=.2); fire(h[0]+.05,h[1],h[2]+.95,.42,26); q=R(8); [sph((h[0]+q.uniform(-.7,.7),h[1]+q.uniform(-.4,.4),h[2]+q.uniform(1.2,2.4)),q.uniform(.012,.03),em('fu',(1,.45,.08),16)) for _ in range(34)]; stars(50)
def se13():
    reset((.3,.03,.05),(1,.85,.7)); go=M('go',GO,.18,1); m=logomat('zf',(.8,.77,.68),.7,.05,1.12,(0,0,2.35)); box((0,0,2.3),(2.9,.07,3.3),m,(0,0,0),.02); cyl((0,-.02,4.05),.07,3.6,go,(0,math.pi/2,0),24); [sph((1.85*q,-.02,4.05),.14,go) for q in(-1,1)]; [sph((-1.42+k*.2185,-.03,.62),.085,go,(1,.5,1.5)) for k in range(14)]; [box((q*1.38,-.045,2.3),(.12,.03,3.2),M('ra',ZH,.5),(0,0,0),.005) for q in(-1,1)]; tube([(0,0,4.05),(0,.1,6)],.04,go)
# ================================================================ Auffahrt
def hiker(b,c=(.25,.13,.05)): s=b['s']; x,y,z=b['top']; m=M('wh%s'%(c,),c,.85,sheen=.4); cyl((x,y,z-.02*s),.66*s,.05*s,m,v=48); sph((x,y,z+.08*s),.4*s,m,(1,1,.75)); tor((x,y,z+.06*s),.4*s,.04*s,M('hb',OR,.6)); tube([(x+.38*s,y-.1*s,z+.1*s),(x+.55*s,y-.05*s,z+.55*s)],.035*s,M('fed',WH,.7))
def meadow(sn=None): 
    g=M('hu',(.1,.36,.05),.85); [sph((x,y,-r*.72),r,g,(1.8,1,1)) for x,y,r in((-2.4,1.6,2.0),(2.4,1.9,2.2))]; [mountain(x,3.2,h,w,sn or SN()) for x,h,w in((-2.2,4.1,1.9),(.2,5.0,2.2),(2.4,4.3,1.9))]
def au1(): reset((.1,.35,.55),(1,1,.95)); meadow(); e=logo((0,-.3,1.95),1.6); P=px(e,1.6,252,118,.14); hiker(dict(s=.95,top=(P.x,P.y+.02,P.z-.02))); grass(150,3)
def au2(): reset((.12,.4,.6),(1,1,.95)); camera(3.1,86.4,60); [mountain(x,3.6,h,1.9,SN()) for x,h in((-2.5,4.6),(0,5.4),(2.5,4.7))]; team(lambda b,i:(hiker(b) if i%2 else cap(b,(OR,WH,TU)[i%3]),pack(b,(TU,YE,PK)[i%3])),base=.02); grass(140,5)
def balloon(x,y,z,r,m,b2=None):
    sph((x,y,z),r,m,(1,1,1.1)); cyl((x,y,z-r*1.12),r*.3,r*.55,m,v=48,r2=r*.62); k=M('ko',(.42,.22,.08),.7); [tube([(x+a*r*.28,y+c*r*.28,z-r*1.35),(x+a*r*.3,y+c*r*.3,z-r*1.95)],.018,k) for a in(-1,1) for c in(-1,1)]; [tor((x,y,z-r*(2.0+.09*i)),r*.33,.05*r+.02,k) for i in range(4)]
def au3():
    reset((.1,.42,.72),(1,1,1)); m=logomat('ba',OR,.35,.5,1.0,(0,0,3.3)); balloon(0,0,3.3,1.6,m); [balloon(x,2.2,z,r,M('bb%d'%i,c,.4,coat=.4)) for i,(x,z,r,c) in enumerate(((-2.2,4.7,.5,YE),(2.2,2.9,.6,TU),(-2.0,2.0,.42,PK)))]; [sph((x+a,1.6,z+c),s,M('wo',WH,.95),(1.4,.7,.8)) for x,z in((-1.9,.9),(1.9,.7),(2.0,5.1)) for a,c,s in((-.45,0,.35),(0,.12,.5),(.45,0,.35))]
def au4():
    reset((.12,.38,.5),(1,1,.95)); meadow(); w=mat('ho',(.42,.23,.09),.75); cyl((0,.1,2.0),.12,4.0,w); 
    for z,q,c in((3.55,1,YE),(3.05,-1,YE)): box((.75*q,-.08,z),(1.7,.09,.36),mat('ws%d'%q,(.85,.6,.02),.5),(0,0,0),.02); cyl((1.62*q,-.08,z),.26,.09,mat('wt%d'%q,(.85,.6,.02),.5),(math.pi/2,0,0),3); box((.85*q,-.14,z),(.75,.02,.07),M('sw',BK,.5),(0,0,0),.005)
    logo((0,-.2,1.6),1.08); grass(180,4)
def au5(): reset((.12,.4,.6),(1,1,.95)); cam(); meadow(); b=B((0,-.2,.02),1.5,arms='hip',mouth='open',shirt=(.5,.03,.03)); hiker(b); pack(b,(.05,.3,.12)); [tube([(1.35*q,-.7,.05),(1.12*q,-.65,1.75)],.04,M('ws',(.45,.25,.1),.6)) for q in(-1,1)]; grass(150,6)
def au6():
    reset((.12,.42,.3),(1,1,.95)); cam(2.7,87.4,56); b=B((0,.15,.55),1.35,arms='front',mouth='open'); s=b['s']; x,y,z=b['top']; hm=M('hm',WH,.25,coat=.8); sph((x,y,z-.03*s),.5*s,hm,(1,1.15,.72)); [box((x+.17*q*s,y-.1*s,z+.29*s),(.08*s,.6*s,.06*s),M('hs',OR,.3),(0,.35*q,0),.02) for q in(-1,0,1)]; k=M('rk',BK,.5); r=M('ra',OR,.3,coat=.7); ch=M('cr',(.7,.7,.72),.2,1)
    for q in(-1,1): X=1.2*q; tor((X,-.95,.78),.68,.085,k,(math.pi/2,0,0)); tor((X,-.95,.78),.6,.03,ch,(math.pi/2,0,0)); [tube([(X,-.95,.78),(X+.6*math.cos(a),-.95,.78+.6*math.sin(a))],.01,ch,1) for a in[i*math.pi/8 for i in range(16)]]
    P=dict(h=(-1.2,-.95,.78),t=(.1,-.95,.72),s=(-.32,-.95,1.68),l=(.92,-.95,1.72),v=(1.2,-.95,.78)); [tube([P[a],P[c]],.065,r) for a,c in(('h','t'),('h','s'),('s','t'),('s','l'),('t','l'),('l','v'))]; tube([(.92,-.95,1.7),(.88,-.95,2.0),(.6,-1.2,2.05)],.045,k); tube([(.92,-.95,1.7),(.88,-.95,2.0),(.6,-.6,2.05)],.045,k); cyl((.1,-1.05,.72),.18,.05,logomat('kb',(0,0,0),.3,.5,.18,(.1,-.8,.72)),(math.pi/2,0,0),32); grass(120,5)
def au7(): ev3.foto('au')
def au8():
    reset((.08,.4,.72),(1,1,1)); cam(2.9,87); m=logomat('ba',OR,.35,.5,.92,(0,.3,4.55)); sph((0,.3,4.6),1.75,m,(1,1,1.0)); b=B((0,.2,.55),1.05,arms='up',mouth='open'); cap(b,WH); k=mat('ko',(.42,.22,.08),.7); [tor((0,.1,.45+.17*i),1.0,.1,k) for i in range(6)]; cyl((0,.1,.45),.95,.1,k); [tube([(.95*a,.1+.5*c,1.4),(1.0*a,.2+.5*c,3.2)],.025,k) for a in(-1,1) for c in(-1,1)]; [sph((x+a,1.8,z+c),s,M('wo',WH,.95),(1.4,.7,.8)) for x,z in((-2.0,2.2),(2.1,1.2),(-1.9,.35)) for a,c,s in((-.45,0,.35),(0,.12,.5),(.45,0,.35))]
def au9(): reset((.08,.3,.62),(1,.95,.9)); sn=SN(); mountain(0,1.4,4.3,3.0,sn); mountain(-2.5,2.6,3.2,1.9,sn); mountain(2.5,2.8,3.4,1.9,sn); logo((0,-.9,1.7),1.35); tube([(0,1.2,4.1),(0,1.2,5.6)],.045,M('ma',(.5,.3,.12),.5)); flag((0.02,1.2,5.55),1.25,.75,M('fo',OR,.6)); grass(120,3)
def au10():
    night((.03,.05,.12),(.6,.4,.35)); cam(); b=B((-.55,.2,.02),1.45,arms='wave',mouth='open'); beanie(b,TU); h=grip(b,1,(.05,-.15,0)); tube([(h[0]-.2,h[1],h[2]-.15),(1.65,-.9,2.15)],.035,M('as',(.35,.18,.07),.7)); ce=mat('ce',(.42,.09,.025),.35,coat=.6); sph((1.75,-.95,2.1),.2,ce,(1.9,.9,.9),(0,.35,0)); [tube([(1.45+.1*k*q,-.95,2.2-.1*k),(1.38+.0*q,-.95,2.32)],.05,ce) for k in(0,1) for q in(-1,1)]; logs(1.35,-.8,.18,.55,7); fire(1.35,-.8,.2,.62,40); stars(80); [tree(x,2.4,h_,M('tn',(.01,.07,.04),.8)) for x,h_ in((-2.4,3.6),(2.5,3.9),(1.4,3.0))]
def au11():
    reset((.1,.36,.2),(1,1,.9)); cam(2.7,87.4,56); m=logomat('ze',OR,.7,.05,.78,(0,-1,1.35)); V=[(-2.0,-1.0,0),(2.0,-1.0,0),(0,-.75,3.3),(-2.0,1.6,0),(2.0,1.6,0),(0,1.6,3.3)]; me=bpy.data.meshes.new('z'); me.from_pydata(V,[],[(0,1,2),(3,5,4),(0,2,5,3),(1,4,5,2)]); o=LINK(bpy.data.objects.new('z',me)); me.materials.append(m); o.modifiers.new('s','SOLIDIFY').thickness=.05; w=M('zs',WH,.6); tube([(-2.05,-1.04,0),(0,-.8,3.35)],.05,w); tube([(2.05,-1.04,0),(0,-.8,3.35)],.05,w); cyl((0,-1.0,1.25),.72,.03,logomat('zl',(0,0,0),.6,.05,.72,(0,-.6,1.25)),(math.pi/2-.075,0,0),64); [tree(x,2.6,h_,M('tn',(.02,.2,.07),.8)) for x,h_ in((-2.5,4.2),(2.5,4.5),(0,5.0))]; b=B((1.55,-1.7,.02),.72,arms='wave',mouth='open'); hiker(b); grass(190,8)
def au12():
    reset((.1,.42,.72),(1,1,1)); cam(); b=B((-.75,0,.02),1.35,arms='wave',mouth='open'); cap(b,OR); h=grip(b,1); m=logomat('dr',YE,.5,.2,.55,(.95,-.3,4.35)); V=[(.95,-.3,5.55),(1.85,-.3,4.5),(.95,-.3,3.0),(.05,-.3,4.5)]; me=bpy.data.meshes.new('d'); me.from_pydata(V,[],[(0,1,2,3)]); o=LINK(bpy.data.objects.new('d',me)); me.materials.append(m); o.modifiers.new('s','SOLIDIFY').thickness=.05; tube([h,(.6,-.35,2.6),(.95,-.35,4.4)],.012,M('sn',WH,.5),1); [box((1.05+.12*math.sin(k*1.4),-.3,2.8-.26*k),(.34,.05,.14),M('sw%d'%(k%3),(OR,TU,PK)[k%3],.5),(0,.4*(-1)**k,0),.02) for k in range(6)]; [sph((x+a,1.8,z+c),s,M('wo',WH,.95),(1.4,.7,.8)) for x,z in((-1.9,4.6),(2.1,1.4)) for a,c,s in((-.45,0,.35),(0,.12,.5),(.45,0,.35))]; grass(160,2)
def au13():
    reset((.08,.38,.72),(1,1,1)); w=mat('w1',(.86,.9,.95),1,sheen=.6); logo((0,0,2.4),1.5,mat('w2',(.2,.5,.85),.6),mat('w3',(.42,.72,.98),.6),mat('w4',(.95,.97,1),.8),mat('w5',(.93,.95,.98),.95,sheen=.6)); q=R(5); [sph((1.72*math.cos(a)+q.uniform(-.1,.1),.2,2.4+1.72*math.sin(a)+q.uniform(-.1,.1)),q.uniform(.3,.5),w) for a in[k*2*math.pi/26 for k in range(26)]]; [sph((q.uniform(-2.8,2.8),q.uniform(-.8,1.5),q.uniform(-.1,.3)),q.uniform(.5,.85),w) for _ in range(18)]
# ================================================================ 1. August
SR=(.75,.012,.015)
def ag1(): night((.12,.01,.015),(.6,.3,.35)); e=logo((0,0,2.0),1.7); P=px(e,1.7,252,118,.14); d=dict(s=1.0,top=(P.x,P.y+.02,P.z-.02)); cap(d,SR); swiss((P.x,P.y-.44,P.z+.1),.32,0); firework(-1.8,4.8,.85,(1,.15,.1)); firework(1.8,4.5,.8,(1,.8,.5),seed=3); stars(40)
def ag2():
    reset((.25,.45,.7),(1,1,.95)); camera(3.1,86.4,60); [mountain(x,3.6,h,1.9,SN()) for x,h in((-2.5,4.6),(0,5.3),(2.5,4.7))]
    def d(b,i): cap(b,SR if i%2 else WH)
    ob=ev3.bear; ev3.bear=lambda p,s,**k: ob(p,s,shirt=SR,**k)
    try: ev3.team(d,base=.02)
    finally: ev3.bear=ob
    [(tube([(x,-1.5,.0),(x,-1.5,1.55)],.025,M('ma',(.5,.3,.12),.5)),flag((x,-1.5,1.5),.62,.6,M('sf',SR,.6),.03),swiss((x+.31,-1.53,1.2),.55)) for x in(-2.55,1.95)]
def lamp(x,y,z,r,m): sph((x,y,z),r,m,(1,1,.95)); k=M('lk',BK,.5); [cyl((x,y,z+q*r*.93),r*.34,.09*r+.03,k) for q in(-1,1)]; tube([(x,y,z+r),(x,y,z+r+.6)],.015,k)
def ag3():
    night((.03,.03,.12),(.3,.3,.6)); m=logomat('la',SR,.6,0,1.0,(0,0,2.4),emit=.6); lamp(0,0,2.45,1.5,m); tor((0,0,2.45),1.5,.012,M('dr',(.3,.0,.0),.6)); tube([(-4,.4,4.5),(-1,.3,4.25),(0,.1,4.35),(1,.3,4.25),(4,.4,4.6)],.02,M('lk',BK,.5)); w=em('lw',(1,.62,.35),2.2); [lamp(x,.8,z,.45,w if i%2 else em('lr',(.9,.03,.03),2.2)) for i,(x,z) in enumerate(((-2.0,3.4),(2.05,3.45),(-2.2,1.5),(2.2,1.4)))]; stars(60)
def ag4(): reset((.5,.02,.02),(1,.85,.8)); r=mat('r',SR,.25,coat=.9); logo((0,0,2.1),1.72,r,mat('w',WH,.3,coat=.6),mat('w2',WH,.3,coat=.6),mat('r2',(.45,.005,.01),.25,coat=.9),turn=-.18,thick=.12); [(box((x,-1.3,.5),(.9,.9,.9),mat('kr%d'%i,SR,.3,coat=.6),(0,0,a),.08),) for i,(x,a) in enumerate(((-1.75,0),(1.75,0)))]; [swiss((x,-1.76,.52),.8,0) for x in(-1.75,1.75)]; confetti(120,3,(SR,WH))
def ag5(): reset((.15,.4,.7),(1,1,.95)); cam(); b=B((-.75,0,.02),1.22,arms='wave',mouth='open',shirt=SR); cap(b,WH); h=grip(b,1,(1.75,-.1,0)); h=(h[0]-.12,h[1],h[2]); tube([(h[0],h[1],.1),(h[0]+.05,h[1],5.3)],.05,M('ma',(.5,.3,.12),.5)); flag((h[0]-2.0,h[1]+.05,5.2),2.0,1.8,M('sf',SR,.6),.05); swiss((h[0]-1.0,h[1]-.02,4.3),1.75,0); [mountain(x,3.2,hh,1.7,SN()) for x,hh in((-2.4,3.0),(2.4,3.3))]; grass(120,3)
def ag6(): night(); cam(); b=B((0,0,.02),1.55,arms='up',mouth='open',shirt=SR); cap(b,SR); [firework(x,z,r,c,2.4,22,i) for i,(x,z,r,c) in enumerate(((-1.9,4.4,1.0,(1,.12,.08)),(1.9,4.6,1.0,(1,.85,.6)),(0,5.4,.7,(1,.4,.1)),(-2.2,2.0,.6,(1,.8,.5)),(2.2,2.2,.6,(1,.12,.08))))]; stars(40)
def ag7(): ev3.foto('ag')
def ag8(): night((.02,.03,.1),(.5,.3,.3)); g=M('hd',(.02,.06,.03),.9); sph((0,1.6,-3.3),4.1,g,(1.5,1,1)); logs(0,.9,1.7,1.0,10); logs(0,.9,2.0,.75,8); fire(0,.8,1.9,1.7,80); logo((0,-1.1,1.2),1.0); q=R(6); [sph((q.uniform(-1.8,1.8),q.uniform(-.5,1.5),q.uniform(2,5.4)),q.uniform(.012,.035),em('fu',(1,.45,.08),16)) for _ in range(90)]; stars(60)
def ag9():
    reset((.6,.35,.12),(1,.95,.85)); br=mat('br',(.4,.16,.035),.4,coat=.5); s=sph((0,.1,1.15),1.9,br,(1,.85,.62)); c=mat('cr',(.75,.5,.22),.7); [tube([(math.cos(a)*r*1.9*.5,.1-.85*1.0*(1-(r*.5)**2)**.5*1.62+.0,1.15+.62*1.9*(1-(r*.5)**2)**.5*.0+math.sin(a)*r*.55) for r in(-1,-.5,0,.5,1)],.07,c) for a in(math.pi/4,-math.pi/4)]; box((0,0,-.02),(5.2,3.4,.12),mat('te',(.35,.2,.1),.6),(0,0,0),.04); tube([(.25,.1,2.2),(.25,.1,4.6)],.04,M('ma',(.8,.65,.4),.5)); flag((.27,.1,4.55),1.5,1.4,M('sf',SR,.6),.05); swiss((1.02,.06,3.85),1.35,0); cyl((0,-1.62,1.05),.52,.04,logomat('wl',(0,0,0),.4,.3,.52,(0,-1.2,1.05)),(math.pi/2,0,0),48)
def ag10():
    reset((.12,.4,.62),(1,1,.95)); cam(2.8,87,56); [mountain(x,3.2,h,1.8,SN()) for x,h in((-2.4,3.9),(0,4.8),(2.4,4.0))]; b=B((.75,.2,.02),1.35,arms='front',mouth='open',shirt=SR); hiker(b,(.03,.03,.04)); m=mat('al',(.55,.32,.13),.35,coat=.6); P=[b['V'](-.1,-.75,1.92),(.0,-1.15,1.6),(-.9,-1.35,.7),(-1.6,-1.45,.35),(-2.0,-1.5,.55)]
    n=len(P); c=bpy.data.curves.new('a','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=8; sp=c.splines.new('NURBS'); sp.points.add(n-1); sp.use_endpoint_u=True; sp.order_u=3; rr=(.05,.065,.1,.17,.34)
    for q,a,r in zip(sp.points,P,rr): q.co=(*a,1); q.radius=r
    o=LINK(bpy.data.objects.new('a',c)); c.materials.append(m); grass(150,4)
def ag11():
    reset((.1,.3,.5),(1,.95,.8)); k=mat('k1',(.9,.55,.07),.35,coat=.4); e=logo((0,0,2.1),1.72,k,mat('k2',(.95,.68,.2),.4,coat=.3),mat('k3',(1,.86,.5),.4,coat=.3),mat('k4',(.62,.3,.02),.35,coat=.5),thick=.2); q=R(5); d=mat('lo',(.55,.28,.02),.5); [sph(px(e,1.72,310+290*math.cos(a)*.97,310+290*math.sin(a)*.97,.24),q.uniform(.07,.13),d,(1,.4,1)) for a in[k_*.52+q.uniform(-.1,.1) for k_ in range(12)]]; [cyl((x,-1.35,.4),.85,.75,k,(0,0,r),3,bev=.05) for x,r in((-1.75,.4),(1.75,1.4))]; tube([(1.75,-1.35,.7),(1.75,-1.35,1.75)],.02,M('zs',WH,.5)); flag((1.76,-1.35,1.74),.5,.48,M('sf',SR,.6),.02); swiss((2.01,-1.38,1.5),.45,0)
def ag12():
    reset((.14,.42,.3),(1,1,.9)); go=mat('gb',(.8,.45,.12),.22,1); pr=[(0,3.35),(.45,3.3),(.8,3.0),(1.0,2.3),(1.2,1.3),(1.55,.75),(1.5,.68),(1.1,1.2),(0,1.4)]; n=72; V=[];F=[]
    for r,z in pr:
        for i in range(n): a=2*math.pi*i/n; V.append((r*math.cos(a),r*math.sin(a)*.8,z))
    for j in range(len(pr)-1):
        for i in range(n): F.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    me=bpy.data.meshes.new('g'); me.from_pydata(V,[],F); o=LINK(bpy.data.objects.new('g',me)); me.materials.append(go); [setattr(p,'use_smooth',True) for p in me.polygons]; s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2; sph((0,0,.72),.24,go); le=mat('le',SR,.6); tor((0,0,3.75),.62,.13,le,(math.pi/2,0,0)); box((0,0,4.9),(1.5,.12,.55),le,(0,0,0),.06) if False else None; cyl((0,-.98,2.0),.72,.05,logomat('gl',(0,0,0),.3,.5,.72,(0,-.5,2.0)),(math.pi/2-.1,0,0),64); [swiss((x,-.14,z),.5,0) for x,z in((0,4.38),)]; grass(170,5); q=R(2); [([sph((x+.09*math.cos(a),-1.4,h+.09*math.sin(a)),.07,M('ed',WH,.6)) for a in[k*1.05 for k in range(6)]],sph((x,-1.45,h),.05,M('bm',YE,.5)),tube([(x,-1.38,0),(x,-1.38,h)],.02,M('sg',(.05,.28,.05),.5))) for x,h in[(-2.1+.33*k+(1.6 if k>3 else 0),.45+.25*q.random()) for k in range(9)]]
def ag13(): night((.03,.03,.13),(.35,.3,.6)); sn=SN(); mountain(0,2.0,4.6,3.0,sn); mountain(-2.6,2.8,3.5,1.9,sn); mountain(2.6,3.0,3.7,1.9,sn); [firework(x,z,r,c,1.6,22,i) for i,(x,z,r,c) in enumerate(((-1.7,4.8,.95,(1,.12,.08)),(1.7,4.9,.95,(1,.85,.6)),(0,5.6,.6,(1,.4,.1))))]; logo((0,-.9,1.75),1.35); box((0,-1.9,-.2),(12,3,.5),mat('se',(.02,.08,.2),.05,coat=1),(0,0,0),.01); stars(50)
# ================================================================ Räbeliechtli
VI=(.32,.02,.28)
def raebe(x,y,z,s,logo_=False,stars_=True,n=1):
    m=logomat('rb%d'%n,(.5,.05,.38),.5,.2,.62*s,(x,y,z),emit=.35) if logo_ else mat('rb%d'%n,(.5,.05,.38),.5,emit=.3); sph((x,y,z),s,m,(1.08,1.08,.95)); w=mat('rw%d'%n,(.95,.82,.62),.5,emit=.45); sph((x,y,z-.33*s),.86*s,w,(1.02,1.02,.82)); cyl((x,y,z-1.1*s),.13*s,.4*s,w,(math.pi,0,0),16,.01); g=M('rg',(.08,.3,.05),.6); [tube([(x,y,z+.9*s),(x+.18*s*math.cos(a),y+.18*s*math.sin(a),z+1.25*s),(x+.4*s*math.cos(a),y+.4*s*math.sin(a),z+1.5*s)],.05*s,g) for a in[k*1.257 for k in range(5)]]; k=M('sk',(.25,.2,.15),.6); [tube([(x+q*.7*s,y,z+.7*s),(x,y,z+2.3*s)],.014,k,1) for q in(-1,1)]
    if stars_: l=em('ro',(1,.7,.25),9); [cyl((x+1.08*s*math.sin(a)*math.cos(e),y-1.08*s*math.cos(a)*math.cos(e),z+.95*s*math.sin(e)),.12*s,.05*s,l,(math.pi/2-e*.6,0,a),5) for a,e in((-.95,.25),(.95,.25),(-.7,-.35),(.7,-.35)) + (() if logo_ else ((0,.05),))]
def ra1(): night((.03,.02,.09),(.35,.25,.55)); e=logo((0,0,2.0),1.7); P=px(e,1.7,252,118,.14); beanie(dict(s=.98,top=(P.x,P.y+.02,P.z-.0)),VI,OR); raebe(-1.85,-1.1,1.0,.42,n=1); raebe(1.85,-1.1,1.0,.42,n=2); stars(50)
def ra2():
    night((.03,.03,.11),(.45,.35,.6)); camera(3.1,86.4,60); C2=(VI,OR,TU,YE)
    def d(b,i):
        beanie(b,C2[i%4])
        if i>3: x=b['head'][0]; y=b['hands'][0][1]; raebe(x,y-.18,1.02,.24,n=i)
    team(d,base=.02); stars(50)
def ra3(): night((.02,.015,.07),(.25,.18,.45)); raebe(0,0,2.35,1.55,True,n=1); q=R(2); [sph((q.uniform(-3,3),q.uniform(1.5,3),q.uniform(.4,5.2)),q.uniform(.03,.1),em('bo',(1,.55,.15),7)) for _ in range(32)]
def ra4(): night((.05,.01,.05),(.3,.15,.35)); logo((0,0,2.15),1.7,mat('v1',(.45,.05,.38),.5),em('v2',(1,.45,.08),1.6),em('v3',(1,.75,.35),3.2),mat('v4',(.22,.015,.18),.5),thick=.16); q=R(3); [raebe(x,-1.3,.62,.36,n=i) for i,x in enumerate((-1.8,1.8))]; stars(40)
def ra5(): night(); cam(); b=B((-.4,0,.02),1.5,arms='wave',mouth='smile',shirt=(.05,.12,.4)); beanie(b,VI,OR); scarf(b,OR); h=grip(b,1,(0,-.15,0)); tube([(h[0]-.35,h[1]+.05,h[2]-.35),(h[0]+.75,h[1]-.2,h[2]+.85)],.045,M('ho',(.4,.22,.08),.6)); raebe(h[0]+.78,h[1]-.25,h[2]-.55,.42,n=1); stars(70)
def ra6():
    night((.04,.02,.1),(.45,.35,.6)); cam(2.6,87.6,56); w=mat('wh',(.4,.2,.07),.7); box((0,0,1.0),(3.3,1.6,.9),w,(0,0,0),.05); [box((0,-.83,.72+.27*k),(3.35,.05,.04),M('fu',BK,.7),(0,0,0),.01) for k in(0,1,2)]
    for x in(-1.1,1.1): tor((x,-.95,.55),.48,.09,M('ra',BK,.6),(math.pi/2,0,0)); [tube([(x,-.95,.55),(x+.45*math.cos(a),-.95,.55+.45*math.sin(a))],.04,w) for a in[k*math.pi/4 for k in range(8)]]
    [raebe(x,y,z,.44,n=i) for i,(x,y,z) in enumerate(((-1.15,-.1,1.85),(-.05,-.2,1.9),(1.05,-.1,1.85),(-.6,.2,2.5),(.5,.2,2.5)))]; cyl((0,-.9,1.05),.42,.04,logomat('wl',(0,0,0),.4,.4,.42,(0,-.5,1.05)),(math.pi/2,0,0),48); b=B((0,1.1,1.55),1.05,arms='up',mouth='open'); beanie(b,OR,VI); stars(50)
def ra7(): ev3.foto('ra')
def ra8(): night((.015,.02,.09),(.2,.22,.5)); m=mat('mo',(1,.8,.4),.8,emit=.5); sph((0,2.2,3.0),2.25,m); q=R(4); [sph((2.2*math.sin(a)*math.cos(e),2.2-2.2*math.cos(a)*math.cos(e),3.0+2.2*math.sin(e)),q.uniform(.12,.32),mat('mk%d'%i,(.7,.5,.2),.9,emit=.3),(1,.3,1)) for i,(a,e) in enumerate([(q.uniform(-1,1),q.uniform(-.2,1.0)) for _ in range(9)])]; logo((0,-.4,1.85),1.35); [raebe(x,-1.2,.75,.4,n=i) for i,x in enumerate((-1.75,1.75))]; stars(60)
def leaf(p,s,m,rot):
    V=[(0,0,0)]; P=[(0,-1),(.35,-.55),(.9,-.6),(.65,-.15),(1,.2),(.45,.25),(.4,.8),(0,.55)]; pts=P+[(-a,b) for a,b in P[1:-1][::-1]]; me=bpy.data.meshes.new('l'); me.from_pydata([(a*s,0,b*s) for a,b in pts],[],[tuple(range(len(pts)))]); o=LINK(bpy.data.objects.new('l',me)); me.materials.append(m); o.location=p; o.rotation_euler=rot; o.modifiers.new('s','SOLIDIFY').thickness=.02*s
def ra9(): reset((.35,.14,.03),(1,.85,.6)); logo((0,0,2.1),1.55); q=R(7); C2=[M('la%d'%i,c,.6) for i,c in enumerate(((.75,.12,.01),(.9,.35,.02),(.85,.6,.04),(.4,.05,.02)))]; [leaf((1.72*math.cos(a)+q.uniform(-.12,.12),q.uniform(-.15,.2),2.1+1.72*math.sin(a)+q.uniform(-.12,.12)),q.uniform(.26,.4),C2[i%4],(q.uniform(-.5,.5),q.uniform(0,6),q.uniform(-.5,.5))) for i,a in enumerate([k*2*math.pi/42 for k in range(42)])]; [leaf((q.uniform(-2.8,2.8),q.uniform(-1.9,1),.06),q.uniform(.22,.36),C2[i%4],(math.pi/2+q.uniform(-.2,.2),0,q.uniform(0,6))) for i in range(46)]
def ra10(): night((.05,.02,.1),(.5,.35,.6)); cam(); b=B((0,0,.02),1.58,arms='hip',mouth='open',shirt=VI); s=1.58; x,y,z=b['top']; m=mat('rh',(.6,.1,.48),.5,emit=.25); sph((x,y,z+.18*s),.58*s,m,(1.1,1.05,.72)); g=M('rg',(.08,.3,.05),.6); [tube([(x,y,z+.5*s),(x+.12*s*math.cos(a),y,z+.75*s),(x+.36*s*math.cos(a),y+.2*s*math.sin(a),z+.95*s)],.05*s,g) for a in[k*1.257 for k in range(5)]]; l=em('ro',(1,.7,.25),7); [cyl((x+.6*s*math.sin(a),y-.58*s*math.cos(a),z+.22*s),.1*s,.04,l,(math.pi/2-.3,0,a),5) for a in(-.7,0,.7)]; [raebe(q*1.8,-1.0,.7,.38,n=2+q) for q in(-1,1)]; stars(50)
def ra11():
    night((.02,.02,.09),(.25,.22,.5)); V=[];n=10
    for k in range(n): r=1.95 if k%2==0 else .92; a=math.pi/2+k*math.pi/5; V.append((r*math.cos(a),0,2.6+r*math.sin(a)))
    V+= [(0,-.55,2.6),(0,.55,2.6)]; F=[(k,(k+1)%n,n) for k in range(n)]+[((k+1)%n,k,n+1) for k in range(n)]; me=bpy.data.meshes.new('s'); me.from_pydata(V,[],F); o=LINK(bpy.data.objects.new('s',me)); me.materials.append(em('ste',(1,.3,.03),1.3)); [tube([V[k],V[(k+1)%n]],.035,M('ra2',(.25,.1,.03),.6)) for k in range(n)]; cyl((0,-.62,2.6),.68,.03,logomat('sl',(0,0,0),.4,.3,.68,(0,-.2,2.6),emit=.5),(math.pi/2,0,0),64); tube([(0,0,4.55),(0,0,7)],.02,M('sk',(.25,.2,.15),.6)); [raebe(x,.4,1.0,.4,n=i) for i,x in enumerate((-1.9,1.9))]; stars(60)
def ra12():
    night((.06,.035,.03),(.6,.4,.3)); cam(); b=B((0,.35,.02),1.5,arms='front',mouth='smile',shirt=(.1,.25,.12)); beanie(b,(.35,.06,.03),WH); scarf(b,OR); k=M('pf',(.03,.03,.035),.4,.6); cyl((0,-1.05,.55),.85,1.0,k,v=48,r2=.95); tor((0,-1.05,1.05),.95,.07,k); em_=em('gl',(1,.25,.03),4); cyl((0,-1.05,1.0),.88,.05,em_); q=R(4); c=mat('ma',(.18,.05,.015),.3,coat=.7); c2=mat('m2',(.7,.5,.28),.6); [(sph((x,y,1.18+z),.2,c,(1,1,.85)),sph((x,y-.05,1.29+z),.11,c2,(1,1,.6))) for x,y,z in[(.62*math.cos(a)*r,-1.05+.62*math.sin(a)*r,.05*(1-r)*4) for a,r in[(k_*.785,1) for k_ in range(8)]+[(0,.35),(2.1,.35),(4.2,.35)]]]; cyl((0,-1.95,.55),.38,.03,logomat('ml',(0,0,0),.4,.3,.38,(0,-1.4,.55)),(math.pi/2+.1,0,0),48); [tube([(x+.1*math.sin(t*3+x),-1.0,1.5+t) for t in[j*.2 for j in range(7)]],.03,mat('da%d'%i,(.8,.8,.85),1,trans=.6)) for i,x in enumerate((-.35,.1,.45))]; stars(40)
def ra13():
    night((.03,.02,.06),(.35,.25,.4)); gl=mat('gl',(.95,.97,1),.03,trans=.92,ior=1.08,coat=1); m=logomat('gm',(1,.42,.07),.6,0,.95,(0,0,2.0),emit=.45); cyl((0,0,1.95),1.32,2.9,m,v=96,bev=.1); cyl((0,0,2.0),1.42,3.2,gl,v=96,bev=.12); tor((0,0,3.62),1.36,.08,gl); f=em('fl',(1,.6,.15),26); sph((0,0,3.85),.17,f,(.8,.8,1.9)); tube([(-1.4,0,3.4),(-.9,0,4.9),(0,0,5.3),(.9,0,4.9),(1.4,0,3.4)],.035,M('dr',(.5,.35,.15),.3,1)); q=R(5); C2=[M('la%d'%i,c,.6) for i,c in enumerate(((.75,.12,.01),(.9,.35,.02),(.85,.6,.04)))]; [leaf((q.uniform(-2.6,2.6),q.uniform(-1.9,-.3),.06),q.uniform(.2,.34),C2[i%3],(math.pi/2+q.uniform(-.2,.2),0,q.uniform(0,6))) for i in range(30)]
# ================================================================ Seiten-Hintergründe
def bsi(): night((.02,.025,.11),(.3,.32,.7)); wide(); [firework(x,z,r,c,3.0,26,i) for i,(x,z,r,c) in enumerate(((-4.2,5.0,1.1,(1,.5,.1)),(-1.6,5.6,.7,(1,.1,.4)),(1.4,5.5,.8,(.1,.6,1)),(4.3,4.9,1.15,(1,.75,.3)),(-4.6,2.6,.7,(.5,.2,1)),(4.7,2.5,.7,(1,.12,.3))))]; q=R(3); [(box((x,3.4,h/2),(w,.8,h),M('ha%d'%(i%2),((.015,.02,.06),(.02,.03,.08))[i%2],.8),(0,0,0),.01),[box((x+a*w*.27,2.98,z),(.1,.03,.13),em('fn',(1,.7,.3),2.5),(0,0,0),.002) for a in(-1,0,1) for z in[.35+.36*j for j in range(int(h/.36)-1)] if q.random()<.55]) for i,(x,w,h) in enumerate([(-5.6+.95*k,.85,q.uniform(.9,2.1)) for k in range(13)])]; confetti(120,4,(GO,WH,PK,TU)); stars(90)
def bse(): reset((.07,.25,.55),(1,.95,.9)); wide(); [zurich((x,2.4,5.4),1.7,1.1) for x in(-5.2,-1.0,3.3)]; logs(-4.3,1.0,.3,.7,9); fire(-4.3,.9,.4,.8,40); logs(4.3,1.0,.3,.7,9); fire(4.3,.9,.4,.8,40,6); boeoegg(-4.3,1.1,1.0,.62); boeoegg(4.3,1.1,1.0,.62); grass(420,3); q=R(5); [([sph((x+.1*math.cos(a),-1.6,h+.1*math.sin(a)),.09,M('bl%d'%(i%3),(RD,WH,YE)[i%3],.5)) for a in[k*1.05 for k in range(6)]],tube([(x,-1.55,0),(x,-1.55,h)],.025,M('sg',(.05,.28,.05),.5))) for i,(x,h) in enumerate([(-5.2+.62*k,.4+.3*q.random()) for k in range(18)])]
def bau(): reset((.09,.4,.7),(1,1,.95)); wide(); sn=SN(); [mountain(x,5.2,h,w,sn) for x,h,w in((-4.6,4.2,2.3),(-1.9,3.4,1.9),(.6,4.6,2.4),(3.0,3.5,1.9),(5.1,4.3,2.2))]; g=M('hu',(.1,.36,.05),.85); [sph((x,y,-r*.75),r,g,(1.8,1,1)) for x,y,r in((-3.6,2.2,2.6),(3.6,2.6,2.9),(0,3.4,2.6))]; [balloon(x,2.6,z,r,M('bb%d'%i,c,.4,coat=.4)) for i,(x,z,r,c) in enumerate(((-3.6,5.0,.6,OR),(3.9,4.8,.7,YE),(.2,5.6,.4,TU)))]; grass(520,5); [tree(x,1.6,h,M('tn',(.02,.2,.07),.8)) for x,h in((-5.2,3.0),(-4.4,2.3),(5.2,3.1),(4.5,2.2))]
def bag(): night((.03,.03,.13),(.4,.33,.6)); wide(); sn=SN(); [mountain(x,5.2,h,w,sn,(.05,.06,.12)) for x,h,w in((-4.6,4.0,2.3),(-1.9,3.2,1.9),(.6,4.4,2.4),(3.0,3.3,1.9),(5.1,4.1,2.2))]; tube([(-6,1.2,5.5),(-3,1.2,5.0),(0,1.2,5.4),(3,1.2,5.0),(6,1.2,5.5)],.02,M('lk',BK,.5)); [lamp(-5+k*1.42,1.2,4.75+.25*abs(math.sin(k*1.3)),.36,em('lr%d'%(k%2),((.9,.03,.03),(1,.7,.45))[k%2],2.4)) for k in range(8)]; [firework(x,z,r,c,4.2,22,i) for i,(x,z,r,c) in enumerate(((-3.2,3.9,.8,(1,.12,.08)),(3.4,4.0,.8,(1,.85,.6))))]; g=M('hd',(.02,.09,.03),.9); [sph((x,2,-r*.8),r,g,(1.8,1,1)) for x,r in((-3.5,2.6),(3.5,2.7),(0,2.4))]; logs(-4.6,.2,.3,.5,8); fire(-4.6,.2,.3,.65,34); logs(4.6,.2,.3,.5,8); fire(4.6,.2,.3,.65,34,7); stars(80)
def bra(): night((.025,.02,.1),(.3,.25,.55)); wide(); [raebe(x,y,z,s,n=i) for i,(x,y,z,s) in enumerate(((-4.9,.6,3.9,.5),(-3.4,1.4,4.6,.42),(4.9,.6,4.0,.5),(3.5,1.5,4.7,.42),(-5.0,-.4,.75,.6),(5.0,-.4,.75,.6),(-.35,1.6,4.7,.36)))]; [tree(x,3,h,M('tn',(.012,.05,.05),.85)) for x,h in((-5.4,4.4),(-4.0,3.4),(-2.2,2.8),(2.2,2.8),(4.0,3.5),(5.4,4.5))]; q=R(7); C2=[M('la%d'%i,c,.6) for i,c in enumerate(((.75,.12,.01),(.9,.35,.02),(.85,.6,.04),(.4,.05,.02)))]; [leaf((q.uniform(-5.6,5.6),q.uniform(-3,2),.06),q.uniform(.18,.34),C2[i%4],(math.pi/2+q.uniform(-.2,.2),0,q.uniform(0,6))) for i in range(150)]; stars(110)
EV=['si','se','au','ag','ra']
if __name__=='__main__':
    ALL=[e+str(i) for i in range(1,14) for e in EV]; only=sys.argv[2].split(',') if len(sys.argv)>2 else ALL+['b'+e for e in EV]
    for k in only:
        if E.SAMPLES>=20 and os.path.exists(E.OUT+'n_'+k+('.png' if k[2:]=='7' else '.jpg')) and '--neu' not in sys.argv: continue
        t=time.time(); C.clear()
        try:
            globals()[k](); sc=bpy.context.scene; bg=k[0]=='b' and len(k)==3; sc.render.resolution_percentage=(40 if E.SAMPLES<20 else 100 if bg else 80); sc.render.filepath=E.OUT+('n_' if E.SAMPLES>=20 else 't_')+k+('.png' if k[2:]=='7' else '.jpg'); bpy.ops.render.render(write_still=True); print('FERTIG',k,round(time.time()-t,1),flush=True)
        except Exception as e:
            import traceback; print('FEHLER',k,repr(e)[:160],[l.strip()[:200] for l in traceback.format_exc().split('\n') if 'ev6' in l or 'ev3' in l][-2:],flush=True)
