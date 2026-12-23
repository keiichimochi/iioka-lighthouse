# 手続き的ディテール: 8層 1024² アルベド/法線, 植生アトラス
from common import *
from PIL import ImageDraw,ImageFilter
setup()
N=1024;rng=np.random.default_rng(7)
fx=np.fft.fftfreq(N)*N;FX,FY=np.meshgrid(fx,fx)
def ns(lo,hi,beta=1.,ax=1.,ay=1.,seed=None):
    g=np.random.default_rng(seed if seed is not None else rng.integers(1<<30)).standard_normal((N,N));k=np.hypot(FX*ax,FY*ay)
    a=np.where((k>=lo)&(k<=hi),np.maximum(k,1)**-beta,0);o=np.fft.ifft2(np.fft.fft2(g)*a).real;return (o-o.mean())/o.std()
def blur(a,s): return nd.gaussian_filter(a,s,mode='wrap')
def nrm(h,size,k=1): # h[m]
    d=size/N;gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*d)*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*d)*k
    l=np.sqrt(gx*gx+gy*gy+1);return -gx/l,-gy/l
A=[];M=[]
def put(col,h,size,rough,k=1):
    nx,ny=nrm(h,size,k);A.append((l2s(np.clip(col,.003,1))*255+.5).clip(0,255).astype(np.uint8))
    M.append(np.stack([nx*.5+.5,ny*.5+.5,np.clip(rough,0,1)],-1).__mul__(255).astype(np.uint8));print(len(A)-1,col.mean((0,1)).round(3),'rough',rough.mean().round(2),flush=True)
def voro(n,seed,jit=.9):
    r=np.random.default_rng(seed);gx,gy=np.meshgrid(np.arange(n),np.arange(n));px=(gx+.5+(r.random((n,n))-.5)*jit)*N/n;py=(gy+.5+(r.random((n,n))-.5)*jit)*N/n
    from scipy.spatial import cKDTree
    t=cKDTree(np.stack([px.ravel()%N,py.ravel()%N],-1),boxsize=N);Y,X=np.mgrid[0:N,0:N];d,i=t.query(np.stack([X.ravel(),Y.ravel()],-1).astype(float),k=2,workers=-1)
    return d[:,0].reshape(N,N)*n/N,d[:,1].reshape(N,N)*n/N,i[:,0].reshape(N,N)
def c3(*v): return np.array(v,float)
# 0 枯芝 2.4m
h=np.zeros((N,N));col=np.ones((N,N,3))*c3(.12,.095,.052)
im=Image.new('RGB',(N,N),(90,82,62));d=ImageDraw.Draw(im);hm=Image.new('L',(N,N),20);dh=ImageDraw.Draw(hm)
pal=[c3(.36,.28,.15),c3(.29,.225,.115),c3(.43,.35,.2),c3(.22,.165,.085),c3(.19,.17,.07),c3(.13,.14,.045)]
for i in range(60000):
    x,y=rng.random(2)*N;a=rng.random()*6.283;l=rng.uniform(9,30);t=i/60000;c=pal[rng.choice(6,p=[.3,.27,.13,.18,.08,.04])]*(.45+.6*t)
    b=a+rng.normal()*.5;p1=(x+math.cos(a)*l*.5,y+math.sin(a)*l*.5);p2=(p1[0]+math.cos(b)*l*.5,p1[1]+math.sin(b)*l*.5);cc=tuple(int(v) for v in l2s(c)*255)
    for ox in ((0,) if 30<x<N-30 else (0,N,-N)):
        for oy in ((0,) if 30<y<N-30 else (0,N,-N)):
            q=[(x+ox,y+oy),(p1[0]+ox,p1[1]+oy),(p2[0]+ox,p2[1]+oy)];w=2 if rng.random()<.55 else 1;d.line(q,fill=cc,width=w);dh.line(q,fill=int(40+200*t*rng.uniform(.6,1)),width=w)
col=s2l(np.asarray(im)/255.);h=blur(np.asarray(hm)/255.,.7)*.012
put(col*(1+.10*ns(2,12)[...,None]),h,2.4,.95-.06*np.asarray(hm)/255.,.8)
# 1 土・礫 3m
d1,d2,id_=voro(46,3);st=(np.random.default_rng(5).random(46*46)[id_]<.35);sh=np.sqrt(np.clip(1-(d1/.42)**2,0,1))*st
g=ns(4,500,1.1);t=np.random.default_rng(6).random(46*46)[id_]
col=c3(.25,.185,.115)*(1+.2*g[...,None]+.12*ns(80,500,.3)[...,None]);sc=c3(.27,.24,.2)*(.6+.7*t[...,None]);m=np.clip(sh*3,0,1)[...,None];col=col*(1-m)+sc*m*(1+.12*ns(60,500,.4)[...,None])
put(col,sh*.016+g*.004+ns(60,500,.6)*.0009,3,.93-.1*m[...,0],1)
# 2 アスファルト 2m
d1,d2,id_=voro(150,8,1);r=np.random.default_rng(9).random(150*150)[id_];e=np.clip((d2-d1)*3,0,1);g=ns(1,10,.8)
col=(c3(.078,.077,.074)*(.45+.5*e[...,None])*(.55+1.0*(r[...,None]**2)*1.0+.15))*(1.25+.07*g[...,None]);wh=(r>.965)[...,None]*e[...,None]*.13;col=col+wh
put(col,e*(.4+.6*r)*.0032,2,.86-.1*r*e,.8)
# 3 煉瓦 ヘリンボーン 1.6m (0.2x0.1)
u=N//16;ID=np.zeros((N,N),int);EX=np.zeros((N,N));Y,X=np.mgrid[0:N,0:N];cx,cy=X//u,Y//u;k=(cx-cy)%4
# k=0,1 横長の左/右, k=2,3 縦長
fxm,fym=(X%u)/u,(Y%u)/u
hx=np.where(k==0,fxm,np.where(k==1,fxm+1,0));
lx=np.where(k<2,np.where(k==0,fxm,fxm+1)/2,fxm);ly=np.where(k<2,fym,np.where(k==3,fym,fym+1)/2)
ox=np.where(k==1,cx-1,cx)%16;oy=np.where(k==2,cy-1,cy)%16;bid=oy*16+ox
sx=np.where(k<2,.2,.1);sy=np.where(k<2,.1,.2);ed=np.minimum(np.minimum(lx,1-lx)*sx,np.minimum(ly,1-ly)*sy)
ed=ed+ns(20,300,.8)*.0007;b=sm(.0022,.0055,ed);rr=np.random.default_rng(11);t=rr.random(256)[bid];t2=rr.random(256)[bid]
c0=c3(.40,.235,.135);c1=c3(.30,.155,.09);c2=c3(.47,.33,.20);bc=np.where(t[...,None]<.45,c0,np.where(t[...,None]<.75,c1,c2))*(.8+.35*t2[...,None])
bc=bc*(1+.10*ns(6,60,.6)[...,None]+.09*ns(100,500,.2)[...,None]);mo=c3(.17,.15,.12)*(1+.2*ns(60,500,.3)[...,None])
put(mo*(1-b[...,None])+bc*b[...,None],sm(.001,.008,ed)*.005+t2*.0012*b+ns(60,500,.5)*.00022,1.6,.92-.17*b,1)
# 4 コンクリ 3m
g=ns(1,40,1.1);p=ns(120,500,.2);cr=np.abs(ns(2,60,1.4));cl=1-sm(.0,.018,cr)*1.;cl*=sm(.2,1.2,ns(1,5,1))
col=c3(.37,.355,.32)*(1+.09*g[...,None]+.05*p[...,None])*(1-.55*cl[...,None])*(1-.35*(ns(60,300,.2)>2.6)[...,None])
put(col,-cl*.004+p*.0003+g*.0008,3,.86+.03*g,1)
# 5 砂 4m
w=ns(3,30,1);rp=np.sin((Y/N*22+w*.35+np.sin(X/N*2*np.pi*2)*.35)*2*np.pi)*.5+.5;gr=ns(150,512,0)
col=c3(.20,.172,.132)*(1+.07*ns(1,14,1)[...,None]+.13*gr[...,None]+.10*(rp[...,None]-.5)*sm(-.6,.8,w)[...,None])
put(col,rp*.011*sm(-.6,.8,w)+gr*.0006,4,.93+0*rp,1)
# 6 樹冠 20m
H=np.zeros((N,N));T=np.zeros((N,N));wx=ns(6,60,1)*.07;wy=ns(6,60,1)*.07
for n,s_ in((6,21),(8,24),(11,22),(15,23),(20,29)):
    d1,d2,i=voro(n,s_,.95);r=np.random.default_rng(s_).random(n*n)[i];sh=int(N/n)
    q=nd.map_coordinates(d1,[np.mgrid[0:N,0:N][0]+wy*sh*2,np.mgrid[0:N,0:N][1]+wx*sh*2],order=1,mode='grid-wrap');dm=np.sqrt(np.clip(1-(q/(.42+.16*r))**2,0,1))*(20/n)*.5*(.6+.6*r);T=np.where(dm>H,r*.7+.3*np.random.default_rng(s_+9).random(),T);H=np.maximum(H,dm)
lf=ns(24,300,.45);H2=H+lf*.10+ns(80,500,.2)*.012;ao=np.clip(H2-blur(H2,16)+.75,0.12,1.5);ao*=.45+.55*sm(.0,1.6,H2)
gc=c3(.043,.056,.022)[None,None]*(1-T[...,None])+c3(.085,.082,.036)*T[...,None];gc=np.where((T>.8)[...,None],c3(.10,.085,.05),gc)
put(gc*ao[...,None]*1.25*(1+.25*ns(100,500,.1)[...,None]),H2,20,.86+0*H,.75)
# 7 断崖 64m x 64m (v=標高/64)
def warp1(sd,amp): return ns(1,8,1.2,seed=sd)*amp
yy=(N-1-Y)/N*64;und=warp1(31,.35);yw=yy+und
lay=np.random.default_rng(33);prof=np.zeros(4096);yq=np.arange(4096)/64.
y0=0
while y0<64:
    th=lay.choice([.9,1.8,3.6,6.],p=[.25,.35,.25,.15])*lay.uniform(.6,1.4);prof[(yq>=y0)&(yq<y0+th)]=lay.normal();prof[(yq>=y0)&(yq<y0+.16)]-=1.6*lay.random();y0+=th
pr=np.interp((yw%64).ravel(),yq,nd.gaussian_filter1d(prof,1.6)).reshape(N,N)
gm=sm(-.8,1.2,ns(1,9,1));ril=ns(5,90,1.15,ax=1,ay=7.)*(.25+1.1*gm)
ril2=ns(2,30,1.1,ax=1,ay=3.5);blk=ns(2,60,1.1);pit=ns(60,400,.4)
loam=sm(50.5,53,yw+blk*1.5+ril2*.8);
mud=c3(.50,.455,.355)*(1+.055*pr[...,None])*(1+.05*blk[...,None]);stn=sm(.1,1.5,ril2+blk*.5)[...,None]
mud=mud*(1-stn*.42)+c3(.33,.235,.13)*stn*.42
lo=c3(.33,.185,.085)*(1+.13*pr[...,None])*(1+.16*blk[...,None]);dk=c3(.2,.10,.045);b2=sm(.6,1.4,pr)[...,None]*.5;lo=lo*(1-b2)+dk*b2
col=mud*(1-loam[...,None])+lo*loam[...,None]
fr=np.abs(ns(3,60,1.5));rel=pr*(.03+.09*sm(-.5,1,blk))+ril*.15+ril2*.26+blk*.22+pit*.035-.3*(1-sm(0,.05,fr))*sm(0,1,ns(1,6,1))
ao=np.clip(1+(rel-blur(rel,9))*2.0,.35,1.25)*np.clip(1+(rel-blur(rel,3))*2.5,.5,1.2)
put(col*ao[...,None]*(1+.06*pit[...,None])*(1+.05*ns(100,500,.1)[...,None]),rel,64,.92+0*rel,1.0)
Image.fromarray(np.concatenate(A,0)).save(OUT+'/terrain_detail.jpg',quality=88);Image.fromarray(np.concatenate(M,0)).save(OUT+'/terrain_detail_n.jpg',quality=78)
# 植生アトラス 2x2 各512: 0広葉低木 1クロマツ 2ススキ/笹 3枯れ低木
S2=2
def crown(kind,seed):
    r=np.random.default_rng(seed);n=512*S2;im=Image.new('RGBA',(n,n),(0,0,0,0));d=ImageDraw.Draw(im)
    if kind in(0,3):
        for i in range(26 if kind==3 else 7):
            x=n*.5+r.normal()*n*.03;y=n;a=-1.57+r.normal()*.45
            for s in range(9): 
                l=n*.075;x2=x+math.cos(a)*l;y2=y+math.sin(a)*l;d.line([(x,y),(x2,y2)],fill=(74,62,48,255),width=max(2,int(9-s)));x,y=x2,y2;a+=r.normal()*.28
        lb=[(r.normal()*.19+.5,.52+r.normal()*.17,r.uniform(.12,.2)) for _ in range(16)]+[(.5,.55,.3),(.33,.72,.2),(.67,.72,.2),(.5,.8,.25)]
        P=[]
        for k in range(15000 if kind==0 else 5200):
            cx,cy,R=lb[r.integers(len(lb))];a=r.random()*6.283;q=math.sqrt(r.random());z=math.sqrt(max(0,1-q*q));x=cx+math.cos(a)*q*R;y=cy+math.sin(a)*q*R
            if .03<x<.97 and .03<y<.99: P.append((z*R+r.normal()*.05,x,y,-math.sin(a)*q))
        P.sort();m=len(P)
        for i,(z,x,y,up) in enumerate(P):
            t=i/m;sh=(.22+.95*t**1.3)*(1+.42*up)*(1.05-.35*y)*r.uniform(.7,1.25)
            c=(c3(.055,.078,.024)*(1-0)+c3(.05,.03,.0)*r.random()**3) if kind==0 else (c3(.17,.115,.06) if r.random()<.75 else c3(.09,.09,.035))
            a=r.random()*6.283;l=n*r.uniform(.006,.0125);w=l*.45;X0,Y0=x*n,y*n;u=(math.cos(a),math.sin(a));v=(-u[1],u[0])
            d.polygon([(X0+u[0]*l,Y0+u[1]*l),(X0+v[0]*w,Y0+v[1]*w),(X0-u[0]*l,Y0-u[1]*l),(X0-v[0]*w,Y0-v[1]*w)],fill=tuple(int(q) for q in l2s(np.clip(c*sh*1.6,0.002,1))*255)+(255,))
    if kind==1:
        x,y=n*.42,n;pts=[]
        for s in range(14):
            x2=x+n*.012+r.normal()*n*.012;y2=y-n*.062;d.line([(x,y),(x2,y2)],fill=(70,58,48,255),width=int(24-s*1.45));x,y=x2,y2;pts.append((x,y))
        P=[]
        for s in range(4,14):
            for q in range(3):
                bx,by=pts[s];L=n*(.40-.024*(s-4))*r.uniform(.45,1)*(1 if r.random()<.62 else -1);ex,ey=bx+L,by-abs(L)*r.uniform(.0,.3);d.line([(bx,by),(ex,ey)],fill=(62,52,42,255),width=6)
                for w in np.linspace(.35,1.08,6): P.append((bx+(ex-bx)*w,by+(ey-by)*w-n*.012,n*r.uniform(.045,.07)))
        P+=[(pts[-1][0]+r.normal()*n*.05,pts[-1][1]+r.normal()*n*.025,n*.06) for _ in range(12)]
        tuf=[]
        for (cx,cy,R) in P:
            for _ in range(62): a=r.random()*6.283;q=math.sqrt(r.random());tuf.append((r.random()-math.sin(a)*q*.6,cx+math.cos(a)*q*R*1.25,cy+math.sin(a)*q*R*.55,-math.sin(a)*q))
        tuf.sort();m=len(tuf)
        for i,(z,x,y,up) in enumerate(tuf):
            c=c3(.044,.062,.022)*(.35+.9*i/m)*(1+.5*up)*r.uniform(.75,1.3)*1.5;cc=tuple(int(q) for q in l2s(np.clip(c,.002,1))*255)+(255,)
            for b in range(7): a=-1.57+(b-3)*.36+r.normal()*.15;l=n*.017;d.line([(x,y),(x+math.cos(a)*l,y+math.sin(a)*l)],fill=cc,width=2)
    if kind==2:
        B=[]
        for i in range(1500): B.append((r.random(),.5+float(np.clip(r.normal(),-2,2))*.095,r.uniform(.35,.95)))
        B.sort()
        for t,x,hh in B:
            x0=x*n;y0=n*1.0;a=r.normal()*.13+(x-.5)*1.5;H_=hh*n*.92*(1-abs(x-.5)*1.3);c=(c3(.40,.30,.155) if r.random()<.78 else c3(.15,.155,.05))*(.35+.8*t)*r.uniform(.75,1.2)
            pp=[];w=3.2 if r.random()<.5 else 2
            for s in range(9): u=s/8;pp.append((x0+math.sin(a)*H_*u+a*H_*.35*u**3,y0-H_*u*(1-.18*abs(a)*u*u),c*(.35+.75*u)))
            for s in range(8): d.line([pp[s][:2],pp[s+1][:2]],fill=tuple(int(q) for q in l2s(np.clip(pp[s][2],.002,1))*255)+(255,),width=int(w+1.5*(1-s/8)))
            if r.random()<.06:
                xx,yy_=pp[-1][:2]
                for q in range(34): b=-1.57+a*1.5+r.normal()*.4;l=n*r.uniform(.012,.035);d.line([(xx,yy_+q*1.5),(xx+math.cos(b)*l,yy_+q*1.5+math.sin(b)*l)],fill=(158,138,104,255) if r.random()<.5 else (132,112,80,255),width=1)
    im=im.resize((512,512),Image.LANCZOS);a=np.asarray(im).astype(np.float32);ex=np.minimum(np.arange(512),511-np.arange(512))/26.;a[...,3]*=np.clip(ex,0,1)[None,:]*np.clip(np.arange(512)/20.,0,1)[:,None];al=a[...,3:]/255;c=a[...,:3]
    # 透明部へ色を滲ませる
    f=c*al;w=al.copy()
    for s in(2,6,20,60): f=f+nd.gaussian_filter(f,(s,s,0))*1e-2;w=w+nd.gaussian_filter(w,(s,s,0))*1e-2
    return np.concatenate([np.where(al>.6,c,f/np.maximum(w,1e-6)),al*255],-1).clip(0,255).astype(np.uint8)
C=[crown(k,40+k) for k in range(4)];at=np.concatenate([np.concatenate(C[:2],1),np.concatenate(C[2:],1)],0)
Image.fromarray(at).save(OUT+'/terrain_foliage.webp',quality=88,method=4,exact=True);bg=at[...,:3]*(at[...,3:]/255.)+np.array([150,170,200])*(1-at[...,3:]/255.);Image.fromarray(bg.astype(np.uint8)).save('fol.jpg')
Image.fromarray(np.concatenate([np.concatenate(A[:4],1),np.concatenate(A[4:],1),np.concatenate(M[4:],1)],0)).resize((2000,1500)).save('det.jpg')
