import os; from PIL import Image,ImageEnhance
O='/home/claude/work/ev3/'; D='/home/claude/grizzlynis-album/docs/events/'; B='/home/claude/grizzlynis-album/docs/icons/boss/'; os.makedirs(B,exist_ok=True); vor=[]
for e,n,b in(('si','silvester',400),('se','sechselaeuten',413),('au','auffahrt',426),('ag','august',439),('ra','raebeliechtli',452)):
    for i in range(1,14):
        x='.png' if i==7 else '.jpg'; f=O+f'n_{e}{i}'+x
        if not os.path.exists(f): f=O+f't_{e}{i}'+x; vor.append(e+str(i))
        im=Image.open(f); im=im if i==7 else ImageEnhance.Color(im).enhance(1.1); im.save(D+f'{b+i-1}.webp',quality=86)
    f=O+f'n_b{e}.jpg'
    if not os.path.exists(f): f=O+f't_b{e}.jpg'; vor.append('b'+e)
    Image.open(f).save(D+f'bg_{n}.webp',quality=82)
for k in range(8):
    f=O+f'b_{k}.png'
    if not os.path.exists(f): f=O+f'bt_{k}.png'; vor.append('boss%d'%k)
    im=Image.open(f); im.crop((0,0,im.width,int(im.height*.86))).save(B+f'{k}.webp',quality=86)
print('noch Vorschau:',vor); print(os.popen(f'du -sh {D} {B}').read())
