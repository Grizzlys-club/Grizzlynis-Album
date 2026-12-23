import cv2,numpy as np,json
im=cv2.imread('/home/claude/grizzlynis-album/docs/icons/grizzlys-badge.png',cv2.IMREAD_UNCHANGED); K=4
big=cv2.resize(im,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC); a=cv2.GaussianBlur(big[:,:,3],(0,0),5)>127; bgr=cv2.GaussianBlur(big[:,:,:3],(0,0),3).astype(int); b,g,r=bgr[:,:,0],bgr[:,:,1],bgr[:,:,2]
white=a&(b>128); orange=a&~white&(r>125); black=a&~white&~orange
def polys(m,minA=140,eps=1.1,hole=True):
    c,h=cv2.findContours(m.astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); out=[]
    for x in c:
        if cv2.contourArea(x)<minA: continue
        p=x[:,0,:].astype(float); k=9; q=np.stack([np.convolve(np.r_[p[-k:,i],p[:,i],p[:k,i]],np.ones(k)/k,'same')[k:-k] for i in(0,1)],1); s=cv2.approxPolyDP(q.astype(np.float32).reshape(-1,1,2),eps,True)[:,0,:]
        W=im.shape[1]*K/2; out.append([[round(float((X-W)/W),4),round(float((W-Y)/W),4)] for X,Y in s])
    return out
n,lab=cv2.connectedComponents(black.astype(np.uint8)); ids={int(lab[y*K,x*K]) for x,y in((300,260),(390,440),(570,470),(230,120),(100,400))}-{0}; print(ids)
bear=np.isin(lab,list(ids)); 
for i in range(1,n):
    s=(lab==i).sum(); ys,xs=np.where(lab==i); s>3000 and print(i,s,xs.mean()/K,ys.mean()/K)
full=polys(a,2000); full=[max(full,key=len)]
json.dump(dict(full=full,white=polys(white),orange=polys(orange,600),bear=polys(bear,600)),open('logo.json','w'))
v=np.zeros(big.shape[:2]+(3,),np.uint8)+90; v[orange]=(30,80,235); v[white]=255; v[black]=(60,20,20); v[bear]=(120,200,0); cv2.imwrite('/tmp/a.jpg',cv2.resize(v,(620,620)))
