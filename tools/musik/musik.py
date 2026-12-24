import numpy as np, tinysoundfont, subprocess, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
class Song:
    def __init__(s,bpm,bars,swing=0):
        s.b=60/bpm; s.N=int(round(bars*4*s.b*SR)); s.bars=bars; s.swing=swing; s.bus={}
    def t(s,beat):
        if s.swing:
            k=beat%1
            if abs(k-.5)<1e-6: beat+=s.swing
            elif abs(k-.25)<1e-6 or abs(k-.75)<1e-6: beat+=s.swing*.5
        return int(beat*s.b*SR)
    def add(s,bus,beat,x,vol=1,pan=0):
        b=s.bus.setdefault(bus,np.zeros((s.N,2),np.float32)); i=s.t(beat)%s.N
        if x.ndim==1: x=np.stack([x*np.cos((pan+1)*np.pi/4)*1.41,x*np.sin((pan+1)*np.pi/4)*1.41],1)
        x=x[:s.N]*vol; n=len(x); k=min(n,s.N-i); b[i:i+k]+=x[:k]
        if n>k: b[:n-k]+=x[k:]
    def sf(s,bus,prog,ev,vol=1,drum=False,oct=0):
        """ev: (beat, dur, midi, vel)"""
        sy=tinysoundfont.Synth(samplerate=SR,gain=0); i=sy.sfload('/usr/share/sounds/sf2/TimGM6mb.sf2'); ch=9 if drum else 0; sy.program_select(ch,i,128 if drum else 0,prog)
        q=[]
        for b,d,m,v in ev: q+=[(s.t(b),1,m+oct,v),(max(s.t(b)+200,int(s.t(b)+d*s.b*SR)),0,m+oct,0)]
        q.sort(key=lambda z:(z[0],z[1])); out=[]; pos=0; end=s.N+4*SR
        def gen(n):
            while n>0: k=min(n,1<<16); out.append(np.frombuffer(bytes(sy.generate(k)),np.float32).reshape(-1,2).copy()); n-=k
        for tm,on,m,v in q:
            if tm>pos: gen(tm-pos); pos=tm
            sy.noteon(ch,m,int(v)) if on else sy.noteoff(ch,m)
        gen(max(0,end-pos)); x=np.concatenate(out); p=np.percentile(np.abs(x),99.7)+1e-6; s.add(bus,0,x/p*.5,vol)
    def wrapfx(s,x,ir):
        y=np.stack([fftconvolve(np.concatenate([x[-len(ir):,c],x[:,c]]),ir[:,c])[len(ir):len(ir)+s.N] for c in (0,1)],1); return y.astype(np.float32)
    def reverb(s,bus,sec=1.8,wet=.25,lp=6000,pre=.02):
        n=int(sec*SR); ir=rng.normal(size=(n,2))*np.exp(-np.arange(n)/SR*6.9/sec)[:,None]; ir=sosfilt(butter(2,[180,lp],'band',fs=SR,output='sos'),ir,axis=0); ir=np.concatenate([np.zeros((int(pre*SR),2)),ir]); ir/=np.sqrt((ir**2).sum(0)); s.bus[bus]=s.bus[bus]+s.wrapfx(s.bus[bus],ir)*wet
    def delay(s,bus,beats=.75,fb=.4,wet=.35):
        x=s.bus[bus]; y=np.zeros_like(x); d=int(beats*s.b*SR)
        for k in range(1,6): z=np.roll(x,d*k,0)*fb**(k-1); y+=z[:,::-1] if k%2 else z
        s.bus[bus]=x+y*wet
    def duck(s,buses,beats,depth=.8,rel=.32):
        e=np.ones(s.N,np.float32); n=int(rel*SR); c=1-depth*(1-np.arange(n)/n)**1.6
        for b in beats:
            i=s.t(b)%s.N; k=min(n,s.N-i); e[i:i+k]=np.minimum(e[i:i+k],c[:k])
        for q in buses: s.bus[q]=s.bus[q]*e[:,None]
    def gain(s,bus,pts):
        """pts: (Takt, Pegel)"""
        x=np.interp(np.arange(s.N)/SR/s.b/4,[p[0] for p in pts],[p[1] for p in pts]); s.bus[bus]=s.bus[bus]*x[:,None].astype(np.float32)
    def lp(s,bus,fc,o=2): s.bus[bus]=sosfilt(butter(o,fc,fs=SR,output='sos'),s.bus[bus],axis=0).astype(np.float32)
    def hp(s,bus,fc,o=2): s.bus[bus]=sosfilt(butter(o,fc,'high',fs=SR,output='sos'),s.bus[bus],axis=0).astype(np.float32)
    def sweep(s,bus,b0,b1,f0,f1):
        a,z=int(b0*4*s.b*SR),int(b1*4*s.b*SR); x=s.bus[bus][a:z]; K=8; fs=np.geomspace(f0,f1,K); w=np.linspace(0,K-1,len(x)); y=np.zeros_like(x)
        for i,q in enumerate(fs): y+=sosfilt(butter(2,min(q,20000),fs=SR,output='sos'),x,axis=0)*np.clip(1-abs(w-i),0,1)[:,None]
        s.bus[bus][a:z]=y
    def out(s,name,mix,drive=1.15):
        x=sum(s.bus[k]*v for k,v in mix.items()); x=sosfilt(butter(2,28,'high',fs=SR,output='sos'),x,axis=0)
        lo=sosfilt(butter(2,120,fs=SR,output='sos'),x,axis=0); m=lo.mean(1,keepdims=True); x=x-lo+m
        r=np.sqrt((x**2).mean()); x=np.tanh(x/r*.17*drive)/np.tanh(1.0)*.8; x*=.89/np.abs(x).max()
        x.astype(np.float32).tofile(name+'.raw'); subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i',name+'.raw','-af','treble=g=4:f=4500,bass=g=-2.5:f=90,volume=-1.5dB,alimiter=limit=0.89:level=0','-ar','44100','-c:a','aac','-b:a','112k','-movflags','+faststart',name+'.m4a'],check=True); print(name,round(s.N/SR,1),'s')
# ---------------- Klangbausteine
def env(n,a,d,s=0,r=.02,hold=0):
    t=np.arange(n)/SR; e=np.minimum(1,t/max(a,1e-4)); e*=np.where(t>a+hold,s+(1-s)*np.exp(-(t-a-hold)/max(d,1e-4)),1); k=int(r*SR); 
    if k and k<n: e[-k:]*=np.linspace(1,0,k)
    return e
def saw(fr,n,ph=None):
    dt=np.broadcast_to(np.asarray(fr)/SR,(n,)); p=(np.cumsum(dt)+(rng.random() if ph is None else ph))%1; y=2*p-1
    a=p<dt; q=p[a]/dt[a]; y[a]-=q+q-q*q-1; b=p>1-dt; q=(p[b]-1)/dt[b]; y[b]-=q*q+q+q+1; return y
def sqr(fr,n,w=.5): p=rng.random(); return saw(fr,n,p)-saw(fr,n,p+w)
def flt(x,fc,o=2,k='low'): return sosfilt(butter(o,fc,k,fs=SR,output='sos'),x,axis=0)
def ssaw(m,d,fc=6000,a=.01,r=.08,det=.12,s=1,dec=.3):
    n=int((d+r)*SR); L=np.zeros(n);R=np.zeros(n)
    for i,k in enumerate(np.linspace(-det,det,7)): v=saw(f(m+k),n); L+=v*(1-.1*i);R+=v*(.4+.1*i)
    e=env(n,a,dec,s,r); return flt(np.stack([L,R],1),fc)*e[:,None]*.13
def kick(p=52,d=.32,click=.5): n=int(d*SR); t=np.arange(n)/SR; x=np.sin(2*np.pi*np.cumsum(p+190*np.exp(-t*38))/SR)*np.exp(-t*8.5/ (d/.32)); x[:220]+=rng.normal(size=220)*click*np.linspace(1,0,220)*.4; return np.tanh(x*1.7)*np.minimum(1,(n-np.arange(n))/400)
def snare(d=.22,tone=190,nz=.8): n=int(d*SR); t=np.arange(n)/SR; return flt(rng.normal(size=n),900,2,'high')*np.exp(-t*19*(.22/d))*nz*.55+np.sin(2*np.pi*np.cumsum(tone+90*np.exp(-t*50))/SR)*np.exp(-t*24)*.8
def clap(d=.22): n=int(d*SR); t=np.arange(n)/SR; e=sum(np.where(t>q,np.exp(-(t-q)*90),0) for q in (0,.011,.022))+np.where(t>.03,np.exp(-(t-.03)*19),0)*.8; return flt(rng.normal(size=n),[900,5200],2,'band')*e*.7
def hat(d=.05,v=1): n=int(max(d*2.5,.03)*SR); t=np.arange(n)/SR; return flt(rng.normal(size=n),7500,2,'high')*np.exp(-t/d*2.2)*.42*v
def crash(d=2.2): n=int(d*SR); t=np.arange(n)/SR; return flt(rng.normal(size=(n,2)),4200,2,'high')*(np.exp(-t*2.1)*.4)[:,None]
def riser(d): n=int(d*SR); t=np.linspace(0,1,n); return (flt(rng.normal(size=(n,2)),2600,2,'high')*(t**2.6)[:,None]*.35)
def boom(d=2.0,p=42): n=int(d*SR); t=np.arange(n)/SR; return np.tanh(np.sin(2*np.pi*np.cumsum(p+70*np.exp(-t*14))/SR)*np.exp(-t*2.4)*1.6)
def b808(m,d,glide=None): n=int((d+.05)*SR); t=np.arange(n)/SR; fr=np.full(n,f(m)); 
def b808(m,d,to=None):
    n=int((d+.06)*SR); t=np.arange(n)/SR; fr=np.full(n,f(m))
    if to: k=np.clip((t-d*.55)/(d*.25),0,1); fr=f(m)*(f(to)/f(m))**k
    x=np.sin(2*np.pi*np.cumsum(fr+110*np.exp(-t*45))/SR); return np.tanh(x*2.4)*env(n,.002,1.2,.35,.05)*.8
CH=lambda r,q:[r+i for i in {'m':(0,3,7),'M':(0,4,7),'m7':(0,3,7,10),'M7':(0,4,7,11),'7':(0,4,7,10),'m9':(0,3,7,10,14),'M9':(0,4,7,11,14),'s':(0,5,7),'5':(0,7,12)}[q]]

def chill():
    s=Song(80,32,swing=.09); P=[(50,'m9'),(55,'7'),(48,'M9'),(57,'m7'),(53,'M7'),(52,'m7'),(50,'m9'),(55,'7')]
    ev=[];ba=[]
    for b in range(32):
        r,q=P[b%8]
        for i,m in enumerate(CH(r,q)): ev+=[(b*4+i*.02,1.9,m+12,62),(b*4+2.5+i*.02,1.2,m+12,48)]
        ba+=[(b*4,1.4,r-12,88),(b*4+1.5,.4,r-12,70),(b*4+2.5,1,r-5 if b%2 else r,76),(b*4+3.5,.4,r-14+(P[(b+1)%8][0]-r>0)*4,60)]
    s.sf('keys',4,ev,.9); s.sf('bass',33,ba,1)
    mel=[(0,1,76),(1.5,.5,74),(2,1.5,72),(4,.5,71),(4.5,.5,74),(5,2,79),(8,1,76),(9.5,.5,74),(10,1,71),(11.5,.5,72),(12,3,69),(16,1,77),(17.5,.5,76),(18,1.5,72),(20,.5,71),(20.5,.5,74),(21,2,76),(24,.5,74),(24.5,.5,76),(25,1,77),(26.5,.5,81),(28,3,79)]
    s.sf('mel',11,[(b0+t,d,m,72) for b0 in (32,96) for t,d,m in mel],.8); s.sf('git',26,[(64+b*4+k,.5,CH(*P[b%8])[j]+12,58) for b in range(8) for k,j in ((0,0),(.75,2),(1.5,1),(2.25,3 if len(CH(*P[b%8]))>3 else 2),(3,1))],.6)
    for b in range(32):
        if b<2: continue
        for k in (0,1.75,2.5) if b%2 else (0,2.5): s.add('dr',b*4+k,kick(50,.26,.2),.8)
        for k in (1,3): s.add('dr',b*4+k,snare(.2,170,.6),.55)
        for k in np.arange(0,4,.5): s.add('hh',b*4+k,hat(.045,1),.35+.2*(k%1==0),.25)
    n=s.N; cr=np.zeros(n); idx=rng.integers(0,n,900); cr[idx]=rng.normal(size=900)*.7; s.bus['cr']=np.stack([flt(cr,3500)]*2,1).astype(np.float32)+flt(rng.normal(size=(n,2)),1800).astype(np.float32)*.006
    s.lp('keys',2600); s.lp('dr',5200); s.lp('hh',9000); s.reverb('mel',2,.35); s.delay('mel',.75,.35,.25); s.reverb('keys',1.4,.18); s.reverb('git',1.5,.25); s.duck(['keys'],[b*4+k for b in range(2,32) for k in (0,2.5)],.25)
    s.out('chill',dict(keys=.95,bass=.9,mel=.6,git=.6,dr=.8,hh=.5,cr=.5),1.0)

def arcade():
    s=Song(148,32); P=[(57,'m'),(53,'M'),(48,'M'),(55,'M')]; Q=[(50,'m'),(57,'m'),(53,'M'),(52,'M')]
    A=[(0,.5,81),(.5,.5,84),(1,.5,88),(1.5,.75,86),(2.5,.5,84),(3,1,81),(4,.5,81),(4.5,.5,84),(5,.5,89),(5.5,.75,88),(6.5,.5,84),(7,1,81),(8,.5,79),(8.5,.5,84),(9,.5,88),(9.5,.75,91),(10.5,.5,88),(11,1,84),(12,.5,83),(12.5,.5,86),(13,.5,91),(13.5,.5,89),(14,.5,88),(14.5,.5,86),(15,1,83)]
    B=[(0,1,86),(1,.5,89),(1.5,.5,86),(2,1,93),(3,1,89),(4,1,88),(5,.5,84),(5.5,.5,88),(6,2,81),(8,1,84),(9,.5,89),(9.5,.5,93),(10,1,96),(11,1,93),(12,.5,92),(12.5,.5,95),(13,.5,92),(13.5,.5,88),(14,2,83)]
    def pl(bus,t,d,m,w,v,p=0): n=int(d*s.b*SR*.92); s.add(bus,t,sqr(f(m),n,w)*env(n,.002,.25,.45,.01)*.35,v,p)
    for b in range(32):
        C=Q if b//8==2 else P; r,q=C[b%4]; c=CH(r,q)
        for k in range(16): pl('arp',b*4+k*.25,.25,[*c,c[0]+12][k%4]+12,.25,.5 if b>=4 else .75,-.35 if k%2 else .35)
        for k in range(8):
            n=int(.45*s.b*SR); m=r-12+(12 if k%2 else 0); x=np.arcsin(np.sin(2*np.pi*f(m)*np.arange(n)/SR))*.64; s.add('bass',b*4+k*.5,x*env(n,.002,.4,.6,.01),.9)
        if b>=4:
            for k in (0,2,2.5): s.add('dr',b*4+k,kick(60,.16,.8),.9)
            for k in (1,3): s.add('dr',b*4+k,flt(rng.normal(size=5500),1200,1,'high')*np.exp(-np.arange(5500)/1300)*.6,.7)
            for k in range(8): s.add('dr',b*4+k*.5,hat(.02),.5)
        if b%8==7:
            for k in range(8): s.add('dr',b*4+2+k*.25,flt(rng.normal(size=3000),900,1,'high')*np.exp(-np.arange(3000)/700)*.5,.3+k*.08)
    for st,M in ((4,A),(8,A),(12,A),(16,B),(20,B),(24,A),(28,A)):
        for t,d,m in M: pl('lead',st*4+t,d,m,.5,.9); (st in(8,12,24,28)) and pl('har',st*4+t,d,m-(5 if m%12 in(9,4) else 3 if m%12 in(0,7,5) else 4),.125,.45,.4)
    s.delay('lead',.75,.35,.25); s.out('arcade',dict(arp=.45,bass=.9,dr=.75,lead=.8,har=.6),1.0)

def neon():
    s=Song(104,40); P=[(45,'m'),(41,'M'),(48,'M'),(43,'M')]; Q=[(41,'M'),(43,'M'),(45,'m'),(40,'m')]; ks=[]
    M1=[(0,1.5,76),(1.5,.5,74),(2,2,72),(4,1.5,69),(5.5,.5,72),(6,2,74),(8,1.5,76),(9.5,.5,79),(10,2,84),(12,1.5,83),(13.5,.5,79),(14,2,74)]
    M2=[(0,1,81),(1,.5,79),(1.5,1.5,76),(3,1,77),(4,1,79),(5,.5,76),(5.5,1.5,74),(7,1,71),(8,1,72),(9,.5,76),(9.5,1.5,81),(11,1,84),(12,3,83),(15,1,79)]
    for b in range(40):
        C=Q if 24<=b<32 else P; r,q=C[b%4]; c=CH(r,q); full=b>=8
        for k in range(8):
            n=int(.5*s.b*SR); s.add('bass',b*4+k*.5,flt(saw(f(r-12+(12 if k in(3,6) and full else 0)),n)+.6*saw(f(r-12+.08),n),900 if full else 420,2)*env(n,.003,.22,.35,.01)*.45,1)
        for k in range(16): n=int(.3*s.b*SR); s.add('arp',b*4+k*.25,flt(sqr(f([c[0],c[1],c[2],c[1]+12,c[2],c[0]+12,c[1],c[2]][k%8]+24),n,.3),4200)*env(n,.002,.12,.1,.01)*.4,.8,np.sin(k*.8)*.7)
        for m in c: s.add('pad',b*4,ssaw(m+12,4*s.b*.98,1900,.25,.4,.1),.7)
        if b>=4 and b not in(23,):
            for k in range(4): s.add('dr',b*4+k,kick(50,.3),.95); ks.append(b*4+k)
        if full and b!=23:
            for k in (1,3): s.add('sn',b*4+k,snare(.26,200)+clap(.26)*.6,.9)
            for k in range(8): s.add('hh',b*4+k*.5,hat(.03 if k%2==0 else .09),.45,.2)
        if b in(8,16,24,32): s.add('fx',b*4,crash(),.8)
        if b in(7,15,23,31): s.add('fx',b*4,riser(4*s.b),.9)
        if b%8==7 and b>8:
            for i,k in enumerate((2,2.5,2.75,3,3.25,3.5,3.75)): s.add('sn',b*4+k,snare(.2,150+i*18,.4),.6)
    for st,M in ((8,M1),(12,M1),(16,M2),(20,M2),(24,M1),(28,M2),(32,M2),(36,M1)):
        for t,d,m in M: s.add('lead',st*4+t,ssaw(m,d*s.b*.95,4200,.012,.12,.07,.75,.5),.9)
    s.reverb('sn',.55,.55,7000,.0); s.reverb('pad',2.4,.35); s.reverb('lead',1.8,.25); s.delay('lead',.75,.4,.3); s.delay('arp',.75,.4,.3); s.sweep('arp',0,8,500,9000); s.duck(['bass','pad','arp'],ks,.62,.3)
    s.out('neon',dict(bass=.95,arp=.4,pad=.5,dr=.95,sn=.5,hh=.4,fx=.4,lead=.62))

def hymne():
    s=Song(128,32); P=[(45,'5'),(41,'5'),(48,'5'),(43,'5')]; Q=[(41,'5'),(43,'5'),(45,'5'),(45,'5')]
    H=[(0,1,69),(1,1,69),(2,1.5,76),(3.5,.5,74),(4,2,72),(6,1,69),(7,1,72),(8,1,79),(9,1,79),(10,1.5,76),(11.5,.5,74),(12,3,74),(15,1,71)]
    H2=[(0,1,77),(1,1,76),(2,2,72),(4,1,74),(5,1,72),(6,2,71),(8,1.5,72),(9.5,.5,74),(10,1,76),(11,1,79),(12,4,81)]
    g=[];ba=[];br=[];ch=[];li=[]
    for b in range(32):
        r,q=(Q if 16<=b<24 else P)[b%4]; full=b>=8
        if full:
            for k in (0,.5,1,1.5,2,2.5,3,3.5): g+=[(b*4+k,.42 if b<16 or b>=24 else .5,m,96 if k%1==0 else 80) for m in CH(r,q)[:3]]
        ba+=[(b*4+k,.45,r-12,95) for k in np.arange(0,4,.5)] if b>=4 else []
        ch+=[(b*4,3.9,m+12,80) for m in (r,r+7,r+12,r+(16 if r%12 in(5,0,7) else 15))]
        for k,x in ((0,'k'),(1,'k'),(2,'c')) if b<8 else ((0,'k'),(.5,'k'),(1,'c'),(2,'k'),(2.5,'k'),(3,'c')):
            s.add('st',b*4+k,boom(.5,55)*.9 if x=='k' else clap(.3)+snare(.3,170)*.5,1)
        if full:
            for k in range(4): s.add('hh',b*4+k,hat(.12),.5)
        if b in(8,16,24): s.add('fx',b*4,crash(),1)
        if b in(7,15,23): s.add('fx',b*4,riser(4*s.b),.8)
    for st,M in ((8,H),(12,H),(16,H2),(20,H2),(24,H),(28,H)): li+=[(st*4+t,d*.95,m,108) for t,d,m in M]
    s.sf('git',30,g,.8); s.sf('git2',29,[(a+.01,d,m,v) for a,d,m,v in g],.6); s.sf('bass',34,ba,.9); s.sf('choir',52,ch,.7); s.sf('br',61,li,1); s.sf('br',56,li,.7,oct=0); s.sf('br',61,li,.6,oct=-12); s.sf('lg',30,[z for z in li if z[0]>=96],.6)
    a=s.bus['git'];b=s.bus['git2']; s.bus['git']=np.stack([a.mean(1),b.mean(1)],1)*1.2; s.hp('git',110); s.reverb('st',1.6,.5); s.reverb('br',1.9,.3); s.reverb('choir',2.4,.4); s.reverb('git',.8,.12); s.reverb('lg',1.6,.3)
    s.out('hymne',dict(git=.55,bass=.7,choir=.45,st=.95,hh=.3,fx=.35,br=.72,lg=.4))

def party():
    s=Song(126,40); P=[(53,'M'),(55,'M'),(57,'m'),(52,'m')]; ks=[]; pi=[];ba=[]
    HK=[(0,.5,81),(.75,.5,81),(1.5,.5,79),(2,.75,76),(3,.5,79),(3.5,.5,81),(4,.5,83),(4.75,.5,83),(5.5,.5,81),(6,.75,79),(7,1,74),(8,.5,84),(8.75,.5,84),(9.5,.5,83),(10,.75,81),(11,.5,79),(11.5,.5,76),(12,.5,79),(12.75,.5,79),(13.5,.5,76),(14,1.5,74)]
    for b in range(40):
        r,q=P[b%4]; c=CH(r,q); drop=8<=b<16 or 24<=b<40; brk=16<=b<24
        for k in ((0,.75,1.5,2.5,3.25)): pi+=[(b*4+k,.35,m,92) for m in (c[0],c[1],c[2],c[0]+12)]
        if not brk or b<16:
            for k in range(4): s.add('dr',b*4+k,kick(51,.3),1); ks.append(b*4+k)
            for k in range(4): s.add('hh',b*4+k+.5,hat(.11),.7)
            for k in (1,3): s.add('cl',b*4+k,clap(.25),.8)
        if drop:
            for k in (0,.75,1.5,2.25,3,3.5):
                for m in (*c,c[0]+12,c[1]+12): s.add('ss',b*4+k,ssaw(m+12,.42*s.b,7500,.004,.1,.16,.6,.2),.8)
            for k in (.5,.75,1.5,1.75,2.5,2.75,3.5,3.75): n=int(.24*s.b*SR); s.add('bs',b*4+k,flt(saw(f(r-24),n)+sqr(f(r-24),n)*.5,1100)*env(n,.002,.2,.4,.01)*.5,1)
            for k in range(16): s.add('hh',b*4+k*.25,hat(.02),.25,.3)
        else:
            for m in c: s.add('pad',b*4,ssaw(m+12,3.95*s.b,1600,.2,.3,.1),.6)
            ba+=[(b*4,3.8,r-24,90)]
        if b in(7,15,22,23): s.add('fx',b*4,riser(4*s.b),.9)
        if b in(8,16,24,32): s.add('fx',b*4,crash(),.9)
        if b in(7,23):
            for i in range(16): s.add('cl',b*4+i*.25,snare(.12,200+i*8,.5),.2+i*.04)
    for st in (8,12,24,28,32,36): 
        for t,d,m in HK: n=int(d*s.b*SR); s.add('ld',st*4+t,(flt(sqr(f(m),n,.4)+saw(f(m+.07),n),6500))*env(n,.004,.3,.5,.02)*.3,.8)
    for st in (16,20):
        for t,d,m in HK: pi.append((st*4+t,d,m,100))
    s.sf('pi',1,pi,.9); s.sf('bas',38,ba,.8); s.reverb('pi',1.6,.25); s.reverb('cl',.9,.3); s.reverb('pad',2.2,.4); s.reverb('ld',1.6,.22); s.delay('ld',.75,.4,.28); s.reverb('ss',1.2,.15); s.duck(['ss','bs','pad','pi','bas'],ks,.8,.3); s.sweep('pad',20,24,700,9000)
    s.out('party',dict(dr=1,hh=.42,cl=.5,ss=.5,bs=.8,pad=.5,fx=.4,pi=.55,bas=.6,ld=.55))

def trap():
    s=Song(142,40); P=[(38,'m'),(38,'m'),(34,'M'),(33,'M')]; be=[];st=[];ks=[]
    M=[(0,1,74),(1.5,.5,77),(2,1,81),(3.5,.5,79),(4,1,77),(5.5,.5,76),(6,1.5,74),(8,1,70),(9.5,.5,74),(10,1,77),(11.5,.5,76),(12,1,73),(13.5,.5,76),(14,1.5,69)]
    for b in range(40):
        r,q=P[b%4]; full=8<=b<24 or 28<=b; c=CH(r+24,q)
        st+=[(b*4,3.9,m,70) for m in (c[0],c[1],c[2])]
        if full:
            for k,d,to in ((0,1.4,None),(1.75,.6,None),(2.5,1.3,r+12 if b%4==3 else None)) if b%2==0 else ((0,.9,None),(1,.45,None),(2.75,1.1,r+7)): s.add('b8',b*4+k,b808(r,d*s.b,to),1); s.add('dr',b*4+k,kick(50,.2,.9),.9); ks.append(b*4+k)
            s.add('sn',b*4+2,snare(.28,185)+clap(.28),1)
            k=0
            while k<4:
                roll=(b%4==1 and 1.5<=k<2) or (b%4==3 and 3<=k<4) or (b%8==6 and 2.5<=k<3); d=.125 if roll and b%8==7 else 1/6 if roll else .5 if (k%1==0 and b%2==0) else .25; s.add('hh',b*4+k,hat(.022),.45+.3*(k%.5==0),-.25+.5*((k*2)%1)); k+=d
            if b%2: s.add('hh',b*4+3.5,hat(.2),.6)
        else:
            s.add('sn',b*4+2,flt(clap(.3),2500),.6)
        if b in(7,27): s.add('fx',b*4,riser(4*s.b),1)
        if b in(8,16,28,36): s.add('fx',b*4,crash(),.9); s.add('fx',b*4,boom(2.2,40),.5)
    for q in range(0,40,4): be+=[(q*4+t,d,m,84) for t,d,m in M]
    s.sf('bell',14,be,.6); s.sf('bell',10,be,.8,oct=12); s.sf('str',48,st,.7); s.sf('cho',52,[z for z in st if z[0]>=64],.6,oct=12); s.sf('bra',61,[(b*4,1,P[b%4][0]+12,110) for b in range(16,40) if b%4==0 and not 24<=b<28],.7)
    [s.gain(k,[(0,2.3),(7.9,2.3),(8,1),(24,1),(24.1,2.2),(27.9,2.2),(28,1),(39.95,1),(40,2.3)]) for k in ('bell','str','cho')]
    s.lp('str',2800); s.reverb('bell',2.4,.45); s.delay('bell',.75,.4,.3); s.reverb('str',2.4,.35); s.reverb('cho',2.8,.5); s.reverb('sn',.7,.18); s.duck(['str','bell'],ks,.35,.25); s.sweep('str',24,28,400,6000)
    s.out('trap',dict(b8=1.05,dr=.7,sn=.75,hh=.5,bell=.55,str=.38,cho=.3,bra=.4,fx=.4),1.2)

def vollgas():
    s=Song(174,48); P=[(41,'m'),(37,'M'),(44,'M'),(39,'M')]; ks=[]; pa=[]
    M=[(0,1.5,80),(1.5,.5,79),(2,1,77),(3,1,80),(4,1.5,84),(5.5,.5,82),(6,2,80),(8,1.5,79),(9.5,.5,80),(10,1,82),(11,1,79),(12,3,75),(15,1,77)]
    for b in range(48):
        r,q=P[(b//2)%4]; c=CH(r+24,q); drop=16<=b<32 or 36<=b
        if b%2==0:
            for m in c: s.add('pad',b*4,ssaw(m,7.9*s.b,2200,.4,.6,.12),.6)
        for k in range(8): n=int(.4*s.b*SR); s.add('arp',b*4+k*.5,flt(sqr(f([c[0],c[2],c[1]+12,c[2]][k%4]+12),n,.35),5000)*env(n,.002,.12,.1,.01)*.35,.7,.6*(-1)**k)
        if b>=8 and not 32<=b<36:
            for k in (0,2.5): s.add('dr',b*4+k,kick(56,.2,.9),1); ks.append(b*4+k)
            for k in (1,3): s.add('sn',b*4+k,snare(.17,215)*1.1,1)
            for k in (1.75,2.25,3.75) if b%2 else (1.75,2.25): s.add('sn',b*4+k,snare(.08,230,.5),.28)
            for k in range(8): s.add('hh',b*4+k*.5,hat(.03 if k%2==0 else .07),.6,.2)
            for k in range(16): s.add('hh',b*4+k*.25,hat(.015),.2,-.3)
        if drop:
            for k,d,o in ((0,1.4,0),(1.5,.45,0),(2,.45,12),(2.5,1.4,0)) if b%2==0 else ((0,.9,0),(1,.9,3),(2.5,1.3,-2 if b%4==3 else 0)):
                n=int(d*s.b*SR); t=np.arange(n)/SR; x=saw(f(r-12+o),n)+saw(f(r-12+o+.18),n)+saw(f(r-12+o-.2),n); w=.5+.5*np.sin(2*np.pi*t/s.b*(1.5 if b%4<2 else 3)); x=flt(x,420)*(1-w)+flt(x,2600)*w; s.add('rs',b*4+k,np.tanh(x*1.4)*env(n,.004,9,1,.015)*.6+np.sin(2*np.pi*f(r-12+o)*t)*env(n,.004,9,1,.015)*.5,1)
        if b in(7,15,35): s.add('fx',b*4-4,riser(8*s.b),1)
        if b in(8,16,24,36): s.add('fx',b*4,crash(),1)
        if b in(15,35):
            for i in range(16): s.add('sn',b*4+i*.25,snare(.09,190+i*9,.5),.2+.045*i)
    for st in (16,20,24,28,36,40,44): 
        for t,d,m in M: s.add('ld',st*4+t,ssaw(m,d*s.b*.95,5200,.008,.1,.1,.7,.4),.8)
    [s.gain(k,[(0,2.6),(7.9,2.6),(8,1.4),(16,1),(32,1),(32.1,2.2),(35.9,2.2),(36,1)]) for k in ('pad','arp')]
    s.reverb('pad',2.8,.45); s.reverb('ld',1.8,.28); s.delay('ld',.75,.4,.3); s.delay('arp',.75,.45,.35); s.reverb('sn',.5,.14); s.sweep('arp',0,8,400,9000); s.duck(['rs','pad','arp'],ks+[b*4+k for b in range(8,48) for k in (1,3) if not 32<=b<36],.55,.16)
    s.out('vollgas',dict(pad=.5,arp=.4,dr=.95,sn=.8,hh=.42,rs=.75,ld=.5,fx=.38),1.2)

def finale():
    s=Song(98,32); P=[(38,'m'),(34,'M'),(41,'M'),(36,'M')]; Q=[(43,'m'),(38,'m'),(34,'M'),(33,'M')]; o1=[];o2=[];ho=[];ch=[];ba=[];ti=[]
    H=[(0,2,62),(2,1,65),(3,1,69),(4,3,70),(7,1,69),(8,2,65),(10,1,67),(11,1,69),(12,4,67)]
    H2=[(0,2,70),(2,2,74),(4,2,69),(6,2,74),(8,1.5,77),(9.5,.5,76),(10,2,74),(12,2,73),(14,2,76)]
    for b in range(32):
        r,q=(Q if 16<=b<24 else P)[b%4]; c=CH(r+24,q); lv=min(1,.55+b/28)
        for k in range(16): o1.append((b*4+k*.25,.2,[c[0],c[0],c[2],c[0],c[1],c[0],c[2],c[1]][k%8],(105 if k%4==0 else 78)*lv))
        if b>=4: ba+=[(b*4+k,.45,r-(0 if r>36 else 0),96*lv) for k in (0,.75,1.5,2,2.75,3.5)]
        if b>=8: ch+=[(b*4,3.9,m+12,90*lv) for m in c]; o2+=[(b*4,3.95,m+12,84*lv) for m in c]
        for k,v in ((0,1),(.75,.6),(1.5,.8),(2,.9),(2.75,.6),(3.5,.8)) if b>=4 else ((0,.9),):
            s.add('ta',b*4+k,boom(.9,48 if k in(0,2) else 62)+flt(rng.normal(size=int(.9*SR)),700)*np.exp(-np.arange(int(.9*SR))/2500)*.8,v)
        if b>=12:
            for k in range(16): s.add('hh',b*4+k*.25,hat(.03),.25+.25*(k%4==0),.3)
        if b%8==7: ti+=[(b*4+k*.125,.12,r+12 if r<40 else r,55+k*2) for k in range(32)]; s.add('fx',b*4,riser(4*s.b),.8)
        if b in(8,16,24): s.add('fx',b*4,crash(3),1); s.add('fx',b*4,boom(3,36),1)
    for st,M in ((8,H),(12,H),(16,H2),(20,H2),(24,H),(28,H)): ho+=[(st*4+t,d*.97,m,106) for t,d,m in M]
    s.sf('os',48,o1,1); s.sf('os',45,o1,.7); s.sf('lo',43,ba,1); s.sf('ch',52,ch,.8); s.sf('st',49,o2,.7); s.sf('ho',60,ho,1); s.sf('ho',57,[z for z in ho if z[0]>=96],.8); s.sf('ho',56,[(a,d,m+12,v) for a,d,m,v in ho if a>=96],.6); s.sf('ti',47,ti,1)
    for k,w in (('os',.25),('lo',.25),('ch',.5),('st',.4),('ho',.4),('ti',.4),('ta',.5)): s.reverb(k,2.6,w,5000,.03)
    s.out('finale',dict(os=.6,lo=.6,ch=.45,st=.4,ho=.75,ti=.5,ta=.85,hh=.25,fx=.4),1.1)
if __name__=='__main__':
    for n in sys.argv[1:] or ['chill','arcade','neon','hymne','party','trap','vollgas','finale']: globals()[n]()
