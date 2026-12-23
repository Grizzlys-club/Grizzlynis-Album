import sys; sys.path.insert(0,'/home/claude/work')
from ev6 import *
LOOK=[((.55,.78,.9),(.1,.35,.6),(.75,.95,1)),((.09,.02,.015),(.75,.05,.005),(1,.35,.03)),((.03,.015,.06),(.16,.03,.5),(.6,.3,1)),((.5,.27,.04),(.08,.05,.02),(1,.75,.2)),((.02,.05,.05),(.0,.5,.22),(1,.1,.6)),((.03,.05,.16),(.02,.12,.7),(1,.85,.15)),((.06,.12,.02),(.2,.42,.02),(.65,1,.1)),((.045,.02,.02),(.35,.01,.02),(1,.6,.15))]
def boss(k):
    fur,sh,gl=LOOK[k]; ev3.F0=fur; reset((.1,.1,.1),(1,1,1)); 
    for o in list(bpy.data.objects):
        if o.type=='MESH': bpy.data.objects.remove(o)
    sc=bpy.context.scene; sc.render.film_transparent=True; sc.render.resolution_x=760; sc.render.resolution_y=820; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    c=sc.camera; c.location=(0,-10.6,2.05); c.rotation_euler=(math.radians(89.5),0,0); c.data.lens=74; c.data.dof.use_dof=False
    b=bear((0,0,0),1.45,shirt=sh,arms='hip',mouth='open',shorts=BK); s=1.45; V=b['V']; ey=em('ey',gl,14); dk=M('bd2',(.004,.004,.005),.3)
    for q in(-1,1): 
        x,y,z=b['head']; sph((x+.215*q*s,y-.565*s,z+.1*s),.06*s,ey,(1,.6,1)); tube([(x+.06*q*s,y-.6*s,z+.17*s),(x+.38*q*s,y-.5*s,z+.33*s)],.045*s,dk)
        cyl((x+.09*q*s,y-.68*s,z-.24*s),.03*s,.12*s,M('za',(.9,.88,.8),.3),(math.pi,0,0),12,r2=.004)
        sph(V(.62*q,0,1.62),.33*s,M('pd',(.02,.02,.025),.35,.6),(1,1,.75)); [cyl((V(.62*q,0,1.62)[0]+.22*s*math.cos(a)*1.0,V(.62*q,0,1.62)[1]+.2*s*math.sin(a),V(.62*q,0,1.62)[2]+.25*s),.07*s,.26*s,M('sp',gl,.25,.9),(.35*math.sin(-a),.35*math.cos(a),0),12,r2=.004) for a in(-2.2,-.9,.4,1.6)]
        box(V(.33*q,-.2,.45),(.44*s,.3*s,.78*s),M('bp',(.02,.02,.025),.4,coat=.6),(0,0,0),.1*s); box(V(.33*q,-.37,.45),(.3*s,.05*s,.62*s),M('bq',sh,.4,coat=.6),(0,0,0),.02*s)
    if k in(3,7): crown(b)
    if k==0: [cyl((b['top'][0]+a*s,b['top'][1],b['top'][2]+.12*s),.08*s,(.5-abs(a)*.6)*s,mat('ei%d'%i,(.6,.9,1),.05,trans=.5,coat=1),(0,a*1.1,0),6,r2=.004) for i,a in enumerate((-.3,-.15,0,.15,.3))]
    if k==1: fire(b['top'][0],b['top'][1]+.05,b['top'][2]-.05,.55,40)
    if k==2: tricorn(dict(b,top=(b['top'][0],b['top'][1],b['top'][2]-.03)),(.02,.01,.05),(.6,.3,1))
    if k==4: [sph((b['top'][0],b['top'][1]-.42*s+i*.13*s,b['top'][2]+.12*s+.12*s*math.sin(i*.6)),.17*s,em('mo%d'%(i%2),(gl,(0,1,.45))[i%2],4.5),(.35,1,1.3)) for i in range(7)]
    if k==5: [tube([(x0,-.2,3.9),(x0+.18*q,-.25,3.45),(x0-.02*q,-.3,3.4),(x0+.25*q,-.3,2.8)],.035,em('bz',(1,.85,.25),14)) for x0,q in((-1.55,-.6),(1.55,.6))]
    if k==6: [sph((q.uniform(-1.5,1.5),q.uniform(-.8,.4),q.uniform(.4,3.9)),q.uniform(.03,.11),mat('gb%d'%i,(.5,.95,.1),.1,emit=.7,coat=1)) for q in[R(3)] for i in range(26)]
    for q,cc in((-1,gl),(1,gl)):
        l=bpy.data.lights.new('l','AREA'); l.energy=520; l.size=1.4; l.color=cc; o=LINK(bpy.data.objects.new('l',l)); o.location=(3.2*q,2.4,3.4); o.rotation_euler=(Vector((0,0,1.8))-o.location).to_track_quat('-Z','Y').to_euler()
for k in range(8):
    C.clear()
    try:
        boss(k); sc=bpy.context.scene; sc.render.resolution_percentage=(40 if E.SAMPLES<20 else 100); sc.render.filepath=E.OUT+('b_' if E.SAMPLES>=20 else 'bt_')+f'{k}.png'; bpy.ops.render.render(write_still=True); print('FERTIG boss',k,flush=True)
    except Exception as e: import traceback; print('FEHLER',k,repr(e)[:200],traceback.format_exc()[-300:],flush=True)
