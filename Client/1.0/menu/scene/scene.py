import bpy,math,random,sys,os
import numpy as np
from mathutils import Vector
W,H,SPP,OUT=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
T=sys.argv[5].rstrip('/')+'/'  # folder with Minecraft's own block textures
rnd=random.Random(75)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
# ---------- voxels
V={}
def put(x,y,z,m): V[(x,y,z)]=m
def rem(x,y,z): V.pop((x,y,z),None)
rs=np.random.RandomState(4)
def noise2(seed,scale):
    g=np.random.RandomState(seed).rand(64,64)
    def f(x,y):
        x=x/scale;y=y/scale;xi=math.floor(x);yi=math.floor(y);a=x-xi;b=y-yi
        a=a*a*(3-2*a);b=b*b*(3-2*b)
        q=lambda i,j:g[i%64,j%64]
        return (q(xi,yi)*(1-a)+q(xi+1,yi)*a)*(1-b)+(q(xi,yi+1)*(1-a)+q(xi+1,yi+1)*a)*b
    return f
n1,n2,n3=noise2(1,38),noise2(2,11),noise2(3,4)
ROAD=lambda y: 0.6+ (y-10)*0.16+5*math.sin(y/40)
def h(x,y):
    v=(n1(x,y)-.5)*9*min(1,max(0,(y-6)/50))+(n2(x,y)-.5)*3.2
    # mound for the survivor, right foreground
    d=math.hypot((x-15)/7.5,(y-17)/6); v+=4.2*max(0,1-d*d) if d<1 else 0
    # bank on the left foreground
    d=math.hypot((x+17)/9,(y-15)/8); v+=3.6*max(0,1-d*d) if d<1 else 0
    r=abs(x-ROAD(y))
    if r<9: k=max(0,min(1,(r-3.6)/5.4)); v=v*k+(-0.6)*(1-k)
    return v
G={}
for y in range(2,210):
    hw=int(18+y*1.05)
    for x in range(-hw,hw+1):
        z=round(h(x,y)); G[(x,y)]=z
        r=abs(x+.5-ROAD(y)); q=n3(x,y)
        if r<3.3 and rnd.random()>.13+.25*(q>.72):
            m='gray_concrete_powder' if rnd.random()<.8 else 'gravel'
            if abs(x+.5-ROAD(y))<.55 and (y//3)%2==0: m='yellow_concrete_powder'
        elif q<.42: m='gravel'
        elif q<.62: m='coarse_dirt'
        elif q<.7: m='soul_soil'
        else: m='gravel' if rnd.random()<.6 else 'light_gray_concrete_powder'
        put(x,y,z,m)
        for k in range(1,4 if y<60 else 3): put(x,y,z-k,'coarse_dirt' if k<3 else 'stone')
def ground(x,y): return G.get((round(x),round(y)),0)
# cooling towers
def tower(cx,cy,R,Ht,broken,seed):
    r=random.Random(seed); nn=noise2(seed+50,7)
    for z in range(-3,Ht):
        t=z/Ht; rr=R*math.sqrt(.36+ (t-.74)**2*1.18)
        for x in range(int(-rr-2),int(rr+3)):
            for y in range(int(-rr-2),int(rr+3)):
                d=math.hypot(x,y)
                if not(rr-1.3<=d<rr): continue
                a=math.atan2(y,x)
                if z<6 and int((a+7)*rr/2.2)%3==0: continue    # legs
                if broken:
                    cut=Ht*(.80+.17*math.sin(a*2+.6)+.09*(nn(a*14+60,3)-.5)*2)
                    if z>cut+ (nn(a*22+90,9)-.5)*9: continue
                    # fissure facing the camera
                    fx=-.05*R+3.2*math.sin(z/7.)+1.6*math.sin(z/2.7)
                    w=.8+(z/Ht-.34)*7.5
                    if y<0 and z>Ht*.32 and abs(x-fx)<w: 
                        continue
                m='light_gray_concrete' if r.random()<.72 else ('andesite' if r.random()<.6 else 'light_gray_concrete_powder')
                if t>.93 and not broken: m='red_concrete' if int(a*rr/4)%2==0 else 'white_concrete'
                s=nn(a*20+40,z/3.5)
                if s>.70: m='stone'
                if s>.84: m='cobblestone'
                put(int(cx+x),int(cy+y),z,m)
    if broken: # molten core light
        for x in range(int(-R*.55),int(R*.55)):
            for y in range(int(-R*.55),int(R*.55)):
                if math.hypot(x,y)<R*.5: put(int(cx+x),int(cy+y),int(Ht*.30),'GLOW')
                if math.hypot(x,y+R*.2)<2.6+.0*x:
                    for z in range(int(Ht*.30),int(Ht*.66)): put(int(cx+x),int(cy+y),z,'GLOW')
tower(50,152,30,84,True,11)
tower(112,190,31,88,False,12)
# reactor hall and chimneys
def box(x0,x1,y0,y1,z0,z1,m,hollow=True):
    for x in range(x0,x1):
        for y in range(y0,y1):
            for z in range(z0,z1):
                if hollow and x0<x<x1-1 and y0<y<y1-1 and z<z1-1: continue
                put(x,y,z,m if isinstance(m,str) else m(x,y,z))
conc=lambda x,y,z:'stone' if (x*7+z*13+y)%11<2 else 'gray_concrete' if z%7==0 else 'andesite'
box(8,30,132,150,-2,17,conc); box(64,88,128,142,-2,11,conc)
def dome(cx,cy,R):
    for x in range(-R,R+1):
        for y in range(-R,R+1):
            for z in range(0,R+1):
                d=math.sqrt(x*x+y*y+z*z*1.1)
                if R-1.2<=d<R: put(cx+x,cy+y,16+z,'light_gray_concrete' if rnd.random()<.85 else 'andesite')
dome(19,141,10)
for cx,Ht in((35,66),(3,52)):
    for z in range(0,Ht):
        for x in range(-2,3):
            for y in range(-2,3):
                if 1.2<math.hypot(x,y)<2.4: put(cx+x,140+y,z,'red_concrete' if (z//7)%2 else 'white_concrete')
    put(cx,138,Ht,'BEACON');put(cx+1,138,Ht,'BEACON')
# ruined city
def building(x0,y0,w,d,Ht,seed,style):
    r=random.Random(seed); nn=noise2(seed+99,6); wall,fr=style
    tilt=r.choice([-1,1])
    for x in range(w):
        for y in range(d):
            top=Ht*(.72+.28*nn(x*1.6+seed,y*1.6))-(x if tilt>0 else w-x)*r.choice([.2,.5])*(Ht/40)
            for z in range(-3,int(top)):
                edge=x in(0,w-1) or y in(0,d-1)
                floor=z%5==0
                if not edge and not floor: continue
                if edge and z%5 in(2,3) and (x if y in(0,d-1) else y)%4 in(1,2): 
                    if r.random()<.94: continue
                if floor and not edge and r.random()<.1: continue
                if edge and nn(x*2+z*.7,z*1.1+y)>.86: continue
                m=fr if floor or (x%4==0 and y in(0,d-1)) else wall
                put(x0+x,y0+y,z,m)
        if r.random()<.35: # rebar
            for k in range(r.randint(2,5)): put(x0+x,y0,int(Ht*.8)+k,'iron')
st=[('stone_bricks','gray_concrete'),('gray_concrete','stone'),('bricks','stone'),('light_gray_terracotta','gray_concrete'),('cyan_terracotta','stone'),('cobblestone','gray_concrete')]
k=0
for (bx,by,w,d,Ht) in [(-34,96,15,13,46),(-56,104,17,14,30),(-74,92,14,14,52),(-16,122,13,12,34),(-38,130,16,14,66),(-62,138,18,16,78),(-92,120,18,16,60),(-116,104,20,14,40),(-88,160,20,16,92),(-120,150,20,18,74),(-20,168,16,16,58),(-48,176,18,16,88),(-146,140,22,16,56),(-150,180,22,18,84),(140,150,18,14,40),(162,170,20,14,58),(150,120,14,14,24)]:
    k+=1; building(bx,by,w,d,Ht,k*7,st[k%len(st)])
# ruined house, left middle
def ruin(x0,y0,w,d,Ht,seed):
    r=random.Random(seed); z0=min(ground(x0,y0),ground(x0+w,y0+d))
    for x in range(w):
        for y in range(d):
            if not(x in(0,w-1) or y in(0,d-1)): continue
            t=Ht*(.35+.65*abs(math.sin(x*.55+y*.4+seed)))
            for z in range(-2,int(t)):
                if z in(2,3) and (x+y)%5 in(2,3): continue
                put(x0+x,y0+y,z0+z,r.choice(['bricks','bricks','cracked_stone_bricks','bricks','granite']))
    for _ in range(16): 
        x,y=x0+r.randint(-3,w+3),y0+r.randint(-4,d); put(x,y,ground(x,y)+1,r.choice(['bricks','cobblestone','cracked_stone_bricks']))
ruin(-31,40,12,9,8,3); ruin(20,46,10,8,6,8); ruin(-14,62,9,8,7,5)
# dead trees
def tree(x,y,Ht,seed,fat=0,leaves=.4,log='spruce_log'):
    r=random.Random(seed); z0=ground(x,y)+1
    for z in range(-1,Ht):
        put(x,y,z0+z,log)
        if fat and z<Ht*.6: put(x+1,y,z0+z,log);put(x,y+1,z0+z,log);put(x+1,y+1,z0+z,log)
    for _ in range(4+Ht//3):
        z=r.randint(int(Ht*.35),Ht-1); dx,dy=r.choice([(1,0),(-1,0),(1,0),(-1,0),(0,1),(0,-1)]); L=r.randint(2,3+Ht//5); px,py,pz=x,y,z0+z
        for i in range(L):
            px+=dx;py+=dy
            put(px,py,pz,log+'|'+('x' if dx else 'y'))
            if r.random()<.5: pz+=1; put(px,py,pz,log+'|'+('x' if dx else 'y'))
        for a in range(-1,2):
            for b in range(-1,2):
                for c in range(0,2):
                    if r.random()<leaves and (px+a,py+b,pz+c) not in V: put(px+a,py+b,pz+c,'leaves')
tree(-15,14,17,5,1,.42); tree(-24,23,15,6,0,.35); tree(24,27,13,9,0,.35); tree(30,34,16,14,1,.4); tree(-19,44,11,17,0,.2); tree(27,44,9,19,0,.25)
for i in range(60):
    y=rnd.randint(38,125); x=rnd.randint(int(-20-y*.75),int(20+y*.8))
    if abs(x-ROAD(y))>11 and (x,y) in G and not(-.42*y<x<.55*y and y<95): tree(x,y,rnd.randint(4,9),100+i,0,.12)
# barrels / glowing puddle
barrels=[]
px,py=4,15
for x in range(-1,3):
    for y in range(-1,2):
        if (x,y) in((-1,-1),(2,1),(2,-1)): continue
        gx,gy=px+x+4,py+y-3; 
# rocks
for i in range(90):
    y=rnd.randint(8,80); x=rnd.randint(int(-12-y*.8),int(12+y*.8))
    if (x,y) in G and abs(x-ROAD(y))>5 and not(y<24 and x>-6) : 
        z=G[(x,y)]; put(x,y,z+1,rnd.choice(['cobblestone','stone','andesite','gravel']))
        if rnd.random()<.3: put(x+1,y,G.get((x+1,y),z)+1,'cobblestone')
# ---------- materials
def img(name,colorspace='sRGB'):
    i=bpy.data.images.load(T+name+'.png',check_existing=True); return i
def mat(name,tex,tint=(1,1,1),alpha=False,sat=1,val=1):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=nt.nodes; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=.92
    t=N.new('ShaderNodeTexImage'); t.image=img(tex); t.interpolation='Closest'
    hs=N.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; hs.inputs['Value'].default_value=val
    mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.inputs[7].default_value=(*tint,1)
    nt.links.new(t.outputs['Color'],hs.inputs['Color']); nt.links.new(hs.outputs['Color'],mx.inputs[6]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs['Alpha'],b.inputs['Alpha'])
    return m
def emit(name,col,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=s; return m
warm=(1.0,.93,.74)
MATS={}
def getm(k):
    if k in MATS: return MATS[k]
    if k=='GLOW': m=emit(k,(.36,1,.05),7)
    elif k=='BEACON': m=emit(k,(1,.05,.02),14)
    elif k=='iron': m=mat(k,'iron_block',(.25,.18,.13))
    elif k=='leaves': m=mat(k,'oak_leaves',(.42,.33,.17),True)
    elif k.endswith('_log'): m=mat(k,k,(.8,.74,.64),sat=.55)
    elif k.endswith('_top'): m=mat(k,k,(.8,.74,.64),sat=.55)
    elif k=='yellow_concrete_powder': m=mat(k,k,(.8,.75,.6),sat=.8)
    elif k=='red_concrete': m=mat(k,k,(1,.8,.7),sat=.8)
    else: m=mat(k,k,warm,sat=.6)
    MATS[k]=m; return m
FACES=[((1,0,0),[(1,0,0),(1,1,0),(1,1,1),(1,0,1)]),((-1,0,0),[(0,1,0),(0,0,0),(0,0,1),(0,1,1)]),((0,1,0),[(1,1,0),(0,1,0),(0,1,1),(1,1,1)]),((0,-1,0),[(0,0,0),(1,0,0),(1,0,1),(0,0,1)]),((0,0,1),[(0,0,1),(1,0,1),(1,1,1),(0,1,1)]),((0,0,-1),[(0,1,0),(1,1,0),(1,0,0),(0,0,0)])]
cam=(-1.5,-1.0,3.6)
groups={}
for (x,y,z),m in V.items():
    base,_,ax=m.partition('|')
    for n,q in FACES:
        nb=(x+n[0],y+n[1],z+n[2]); o=V.get(nb)
        if o is not None and not(o=='leaves' and base!='leaves'): continue
        if y>60 and (n[1]==1 or n[2]==-1): continue
        uv=[(0,0),(1,0),(1,1),(0,1)]; key=base
        if base.endswith('_log'):
            axis={'':2,'x':0,'y':1}[ax]
            if n[axis]!=0: key=base+'_top'
            elif axis==0 or (axis==1 and n[2]!=0 and False): uv=[(0,1),(0,0),(1,0),(1,1)]
            elif axis==1 and n[0]!=0: uv=[(0,1),(0,0),(1,0),(1,1)]
        groups.setdefault(key,[]).append(([(x+a,y+b,z+c) for a,b,c in q],uv))
nf=0
for k,fs in groups.items():
    vs=[p for f,_ in fs for p in f]; me=bpy.data.meshes.new(k)
    me.from_pydata(vs,[],[tuple(range(i*4,i*4+4)) for i in range(len(fs))])
    ul=me.uv_layers.new(); ul.data.foreach_set('uv',np.array([u for _,q in fs for u in q],dtype='f').ravel())
    me.materials.append(getm(k)); ob=bpy.data.objects.new(k,me); S.collection.objects.link(ob); nf+=len(fs)
print('faces',nf)
# ---------- props from boxes
def cube(p,s,m,rot=(0,0,0),parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot); o=bpy.context.object; o.scale=s
    if isinstance(m,str): m=getm(m)
    o.data.materials.append(m)
    if parent: o.parent=parent
    return o
def flat(name,col,rough=.7,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; return m
suit=flat('suit',(.85,.55,.02)); dark=flat('dark',(.02,.02,.018)); strap=flat('strap',(.09,.06,.03)); tank=flat('tank',(.16,.17,.15),.4,.6)
# pixel-shaded suit: checker-ish noise at 1/16 block
N=suit.node_tree.nodes; L=suit.node_tree.links
tc=N.new('ShaderNodeTexCoord'); vm=N.new('ShaderNodeVectorMath'); vm.operation='SNAP'; vm.inputs[1].default_value=(1/16,)*3
geo=N.new('ShaderNodeNewGeometry'); wn=N.new('ShaderNodeTexWhiteNoise'); cr=N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.58,.34,.01,1); cr.color_ramp.elements[1].color=(.9,.62,.03,1)
L.new(geo.outputs['Position'],vm.inputs[0]); L.new(vm.outputs[0],wn.inputs['Vector']); L.new(wn.outputs['Value'],cr.inputs[0]); L.new(cr.outputs[0],N['Principled BSDF'].inputs['Base Color'])
sx,sy=2.0,16.6; sz=ground(sx,sy)+1; print('SURV',sx,sy,sz)
P=2.35/32
E0=bpy.data.objects.new('surv',None); S.collection.objects.link(E0); E0.location=(sx,sy,sz); E0.rotation_euler=(0,0,-.18)
def part(cx,cy,cz,w,d,hh,m,rot=(0,0,0)): return cube((cx*P,cy*P,cz*P),(w*P,d*P,hh*P),m,rot,E0)
part(-2,-.6,6,4,4,12,suit,(-.10,0,0)); part(2,.6,6,4,4,12,suit,(.12,0,0)); part(-2,-1,1.7,4.4,4.6,3.4,dark); part(2,1,1.7,4.4,4.6,3.4,dark)
part(0,0,18,8,4,12,suit); part(0,0,12.6,8.4,4.4,1.2,strap)
part(-6,0,18,4,4,12,suit,(.1,.1,0)); part(6,0,18,4,4,12,suit,(-.15,-.08,0)); part(-6.6,.2,12.6,4.3,4.3,2.6,dark); part(6.6,-.6,12.6,4.3,4.3,2.6,dark)
part(0,0,28,8.4,8.4,8.4,suit,(0,0,-.25)); part(0,4.4,27,6,1.4,5,dark,(0,0,-.25))
part(-1.8,-3.6,19,3,3,9,tank); part(1.8,-3.6,19,3,3,9,tank); part(0,-3.4,23.6,5,1,1.2,strap); part(0,-2.4,16,8.2,.6,1,strap)
# lantern in right hand
part(8.2,-1.5,8,3,3,4,emit('lamp',(1,.5,.1),9)); part(8.2,-1.5,10.6,3.6,3.6,.9,dark); part(8.2,-1.5,5.7,3.6,3.6,.9,dark)
bpy.ops.object.light_add(type='POINT',location=(sx+.75,sy-.35,sz+.45)); l=bpy.context.object.data; l.energy=70; l.color=(1,.6,.2); l.shadow_soft_size=.15
# barrels with trefoil band
by=flat('barrelY',(.75,.5,.01),.5); bk=flat('barrelK',(.03,.03,.03),.5)
def barrel(x,y,tip=0):
    z=ground(x,y)+1
    for i,(m,hh) in enumerate(((by,.3),(bk,.12),(by,.36),(bk,.12),(by,.3))):
        off=[.15,.36,.6,.84,1.05][i]
        if tip: cube((x+off-.5,y,z+.4),(hh,.8,.8),m,(0,0,0))
        else: cube((x,y,z+off),(.8 if m is by else .84,)*2+(hh,),m)
barrel(8.4,17.2); barrel(9.6,17.6); barrel(7.6,15.4,1); barrel(-9.4,16,0); barrel(9.2,18.7); barrel(10.7,16.6)
goo=emit('goo',(.3,1,.04),1.7)
for a,b in((8,14),(9,14),(8,15),(9,15),(7,14),(10,15),(9,13),(10,14),(8,13)):
    z=ground(a,b)+1; cube((a+.5,b+.5,z+.03),(1,1,.06),goo)
bpy.ops.object.light_add(type='POINT',location=(9,14.2,ground(9,14)+1.8)); l=bpy.context.object.data; l.energy=38; l.color=(.4,1,.1); l.shadow_soft_size=.5
# warning sign (diamond) + fence
wood=getm('spruce_log')
sgx,sgy=6.9,18.4; z=ground(7,18)+1
cube((sgx,sgy,z+1.3),(.16,.16,2.8),wood,(0,.07,0))
# trefoil image
import PIL.Image as I, PIL.ImageDraw as D
im=I.new('RGB',(32,32),(236,180,0)); 
for a in range(32):
    for b in range(32):
        X,Y=a-15.5,b-15.5; r=math.hypot(X,Y); th=(math.degrees(math.atan2(-Y,X))+360)%360
        if a<2 or b<2 or a>29 or b>29 or r<2.3 or (4<r<11.5 and any(abs((th-c+180)%360-180)<30 for c in(90,210,330))): im.putpixel((a,b),(18,16,10))
        elif random.Random(a*77+b).random()<.12: im.putpixel((a,b),(180,120,20))
im.save(os.path.join(os.path.dirname(os.path.abspath(OUT)),'sign.png'))
sm=mat('sign','stone'); 
for nd in sm.node_tree.nodes:
    if nd.type=='TEX_IMAGE': nd.image=bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(OUT)),'sign.png'))
bpy.ops.mesh.primitive_plane_add(size=1.5,location=(sgx,sgy-.12,z+2.4),rotation=(math.pi/2,.07,0)); bpy.context.object.data.materials.append(sm)
cube((sgx,sgy-.03,z+2.4),(1.5,.08,1.5),dark,(0,.07,0))
def fence(x0,x1,y):
    for x in range(x0,x1,2):
        z=ground(x,y)+1
        if rnd.random()<.8: cube((x+.5,y+.5,z+.75),(.22,.22,1.5+rnd.random()*.4),wood,(rnd.uniform(-.15,.15),rnd.uniform(-.2,.2),0))
        if rnd.random()<.7:
            for q in(.55,1.1): cube((x+1.5,y+.5,z+q),(2,.05,.06),dark,(0,rnd.uniform(-.12,.12),0))
fence(-30,-9,19); fence(16,34,22)
# pylons
def beam(a,b,t,m):
    a,b=Vector(a),Vector(b); d=b-a; o=cube((a+b)/2,(t,t,d.length),m); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return o
steel=flat('steel',(.07,.055,.04),.7,.3)
tops=[]
def pylon(x,y,Ht,lean):
    z0=ground(x,y); f=lambda t,sx_,sy_:(x+lean*t*t*Ht+sx_*(2.8*(1-t)+.5*t),y+sy_*(2.8*(1-t)+.5*t),z0+t*Ht)
    for sx_ in(-1,1):
        for sy_ in(-1,1): beam(f(0,sx_,sy_),f(1,sx_,sy_),.42,steel)
    n=7
    for i in range(n):
        a,b=i/n,(i+1)/n
        for sy_ in(-1,1): beam(f(a,-1,sy_),f(b,1,sy_),.24,steel); beam(f(a,1,sy_),f(b,-1,sy_),.24,steel)
    arms=[]
    for t,wd in((.72,6.5),(.86,5)):
        c=f(t,0,0); beam((c[0]-wd,y,c[2]),(c[0]+wd,y,c[2]),.42,steel); beam((c[0]-wd,y,c[2]),(c[0],y,c[2]+1.8),.24,steel); beam((c[0]+wd,y,c[2]),(c[0],y,c[2]+1.8),.24,steel)
        arms+=[(c[0]-wd,y,c[2]-.8),(c[0]+wd,y,c[2]-.8)]
    tops.append(arms)
pylon(-46,66,27,-.05); pylon(-11,92,28,.03); pylon(24,112,28,.10); 
for A,B in zip(tops,tops[1:]):
    for i,(a,b) in enumerate(zip(A,B)):
        if i==3 and A is tops[1]: continue
        prev=a
        for s in range(1,13):
            t=s/12; p=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t-3.2*4*t*(1-t)); beam(prev,p,.1,dark); prev=p
# ---------- light
sun_dir=Vector((.145,1,.135)).normalized()
bpy.ops.object.light_add(type='SUN'); s=bpy.context.object; s.rotation_euler=sun_dir.to_track_quat('Z','Y').to_euler(); s.data.energy=9; s.data.color=(1,.74,.34); s.data.angle=.03
bpy.ops.object.light_add(type='SUN'); s=bpy.context.object; s.rotation_euler=Vector((-.7,-.9,.9)).to_track_quat('Z','Y').to_euler(); s.data.energy=.3; s.data.color=(1,.86,.5); s.data.angle=1.2
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.95,.72,.25,1); w.node_tree.nodes['Background'].inputs[1].default_value=.34
bpy.ops.object.light_add(type='POINT',location=(50,122,40)); l=bpy.context.object.data; l.energy=14000; l.color=(.45,1,.1); l.shadow_soft_size=4
# ---------- camera
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); S.collection.objects.link(co); co.location=cam; cd.lens=25; cd.clip_end=900
co.rotation_euler=Vector((.03,1,.145)).to_track_quat('-Z','Y').to_euler(); S.camera=co
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.03; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.transparent_max_bounces=12
S.render.resolution_x=W; S.render.resolution_y=H; S.render.film_transparent=True; S.view_settings.view_transform='Raw'
S.render.threads_mode='FIXED'; S.render.threads=4
vl=S.view_layers[0]; vl.use_pass_z=True; vl.use_pass_emit=True
S.render.image_settings.media_type='MULTI_LAYER_IMAGE'; S.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth='32'; S.render.image_settings.exr_codec='ZIP'
S.render.filepath=OUT
from bpy_extras.object_utils import world_to_camera_view as wc
bpy.context.view_layer.update()
p=wc(S,co,co.location+sun_dir*500); print('SUNPOS',p.x,p.y)
for nm,q in(('beacon1',(35.5,138,66)),('beacon2',(3.5,138,52)),('core',(50,122,40)),('towertop',(50,152,74)),('tower2top',(112,190,88)),('lamp',(sx+.5,sy,sz+.55)),('goo',(9,14.5,ground(9,14)+1))):
    p=wc(S,co,Vector(q)); print(nm,round(p.x,4),round(p.y,4),round(p.z,1))
bpy.ops.render.render(write_still=True)
