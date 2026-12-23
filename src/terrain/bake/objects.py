# 係留漁船の検出・樹木配置・灯火
from common import *
from PIL import ImageDraw
def boats():
    # 0.4m/px 港内
    c_=BAKE.get('boats')
    if not c_: print('boats: 設定が無いため省略');return
    hx,hz,hS,_=hires_cfg()
    S=c_['size'];n=c_['n'];cx,cz=c_['cx'],c_['cz'];px_=S/n;x,z=grid(cx,cz,S,n);ph=photo(18,x,z)/255.;lin=s2l(ph);lum=lin@np.array([.33,.34,.33])
    d=np.load('hires.npz');sd=bil(d['sd'].astype(np.float32),x,z,hx,hz,hS);q=bil(d['q'].astype(np.float32),x,z,hx,hz,hS)
    ok=(q>.5)&(sd<4.5)
    # 水面=暗い青緑
    white=np.clip((lum-.10)/.25,0,1);white=np.where((sd>.8)&(lin[...,0]>lin[...,2]*1.02),0,white)
    white[~ok]=0;wat=(lum<.07)&(sd<3)
    C=[]
    for L,W in((9,2.6),(12.5,3.2),(17,4.2)):
        for k in range(24):
            t=k*math.pi/24;m=int(L/px_)+10;yy,xx=np.mgrid[-m//2:m//2+1,-m//2:m//2+1]*px_;u=xx*math.cos(t)+yy*math.sin(t);v=-xx*math.sin(t)+yy*math.cos(t)
            ta=1-np.clip((np.abs(u)/(L/2)-.55)/.45,0,1)**2*.75
            ins=(np.abs(u)<L/2)&(np.abs(v)<W/2*ta);sid=(np.abs(u)<L*.42)&(np.abs(v)>W/2+.1)&(np.abs(v)<W/2+.8);end=(np.abs(u)>L/2+.2)&(np.abs(u)<L/2+1.6)&(np.abs(v)<W/2)
            ker=ins/ins.sum()-.55*sid/sid.sum()-.35*end/end.sum()
            from scipy.signal import fftconvolve
            sc=fftconvolve(white,ker[::-1,::-1],mode='same')*(1+.012*L);mx=nd.maximum_filter(sc,5);P=np.argwhere((sc==mx)&(sc>.21))
            C+=[(sc[i,j],x[i,j],z[i,j],t,L,W) for i,j in P]
    C.sort(reverse=True);K=[]
    occ=Image.new('L',(n,n),0);dr=ImageDraw.Draw(occ)
    for s,X,Z,t,L,W in C:
        c,sn=math.cos(t),math.sin(t);px=lambda a,b:((X+a*c-b*sn-cx+S/2)/px_,(Z+a*sn+b*c-cz+S/2)/px_)
        g=[px(a*L*.46,b*W*.36) for a in np.linspace(-1,1,9) for b in(-1,0,1)]
        if any(occ.getpixel((min(max(int(u),0),n-1),min(max(int(v),0),n-1))) for u,v in g): continue
        dr.polygon([px(L*.5,W*.42),px(-L*.5,W*.42),px(-L*.5,-W*.42),px(L*.5,-W*.42)],fill=255)
        if bil(d['sd'].astype(np.float32),np.array([X]),np.array([Z]),hx,hz,hS)[0]>1.0: continue
        i,j=int((Z-cz+S/2)/px_),int((X-cx+S/2)/px_);col=lin[i-3:i+4,j-3:j+4].mean((0,1));K.append([round(float(X),1),round(float(Z),1),round(t,2),L,int(col[2]>col[0]*1.25),int(col[1]>col[0]*1.15 and col[1]>col[2])])
    # 岸壁の向きへ揃え、重なりを除く
    sg=nd.gaussian_filter(sd,6);gz,gx=np.gradient(sg);K2=[]
    def corners(X,Z,t,L,f=.86):
        c,sn=math.cos(t),math.sin(t);W=L*.27*f;L=L*f;return np.array([(X+a*L*c-b*W*sn,Z+a*L*sn+b*W*c) for a in np.linspace(-.5,.5,7) for b in(-.5,0,.5)])
    def inside(p,b):
        X,Z,t,L=b[:4];q=p-np.array([X,Z]);u=q@np.array([math.cos(t),math.sin(t)]);v=q@np.array([-math.sin(t),math.cos(t)]);return ((abs(u)<L*.47)&(abs(v)<L*.27*.45)).any()
    for b in K:
        i,j=int((b[1]-cz+S/2)/px_),int((b[0]-cx+S/2)/px_)
        ql=c_.get('quayLimit');sx_=c_.get('smallMinX')
        if (ql and b[1]>np.interp(b[0],*zip(*ql))) or sd[i,j]>-.9 or b[0]<c_.get('minX',-np.inf) or (sx_ is not None and b[0]<sx_ and b[3]<10): continue
        a=math.atan2(gz[i,j],gx[i,j]);d_=(b[2]-a)/(math.pi/2);e=abs(d_-round(d_))*90
        if e<34 or b[3]<10: b[2]=round(a+round(d_)*math.pi/2,2)
        if sd[i,j]>-b[3]*.15: # 岸壁に食い込む分を沖へ
            pu=b[3]*.16+sd[i,j];b[0]=round(b[0]-math.cos(a)*pu,1);b[1]=round(b[1]-math.sin(a)*pu,1)
        if any(math.hypot(b[0]-k[0],b[1]-k[1])<18 and (inside(corners(*b[:4]),k) or inside(corners(*k[:4]),b)) for k in K2): continue
        K2.append(b)
    e_=c_.get('extra') # 手置きの船 [x,長さ,青,緑]
    if e_: K2+=[[X_,e_['z0']+(X_-e_['x0'])*e_['slope'],e_['yaw'][0] if i_%3 else e_['yaw'][1],L_,b_,g_] for i_,(X_,L_,b_,g_) in enumerate(e_['boats']) if not any(math.hypot(X_-k[0],e_['z0']-k[1])<9 for k in K2)]
    K=[[float(v) for v in b[:4]]+b[4:] for b in K2];print('boats',len(K));json.dump(K,open(OUT_+'/terrain_boats.json','w'),separators=(',',':'))
    im=Image.fromarray((ph*255).astype(np.uint8));dd=ImageDraw.Draw(im)
    for X,Z,t,L,b,g in K:
        c,sn=math.cos(t),math.sin(t);W=L*.27;p=[((X+a*c-b_*sn-cx+S/2)/px_,(Z+a*sn+b_*c-cz+S/2)/px_) for a,b_ in((L/2,0),(L/3,W/2),(-L/2,W/2),(-L/2,-W/2),(L/3,-W/2),(L/2,0))];dd.line(p,fill=(255,0,0),width=2)
    im.crop(c_.get('debugCrop')).save('boats.jpg')
def trees():
    c_=BAKE.get('trees')
    if not c_: print('trees: 設定が無いため省略');return
    LV=levels();ncx,ncz,nS=LV['near'][:3];ox,oz=ncx-nS/2,ncz-nS/2;nN=int(nS)
    r=np.random.default_rng(3);A={k:np.asarray(Image.open(f'{OUT_}/terrain_aux_{k}.png')).astype(np.float32) for k in LV}
    ph=s2l(np.asarray(Image.open(OUT_+'/terrain_near.jpg'))/255.);k_=ph.shape[0]/nS
    B=np.array(allb());from scipy.spatial import cKDTree;bt=cKDTree(B[:,:2])
    fence=c_.get('exclude') # 植えない敷地の多角形
    if fence:
        im=Image.new('L',(nN,nN),0);ImageDraw.Draw(im).polygon([(x-ox,z-oz) for x,z in fence],fill=255);site=nd.distance_transform_edt(np.asarray(im)==0)
    else: site=np.full((nN,nN),1e9)
    out=[]
    def add(L,step,x0,x1,z0,z1,th,rmin,rmax):
        cx,cz,S,n,st=LV[L];gx,gz=np.meshgrid(np.arange(x0,x1,step),np.arange(z0,z1,step));x=(gx+r.random(gx.shape)*step*.95).ravel();z=(gz+r.random(gx.shape)*step*.95).ravel()
        f=bil(A[L][...,2],x,z,cx,cz,S)/255;R=np.hypot(x,z);m=(f>th+r.random(x.size)*.35)&(R>=rmin)&(R<rmax);x,z,f=x[m],z[m],f[m]
        dd,_=bt.query(np.stack([x,z],-1));m=dd>7;return x[m],z[m],f[m]
    # 近距離の藪(<230m) 細かく / 林
    for step,rm,rM,th in c_['rings']:
        x,z,f=add('near',step,ox,ox+nS,oz,oz+nS,th,rm,rM);ins=site[(z-oz).astype(int).clip(0,nN-1),(x-ox).astype(int).clip(0,nN-1)]
        m=ins>1.6;x,z,f,ins=x[m],z[m],f[m],ins[m]
        for a,b,i in zip(x,z,ins):
            near=i<14;h=r.uniform(1.0,1.9) if near else (r.uniform(1.5,3.6) if a<c_['lowWestX'] else r.uniform(3,6.5));k=r.choice([0,3,2],p=[.34,.2,.46] if near else ([.52,.2,.28] if i<60 and a<c_['windX'] else [.76,.18,.06]));out.append((a,b,h if k!=2 else min(h,2.),k))
    # 柵の外側に沿うススキ帯・崖肩の草
    q_=c_.get('reed')
    if q_:
        X,Z=np.meshgrid(np.arange(*q_['x'],.85),np.arange(*q_['z'],.85));x=(X+r.random(X.shape)*.8).ravel();z=(Z+r.random(X.shape)*1.2).ravel();i=site[(z-oz).astype(int),(x-ox).astype(int)]
        wd=np.where(x<q_['narrowX'],9,9.5);m=(i>.9)&(i<wd)&(r.random(x.size)<np.where(i<5,.6,.28))&(z>q_['minZ'])&~inbox(x,z,q_['skip']);print('reed',m.sum())
        for a,b,q in zip(x[m],z[m],i[m]): out.append((a,b,r.uniform(.8,1.45)*(1 if q>2 else .8),2 if r.random()<.84 else 0))
    # 南崖の藪
    q_=c_.get('cliffBush')
    if q_:
        x=r.uniform(*q_['x'],q_['count']);z=r.uniform(*q_['z'],q_['count']);u=((x-ox)*k_).astype(int);v=((z-oz)*k_).astype(int);c=ph[v,u];lum=c.mean(-1);gr=c[:,0]/np.maximum(c[:,1],.004)
        s=bil(A['near'][...,0],x,z,ncx,ncz,nS);i=site[(z-oz).astype(int),(x-ox).astype(int)];m=(s>150)&(lum<.085)&(gr<1.18)&(i>9)&(z>q_['minZ']-np.maximum(x-q_['slopeFromX'],0)*.5)&(bil(A['near'][...,2],x,z,ncx,ncz,nS)<60);print('cliff bush',m.sum())
        for a,b in zip(x[m],z[m]): out.append((a,b,r.uniform(1.2,3.2),0 if r.random()<.7 else 3))
    n1=len(out)
    # 港湾〜市街の樹木 / 海岸クロマツ林
    for g_ in (c_.get('groves',[]) if 'harb' in LV else []):
        x,z,f=add('harb',7,*g_['x'],*g_['z'],.3,0,1e9)
        for a,b in zip(x,z): out.append((a,b,r.uniform(4,8.5),0 if r.random()<g_['broadleaf'] else 1))
    q_=c_.get('pines')
    if q_:
        M=A['mid'];gx,gz=np.meshgrid(np.arange(*q_['x'],11.),np.arange(*q_['z'],11.));x=(gx+r.random(gx.shape)*11).ravel();z=(gz+r.random(gx.shape)*11).ravel()
        s=(bil(M[...,0],x,z,*LV['mid'][:3])-128)*2;m0=np.asarray(Image.open(OUT_+'/terrain_mid.jpg'))/255.;m0=s2l(m0);lum=bil(m0.mean(-1),x,z,*LV['mid'][:3]);gr=bil(m0[...,0]/np.maximum(m0[...,1],.004),x,z,*LV['mid'][:3])
        from scipy.ndimage import gaussian_filter
        nz=bil(gaussian_filter(r.standard_normal((512,512)),3)*10,x,z,*LV['mid'][:3])
        m=(s>70)&(s<215)&(lum<.125)&(gr<1.2)&(r.random(x.size)<.55+.3*nz);dd,_=bt.query(np.stack([x,z],-1));m&=dd>9
        if q_.get('skip'): m&=~inbox(x,z,q_['skip'])
        print('pines',m.sum())
        for a,b in zip(x[m],z[m]): out.append((a,b,r.uniform(5,10),1))
    o=np.array(out);print('trees',len(o),'near',n1,[int((o[:,3]==k).sum()) for k in range(4)])
    e=np.stack([o[:,0]*4,o[:,1]*4,o[:,2]*100,o[:,3]],-1);e.round().astype('<i2').tofile(OUT_+'/terrain_trees.bin')
def lights():
    r=np.random.default_rng(5);Q=[] # x,z,h,I[cd],type  type:0白LED 1電球色 2Na 3水銀灯 4赤 5緑 6青白投光
    c_=BAKE.get('lights',{});LV=levels()
    B=np.array(allb());from scipy.spatial import cKDTree;bt=cKDTree(B[:,:2])
    ex=c_.get('exclude');site=lambda x,z:ex is not None and bool(inbox(x,z,ex))
    N=set()
    for R in json.load(open(OUT_+'/roads.json')):
        k=R[0];g=np.array(R[1:]).reshape(-1,2);acc=r.uniform(0,40)
        for a,b in zip(g[:-1],g[1:]):
            L=np.hypot(*(b-a));
            if L<.1: continue
            t=(b-a)/L;nrm_=np.array([-t[1],t[0]])
            while acc<L:
                p=a+t*acc+nrm_*(3 if k==1 else 4.5);den=len(bt.query_ball_point(p,120));acc+={3:38,2:48,1:42}[k]*r.uniform(.8,1.25)*(1 if den>14 else (2 if den>4 else 4.5))
                c=(round(p[0]/14),round(p[1]/14))
                if c in N or site(*p): continue
                N.add(c);ty=r.choice([0,3,2,1],p=[.62,.2,.08,.10] if k==1 else [.45,.15,.35,.05]);Q.append((p[0],p[1],5.2 if k==1 else 8.5,(110 if k==1 else 420)*r.uniform(.6,1.4),ty))
            acc-=L
        if k>=2 and r.random()<.22: Q.append((*g[0],5.5,60,r.choice([4,5])))
    print('road',len(Q))
    for b in B:
        if site(b[0],b[1]): continue
        A_=b[2]*b[3]
        if r.random()<.62:
            for _ in range(1 if A_<350 else 3):
                a=r.random()*6.28;Q.append((b[0]+math.cos(a)*(b[2]/2+.6),b[1]+math.sin(a)*(b[3]/2+.6),r.uniform(1.6,2.6+2.6*(b[5]>1.7)),r.uniform(6,34)*(1 if A_<350 else 4),r.choice([1,0,2],p=[.68,.27,.05])))
    print('+house',len(Q))
    # 漁港の灯
    for x,z in c_.get('harbor',[]): Q.append((x,z,9,r.uniform(700,1800),r.choice([2,3,0,6],p=[.36,.26,.26,.12])))
    # 遠景の町と海岸線沿いの灯り
    T=c_.get('towns',[]);st=c_.get('coastStrip');far_ex=c_.get('farExclude')
    if height('far') and (T or st):
        g=height('far');r0,r1,hn,ha=g['r0'],g['r1'],g['nr'],g['na']
        F=np.fromfile(OUT_+'/h_far.bin','<i2').reshape(hn,ha).astype(np.float32)
        def hf(x,z):
            R=np.hypot(x,z);a=np.degrees(np.arctan2(x,-z))%360;return nd.map_coordinates(F,[np.log(np.maximum(R,r0)/r0)/np.log(r1/r0)*(hn-1),a*(ha/360)],order=1,mode='grid-wrap')
        pj=lambda la,lo:(lambda q:(q[0],-q[1]))(P(lo,la))
        for la,lo,s,n in T:
            x0,z0=pj(la,lo);x=x0+r.standard_normal(n)*s;z=z0+r.standard_normal(n)*s;Q+=far_(x,z,hf,r,far_ex)
        # 海岸線沿い(国道128/波乗り道路)の帯: 陸側0.2-3km
        for i in range(st['count'] if st else 0):
            t=r.random()**.8;R=st['r0']+t*st['span']
            a=np.radians(np.arange(*st['az'],.05));h=hf(R*np.sin(a),-R*np.cos(a));j=np.argmax(h>0)
            if h[j]<=0: continue
            off=r.exponential(1500)+80;A0=a[j]+off/R;Q+=far_(np.array([R*np.sin(A0)]),np.array([-R*np.cos(A0)]),hf,r,far_ex)
    q=np.array(Q);print('lights',len(q));np.random.default_rng(1).shuffle(q)
    e=np.stack([q[:,0],q[:,1],q[:,2],q[:,3],q[:,4]],-1).astype('<f4');e.tofile(OUT_+'/terrain_lights.bin')
    # 地表の光溜まり
    C=np.array([[1,.93,.82],[1,.66,.33],[1,.5,.14],[.62,1,.88],[1,.1,.05],[.1,1,.5],[.8,.93,1.]])
    for L,n,sg in(('near',1024,1),('harb',1024,1),('mid',2048,1)):
        if L not in LV: continue
        cx,cz,S=LV[L][:3];g=np.zeros((n,n,3));px=S/n;u=((q[:,0]-cx+S/2)/px).astype(int);v=((q[:,1]-cz+S/2)/px).astype(int);m=(u>=0)&(u<n)&(v>=0)&(v<n)
        for hh in(2.2,5.2,8.7):
            k=m&(abs(q[:,2]-hh)<1.8);a=np.zeros((n,n,3));np.add.at(a,(v[k],u[k]),C[q[k,4].astype(int)]*(q[k,3])[:,None]/px**2)
            w=int(min(hh*5,60)/px)+2;yy,xx=np.mgrid[-w:w+1,-w:w+1]*px;ker=hh/(xx**2+yy**2+hh*hh)**1.5
            from scipy.signal import fftconvolve
            for c in range(3): g[...,c]+=fftconvolve(a[...,c],ker*px**2,mode='same')
        g=np.clip(g,0,None);print(L,'E lux',np.percentile(g,[50,90,99,100]).round(2));Image.fromarray((np.sqrt(np.clip(g/30,0,1))*255).astype(np.uint8)).save(f'{OUT_}/terrain_glow_{L}.jpg',quality=85)
def far_(x,z,hf,r,ex):
    R=np.hypot(x,z);h=hf(x,z);m=(h>0)&(h<120)
    if ex: m&=~inbox(x,z,ex['box'])&(R>ex['minR'])
    n=int(m.sum())
    if not n: return []
    ty=r.choice([0,3,2,1,4],n,p=[.42,.14,.16,.265,.015]);I=np.exp(r.normal(5.4,.95,n))
    return list(zip(x[m],z[m],r.uniform(5,14,n),np.clip(I,40,6000),ty))
def houses():
    from scipy.signal import fftconvolve
    from scipy.spatial import cKDTree
    c_=BAKE.get('houses')
    if not c_: print('houses: 設定が無いため省略');return
    LV=levels();dc=c_.get('detect') if 'harb' in LV else None;mc=c_.get('mid')
    B=[b for b in json.load(open(OUT_+'/buildings.json')) if b[2]*b[3]>25];r=np.random.default_rng(4)
    xz=np.array(B)[:,:2];bt=cKDTree(xz);RP=[]
    for R in json.load(open(OUT_+'/roads.json')):
        g=np.array(R[1:]).reshape(-1,2)
        for a,b in zip(g[:-1],g[1:]):
            L=np.hypot(*(b-a));n=max(1,int(L/6));t=math.atan2(b[1]-a[1],b[0]-a[0])
            for i in range(n): p=a+(b-a)*i/n;RP.append((*p,t))
    RP=np.array(RP);rt=cKDTree(RP[:,:2])
    out=[];cell={};ph=None
    if dc:
        S=dc['size'];n=dc['n'];cx,cz=dc['cx'],dc['cz'];k_=n/S;x,z=grid(cx,cz,S,n);ph=photo(18,x,z)/255.;lin=np.clip(s2l(ph)-np.array([.014,.026,.045]),.002,1)*np.array([1.32,1.26,1.16]);lum=lin.mean(-1)
        aux=np.asarray(Image.open(OUT_+'/terrain_aux_harb.png')).astype(np.float32);sd=bil(aux[...,0],x,z,*LV['harb'][:3])-128;fo=bil(aux[...,2],x,z,*LV['harb'][:3])
        rg=lin[...,0]/np.maximum(lin[...,1],.004);bg=lin[...,2]/np.maximum(lin[...,1],.004)
        roof=np.clip((bg-rg*.80-.0)/.35,0,1)*np.clip((lum-.012)/.02,0,1)*np.where(lin[...,1]>lin[...,2]*1.12,.3,1);roof=np.maximum(roof,np.clip((rg-1.75)/.4,0,1));roof[(sd<16)|(fo>150)]=0;roof=nd.gaussian_filter(roof,.8)
        C=[]
        for L,W in((8,7),(11,8),(14,9),(20,10)):
            for k in range(18):
                t=k*math.pi/18;m=int(L*k_)+12;yy,xx=np.mgrid[-m//2:m//2+1,-m//2:m//2+1]/k_;u=np.abs(xx*math.cos(t)+yy*math.sin(t));v=np.abs(-xx*math.sin(t)+yy*math.cos(t))
                i=(u<L/2)&(v<W/2);o=(u<L/2+2)&(v<W/2+2)&~((u<L/2+.4)&(v<W/2+.4));sc=fftconvolve(roof,(i/i.sum()-.9*o/o.sum())[::-1,::-1],mode='same')*(1+.006*L*W/10)
                mx=nd.maximum_filter(sc,7);P_=np.argwhere((sc==mx)&(sc>.13));C+=[(sc[a,b],float(x[a,b]),float(z[a,b]),t,L,W) for a,b in P_]
        C.sort(reverse=True)
        pg=Image.new('L',(n,n),0)
        if dc.get('core'): ImageDraw.Draw(pg).polygon([((u-cx+S/2)*k_,(v-cz+S/2)*k_) for u,v in dc['core']],fill=255)
        pg=np.asarray(pg);fm=nd.maximum_filter(fo,13)
        cw=dc.get('westLimit');skip=dc.get('skip',[]);xr=dc['xRange']
        for s_,X,Z,t,L,W in C:
            i,j=int((Z-cz+S/2)*k_),int((X-cx+S/2)*k_);it=pg[i,j]>0;d=rt.query((X,Z))[0]
            if s_<(.19 if it else .33) or d>(45 if it else 26) or fm[i,j]>70 or (cw and X<np.interp(Z,[c[1] for c in cw],[c[0] for c in cw])) or (not it and lin[i-4:i+5,j-4:j+5,1].mean()>lin[i-4:i+5,j-4:j+5,2].mean()*1.05): continue
            if rt.query((X,Z))[0]<4.5+W*.3 or bt.query((X,Z))[0]<W*.9 or not(xr[0]<X<xr[1]) or any(inbox(X,Z,b) for b in skip): continue
            q=(int(X//16),int(Z//16));ok=True
            for a in(-1,0,1):
                for b in(-1,0,1):
                    for e in cell.get((q[0]+a,q[1]+b),[]):
                        if math.hypot(X-e[0],Z-e[1])<(W+e[3])*.5+.6+(L-W+e[2]-e[3])*.12: ok=False
            if not ok: continue
            d,j=rt.query((X,Z));tr=RP[j,2];dd=(t-tr)/(math.pi/2)
            if d<45 and abs(dd-round(dd))*90<28: t=tr+round(dd)*math.pi/2
            h=[round(X,1),round(Z,1),round(L*r.uniform(.9,1.05),1),round(W*r.uniform(.9,1.05),1),round(-t,3),2 if r.random()<.62 else 1];out.append(h);cell.setdefault(q,[]).append(h)
    n1=len(out)
    # 中距離: 住宅地らしい画素の道路沿い
    A=s2l(np.asarray(Image.open(OUT_+'/terrain_mid.jpg'))/255.).mean(-1);sdv=np.sqrt(np.maximum(nd.gaussian_filter(A*A,5)-nd.gaussian_filter(A,5)**2,0));am=np.asarray(Image.open(OUT_+'/terrain_aux_mid.png')).astype(np.float32)
    x=RP[:,0];z=RP[:,1];dst=np.hypot(x,z);cnt=0;ce=set()
    if mc:
        m=dst<mc['maxDist']
        for b in mc.get('skip',[]): m&=~inbox(x,z,b)
        Q=RP[m];Q=Q[np.random.default_rng(8).permutation(len(Q))]
    else: Q=[]
    for X0,Z0,t in Q:
        sg=1 if r.random()<.5 else -1;of=r.uniform(9,26)*sg;X=X0-math.sin(t)*of;Z=Z0+math.cos(t)*of
        if bil(sdv,np.array([X]),np.array([Z]),*LV['mid'][:3])[0]<.075+r.random()*.05: continue
        if (bil(am[...,0],np.array([X]),np.array([Z]),*LV['mid'][:3])[0]-128)*2<45: continue
        if bt.query((X,Z))[0]<15 or rt.query((X,Z))[0]<7: continue
        q=(int(X//15),int(Z//15))
        if any((q[0]+a,q[1]+b) in ce for a,b in((0,0),(1,0),(0,1))): continue
        ce.add(q);cnt+=1;out.append([round(float(X),1),round(float(Z),1),round(r.uniform(8,14),1),round(r.uniform(6.5,9),1),round(float(-t),3),2 if r.random()<.6 else 1])
        if cnt>mc['max']: break
    print('detected',n1,'mid',cnt);json.dump(out,open(OUT_+'/terrain_houses.json','w'),separators=(',',':'))
    if ph is None: return
    im=Image.fromarray((ph*255).astype(np.uint8));d=ImageDraw.Draw(im)
    for X,Z,w,dp,r_,_ in out[:n1]:
        c,sn=math.cos(r_),math.sin(r_);d.polygon([((X+a*c+e*sn-cx+S/2)*k_,(Z-a*sn+e*c-cz+S/2)*k_) for a,e in((w/2,dp/2),(-w/2,dp/2),(-w/2,-dp/2),(w/2,-dp/2))],outline=(255,40,0),width=2)
    im.crop(dc.get('debugCrop')).save('hs.jpg')
def allb(): return json.load(open(OUT_+'/buildings.json'))+(json.load(open(OUT_+'/terrain_houses.json')) if BAKE.get('houses') else [])
def pack():
    # 全建物を色付きで1ファイルへ / テトラポッド配置
    r=np.random.default_rng(9);B=np.array(allb(),float);x,z=B[:,0],B[:,1];d=np.hypot(x,z);A_=B[:,2]*B[:,3]
    LV=levels();mx,mz,mS=LV['mid'][:3];ex=BAKE.get('pack',{}).get('exclude')
    m=((d<3500)|(A_>70))&(abs(x-mx)<mS/2-4)&(abs(z-mz)<mS/2-4)
    if ex: m&=~inbox(x,z,ex)
    B,x,z,d=B[m],x[m],z[m],d[m]
    im={k:s2l(np.asarray(Image.open(f'{OUT_}/terrain_{k}.jpg'))/255.) for k in LV};c=np.zeros((len(B),3))
    for k in [k for k in('mid','harb','near') if k in LV]:
        cx,cz,S=LV[k][:3];i=(abs(x-cx)<S/2-4)&(abs(z-cz)<S/2-4)
        for q in range(3): c[i,q]=bil(nd.gaussian_filter(im[k][...,q],1.2 if k!='mid' else .6),x[i],z[i],cx,cz,S)
    e=np.stack([x*4,z*4,B[:,2]*10,B[:,3]*10,B[:,4]*1000,B[:,5]*10,c[:,0]*2000,c[:,1]*2000,c[:,2]*2000],-1).round().astype('<i2');e.tofile(OUT_+'/terrain_bld.bin');print('bld',len(e))
    ops=BAKE.get('tetra')
    if not ops: print('tetra: 設定が無いため省略');return
    T=[];hx,hz,hS,_=hires_cfg();h=np.load('hires.npz')['sd'].astype(np.float32);sd=lambda x,z:bil(h,x,z,hx,hz,hS)
    def band(pts,w,step,off,tier,layers=1):
        pts=np.array(pts,float)
        for a,b in zip(pts[:-1],pts[1:]):
            L=np.hypot(*(b-a));t=(b-a)/L;nn=np.array([-t[1],t[0]])
            for q in np.arange(0,L,step):
                for v in np.arange(off,off+w,step*.85): p=a+t*q+nn*v+r.normal(size=2)*.45;T.append((p[0],p[1],(1-abs((v-off)/w-.35))*1.5*layers,tier))
    # 記述順に乱数を使うので、順番を変えると出力が変わる
    for o_ in ops:
        if o_['type']=='band': band(o_['pts'],o_['width'],o_['step'],o_['offset'],o_['tier'],o_.get('layers',1))
        else: # scan: 東西に走査し、各列の最初の汀線へ南北に並べる
            for x0 in np.arange(*o_['x']):
                zz=np.arange(*o_['z']);s_=sd(np.full_like(zz,x0),zz);j=np.argmax(s_<0);t_=o_['tier']
                if isinstance(t_,list): t_=t_[1] if x0<t_[0] else t_[2]
                for o in o_['rows']: T.append((x0+r.normal()*o_['jitter'],zz[j]+o+r.normal()*o_['jitter'],o_['height']*(1-abs(o+3)/6),t_))
    T=np.array(T);print('tetra',len(T),[int((T[:,3]==k).sum()) for k in(0,1,2)]);(T*np.array([10,10,100,1])).round().astype('<i2').tofile(OUT_+'/terrain_tetra.bin')
def chk():
    LV=levels()
    if 'harb' not in LV: print('chk: 設定が無いため省略');return
    cx,cz,S=LV['harb'][:3];x0,z0=cx-S/2,cz-S/2;im=Image.open(OUT_+'/terrain_harb.jpg').convert('RGB');d=ImageDraw.Draw(im)
    for b in json.load(open(OUT_+'/buildings.json')):
        X,Z,w,dp,r_=b[:5];c,sn=math.cos(r_),math.sin(r_)
        q=[(X+a*c+e*sn-x0,Z-a*sn+e*c-z0) for a,e in((w/2,dp/2),(-w/2,dp/2),(-w/2,-dp/2),(w/2,-dp/2))]
        if -100<q[0][0]<2200 and -100<q[0][1]<2200: d.polygon(q,outline=(255,0,0))
    im.crop((0,0,1900,1100)).save('bl.jpg')
for p in setup(('boats','trees','lights','houses','pack','chk')): globals()[p]()
