import numpy as np,sys
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, maximum_filter as mx
n,out=sys.argv[1:3]; D=np.load(n+'.png.npz'); z,a,e=D['z'],D['a'],D['e']; H,W=z.shape; s=W/960
d=np.clip(9/np.maximum(z,9),0,1)   # 1 near, 0 far
d=mx(d,int(3*s)|1); d=gf(d,.9*s)
yy,xx=np.mgrid[0:H,0:W]; core=np.exp(-(((xx/W-.722)*1.6)**2+(1-yy/H-.62)**2)/.02)
g=np.clip(e[...,1]/6,0,1)*(z>60)*(e[...,1]>e[...,0]*1.5); g=np.clip(gf(g.astype('f'),.8*s)+gf(g.astype('f'),4*s)*.6,0,1)
sk=gf((1-a),.8*s)
m=Image.fromarray((np.stack([d,g,sk],-1)*255).round().astype('uint8')).resize((1280,800),Image.BILINEAR); m.save(out+'/scene_data.png')
im=Image.open(n+'.png').convert('RGB'); im.save(out+'/scene.jpg',quality=91,subsampling=0)
b=gf(np.asarray(im.resize((960,600),Image.LANCZOS)).astype('f'),(2.2,2.2,0)); Image.fromarray(b.round().astype('uint8')).save(out+'/scene_soft.jpg',quality=92,subsampling=0)
r=np.random.RandomState(4); N=256; o=np.zeros((N,N,3))
for c in range(3):
    for k,am in((4,1),(8,.55),(16,.3),(32,.16),(64,.08)):
        q=r.rand(k,k); from scipy.ndimage import zoom
        q=np.pad(q,3,mode='wrap'); zz=zoom(q,N/k,order=3,grid_mode=True,mode='nearest'); p=3*N//k; o[...,c]+=zz[p:p+N,p:p+N]*am
    x=o[...,c]; o[...,c]=(x-x.min())/(x.max()-x.min())
Image.fromarray((o*255).astype('uint8')).save(out+'/noise.png')
