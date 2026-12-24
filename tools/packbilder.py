"""Rendert die Päckli-Standbilder (docs/icons/packs/*.webp) mit dem echten 3D-Modell der App. Aufruf über dev.py."""
import base64,io
from PIL import Image
login(); pg.wait_for_timeout(1500)
for k in ['normal','gold','legend','holo','camp','ultra','special','wrap-carbon','wrap-eis','wrap-retro','wrap-gold','wrap-diamant','wrap-lava','wrap-neon','wrap-holo','wrap-camo','wrap-toxic','wrap-galaxie','wrap-royal']:
    t,w=('normal',k[5:]) if k.startswith('wrap-') else (k,'')
    b64=pg.evaluate("(async([t,w])=>{const v=new URL(document.querySelector('script[type=module]').src).searchParams.get('v');const m=await import('/js/pack3d.js?v='+v);const u=await m.renderStill(t,5,w);const i=new Image();i.src=u;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/png')})",[t,w])
    im=Image.open(io.BytesIO(base64.b64decode(b64.split(',')[1]))); im.save(f'/home/claude/grizzlynis-album/docs/icons/packs/{k}.webp',quality=88); print(k,im.size)
