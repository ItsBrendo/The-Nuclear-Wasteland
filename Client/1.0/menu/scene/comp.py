import OpenEXR,numpy as np,sys
from scipy.ndimage import gaussian_filter as gf, zoom
from PIL import Image
src,out=sys.argv[1:3]; SX,SY=float(sys.argv[3]),float(sys.argv[4])
f=OpenEXR.File(src); ch={}
for p in f.parts:
    for k,v in p.channels.items(): ch[(p.name()+'.'+k)]=v.pixels
def find(s): return [v for k,v in ch.items() if s in k]
A=[v for k,v in ch.items() if 'Combined' in k][0]; 
if A.ndim==2: A=np.stack([[v for k,v in ch.items() if k.endswith('Combined.'+c)][0] for c in 'RGBA'],-1)
Z=[v for k,v in ch.items() if 'Depth' in k][0]; Z=Z[...,0] if Z.ndim==3 else Z
E=[v for k,v in ch.items() if 'Emi' in k][0]
if E.ndim==2: E=np.stack([[v for k,v in ch.items() if 'Emi' in k and k.endswith('.'+c)][0] for c in 'RGB'],-1)
H,W=Z.shape; rgb=A[...,:3].copy(); a=A[...,3:4]
yy,xx=np.mgrid[0:H,0:W]; u=xx/W; v=1-yy/H; asp=W/H
r=np.sqrt(((u-SX)*asp)**2+(v-SY)**2)
# sky gradient
hor=np.clip((v-.36)/.64,0,1)[...,None]
c0=np.array([1.0,.60,.16]); c1=np.array([.60,.40,.10]); c2=np.array([.16,.115,.045])
sky=np.where(hor<.45,c0+(c1-c0)*(hor/.45),c1+(c2-c1)*((hor-.45)/.55))
sky=sky*.55
sky=sky+np.array([1.0,.72,.28])*(np.exp(-r*2.6)*.75)[...,None]+np.array([1,.88,.6])*(np.exp(-(r/.052)**4)*1.6+np.exp(-r*11)*.7)[...,None]
# cloud streaks
rs=np.random.RandomState(8)
def fb(sx,sy,seed):
    t=0;am=1;rr=np.random.RandomState(seed)
    for o in range(6):
        n=rr.rand(int(3*sy*2**o)+3,int(5*sx*2**o)+3); z=zoom(n,((H+0.0)/n.shape[0]*1.02+.001,W/n.shape[1]*1.02+.001),order=3 if o<4 else 1)[:H,:W]; t=t+z*am; am*=.52
    return (t-t.min())/(t.max()-t.min())
c=np.clip((fb(1,2.6,3)-.47)*3.2,0,1)*np.clip((v-.42)*2.6,0,1)
sky=sky*(1-.55*c[...,None])+np.array([.30,.19,.06])*c[...,None]*.35+np.array([1,.7,.25])*(c*np.exp(-r*3.2)*.55)[...,None]
z=np.where(a[...,0]>.01,np.minimum(Z,1000),1000)
k=1-np.exp(-np.maximum(z-9,0)/185.); k=np.clip(k*1.02,0,1)
hgt=np.clip(1.25-(v-.33)*1.1,.62,1.25); k=np.clip(1-(1-k)**hgt,0,1)
fog=np.array([.88,.50,.13])*(.33)+np.array([1.0,.58,.16])*(np.exp(-r*2.5)*.95)[...,None]
E3=E[...,:3]
obj=np.where(a>1e-3,rgb/np.maximum(a,1e-3),0)
obj=obj*(1-k[...,None])+fog*k[...,None]+E3*(k[...,None])*.10
img=obj*a+sky*(1-a)
# bloom from emission + sun, god rays
q=4; h,w=H//q,W//q
def small(x): return x[:h*q,:w*q].reshape(h,q,w,q,-1).mean((1,3))
def big(x): return np.stack([np.asarray(Image.fromarray(x[...,i].astype('f')).resize((W,H),Image.BICUBIC)) for i in range(x.shape[-1])],-1)
em=small(np.minimum(E3*a,8)); s=h/360
bl=sum(np.stack([gf(em[...,i],sg*s) for i in range(3)],-1)*wt for sg,wt in((2,.5),(7,.45),(24,.6)))
img=img+big(bl)*.55
occ=small((1-a)*np.minimum(sky,2.2))*1.; L=np.clip(occ.mean(-1)-.5,0,3); acc=np.zeros_like(L); py,px=np.mgrid[0:h,0:w].astype('f'); cx,cy=SX*w,(1-SY)*h
from scipy.ndimage import map_coordinates as mc
for i in range(48):
    t=1-i/48*.62; acc+=mc(L,[cy+(py-cy)*t,cx+(px-cx)*t],order=1,mode='nearest')*(.965**i)
acc=gf(acc/48,1.2*s); img=img+big(acc[...,None]*np.array([1,.66,.2]))*.42
# grade
img=np.maximum(img,0)*.92
img=(img*(2.51*img+.03))/(img*(2.43*img+.59)+.14)
img=np.clip(img,0,1); lum=img.mean(-1,keepdims=True); img=lum+(img-lum)*1.16
img=np.clip(img,0,1)**(1/2.2*1.02)
img=np.clip(img,0,1); Image.fromarray((img*255+np.random.rand(H,W,1)*.9).clip(0,255).astype('uint8')).save(out)
np.savez(out+'.npz',z=z.astype('f'),a=a[...,0].astype('f'),e=E3.astype('f'))
