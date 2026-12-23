import sys; sys.path.insert(0,'/home/claude/work')
from ev4 import *; from ev3 import SN
def wide(z=2.6,lens=40):
    sc=bpy.context.scene; sc.render.resolution_x=1654; sc.render.resolution_y=1170; sc.render.resolution_percentage=100; sc.camera.location=(0,-12,z); sc.camera.rotation_euler=(math.radians(89),0,0); sc.camera.data.lens=lens; sc.camera.data.dof.use_dof=False
def bw():
    reset((.03,.08,.2),(.3,.45,.8)); wide(); sn=SN(); g=M('tg',(.012,.1,.05),.7); [sph((x,y,-r*.72),r,sn,(1.7,1,1)) for x,y,r in((-3.6,2,2.6),(3.4,2.4,2.9),(0,3.4,3.0),(-1.5,-1.2,1.2),(2.4,-1.0,1.3))]; r=random.Random(3)
    [tree(x,y,h,g,sn) for x,y,h in((-4.6,1.6,4.2),(-3.7,2.6,3.2),(-2.7,3.2,2.4),(4.6,1.6,4.4),(3.8,2.8,3.0),(2.9,3.4,2.2),(-.5,4.2,1.8),(.8,4.3,2.0))]; snowflakes(260,sn,4)
    C2=((1,.12,.02),(1,.6,.1),(.05,.4,1),(.1,.8,.2)); [sph((-5.6+k*.33,1.2,5.55-.32*abs(math.sin(k*.33*.62))),.085,M('li%d'%(k%4),C2[k%4],emit=9)) for k in range(35)]
def bf():
    reset((.13,.02,.3),(.8,.5,1)); wide(); C2=(OR,YE,TU,PK)
    for row,(y,z) in enumerate(((1.6,5.3),(.6,4.6))): [cyl((-5.6+k*.62,y,z-.42*abs(math.sin(k*.62*.5+row))),.24,.42,M('wi%d'%((k+row)%4),C2[(k+row)%4],.5),(math.pi,0,0),3,.01) for k in range(19)]; 
    [tube([(x+.25*math.sin(j*1.3)*s,.8,5.9-j*.42) for j in range(12)],.06,M('sx%d'%i,C2[i%4],.4)) for i,(x,s) in enumerate(((-5.2,1),(-4.6,-1),(5.2,-1),(4.6,1)))]; r=random.Random(8); ms=[M('kf%d'%i,c,.45) for i,c in enumerate(C2+(WH,))]
    for i in range(620): bpy.ops.mesh.primitive_plane_add(size=r.uniform(.1,.2),location=(r.uniform(-6,6),r.uniform(-2,3),r.uniform(0,6)),rotation=(r.uniform(0,6),r.uniform(0,6),r.uniform(0,6))); o=last(ms[i%5],False); o.scale=(1,.55,1)
    [ball((x,y,s),s,M('ba%d'%i,C2[i%4],.3,coat=.6)) for i,(x,y,s) in enumerate(((-4.6,.2,.7),(4.7,.4,.8),(-3.4,1.6,.5),(3.4,1.8,.55)))]
def bo():
    reset((.16,.42,.14),(.75,.95,1)); wide(); g=M('hu',(.1,.36,.05),.85); [sph((x,y,-r*.75),r,g,(1.8,1,1)) for x,y,r in((-3.6,2.2,2.6),(3.6,2.6,2.9),(0,3.6,3.0))]; r=random.Random(5); ms=[M('gs%d'%i,c,.6) for i,c in enumerate(((.05,.28,.03),(.12,.42,.05)))]
    for i in range(620): x,y=r.uniform(-5.6,5.6),r.uniform(-3,1); hh=r.uniform(.2,.6); tube([(x,y,0),(x+r.uniform(-.2,.2),y,hh)],.02,ms[i%2],1)
    T=[M('tu%d'%i,c,.4,coat=.2) for i,c in enumerate((OR,YE,PK,WH))]; [tulip(x,r.uniform(-1,.6),r.uniform(.9,1.9),T[i%4],M('kg',(.05,.28,.05),.5)) for i,x in enumerate([-5.2,-4.8,-4.4,-4.0,4.0,4.4,4.8,5.2,-.25,.25])]; [egg((x,-1.6,.4),.4,M('ke%d'%i,c,.28,coat=.7),(.1,q,0)) for i,(x,c,q) in enumerate(((-3.6,TU,.4),(-3.0,PK,-.3),(3.0,YE,.3),(3.6,OR,-.4)))]; [sph((x+a,5,z+b),s,M('wo',WH,.9),(1.3,.6,.8)) for x,z in((-3.6,5.0),(3.2,5.2)) for a,b,s in((-.6,0,.45),(0,.15,.65),(.6,0,.45))]
def bs():
    reset((.02,.42,.68),(.75,.95,1)); wide(); s=sand2(); sph((0,-.5,-9.2),9.6,s,(1.6,1,1)); wa=M('wa',(.01,.35,.55),.08,coat=1); box((0,5,.2),(16,5,.9),wa,(0,0,0),.02); g=M('pg',(.03,.27,.05),.45); tr=M('tr',(.3,.16,.07),.8)
    for q in(-1,1):
        pts=[(q*(4.9-.5*math.sin(t*.4)),1,.1+t*1.0) for t in [j*.5 for j in range(11)]]; tube(pts,.17,tr); T=pts[-1]
        for a in [k*2*math.pi/9 for k in range(9)]:
            f=[(T[0]+math.cos(a)*r,T[1]+math.sin(a)*r*.7,T[2]+.3+.5*math.sin(r*1.35)-.2*r*r) for r in [j*.26 for j in range(9)]]; tube(f,.035,g); [tube([f[j],(f[j][0]-math.sin(a)*u*.45+math.cos(a)*.15,f[j][1]+math.cos(a)*u*.3,f[j][2]-.32)],.03,g,1) for j in range(1,9) for u in(-1,1)]
        [ball((T[0]+k*.28,T[1]-.35,T[2]-.05),.2,M('co%d'%(k>0),(OR,WH)[k>0],.35)) for k in(-1,1)]
    st=M('ss',(.95,.3,.1),.6); [tube([(x,-2,.35),(x+.4*math.cos(a),-2+.1*math.sin(a),.35+.34*math.sin(a))],.09,st) for x in(-3.9,3.7) for a in [k*2*math.pi/5+.31 for k in range(5)]]; [sph((x+a,6,z+b),r,M('wo',WH,.9),(1.3,.6,.8)) for x,z in((-2.2,5.4),(1.9,5.6)) for a,b,r in((-.6,0,.4),(0,.15,.6),(.6,0,.4))]; ball((-3.2,-1.8,.5),.36,M('bb',YE,.3,coat=.6)); ball((3.1,-1.8,.5),.34,M('bw',WH,.3,coat=.6))
if __name__=='__main__':
    for k in sys.argv[2:] or ['bw','bf','bo','bs']:
        C.clear(); globals()[k](); sc=bpy.context.scene
        if E.SAMPLES<20: sc.render.resolution_percentage=40
        sc.render.filepath=E.OUT+k+'.jpg'; bpy.ops.render.render(write_still=True); print('FERTIG',k,flush=True)
