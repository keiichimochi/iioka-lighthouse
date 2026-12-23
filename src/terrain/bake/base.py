# 地形の補助マップ: sdf/岸壁/樹林 (terrain_aux_*.png), 補正アルベド(terrain_*.jpg), 港湾高さ, 東方パッチ
from common import *
from PIL import ImageDraw
def hires():
    # 0.5m/px 前後の陸海マスク(範囲は bake.json の terrain.hires)
    cx,cz,S,n=hires_cfg();px=S/n
    if not SITE.get('sea'):
        np.savez_compressed('hires.npz',sd=np.full((n,n),127,np.float16),q=np.zeros((n,n),bool));return
    f=lambda g:[((x-cx+S/2)/S*n,(-y-cz+S/2)/S*n) for x,y in g]
    im=Image.new('L',(n,n),0);d=ImageDraw.Draw(im);bw=Image.new('L',(n,n),0);db=ImageDraw.Draw(bw)
    for e in json.load(open(SRC+'/coast.json'))['elements']:
        t=e.get('tags',{});g=f(geom(e))
        if t.get('natural')=='coastline': d.line(g,fill=255,width=2)
        if 'man_made' in t:
            if e['geometry'][0]==e['geometry'][-1] and len(g)>3: db.polygon(g,fill=255)
            else: db.line(g,fill=255,width=int(9/S*n))
    B=np.asarray(bw)>0;sea=sea_region(np.asarray(im)==0,B,cx,cz,S,n);land=(~sea)|B
    quay=nd.distance_transform_edt(~B)*px<7 if B.any() else np.zeros((n,n),bool)
    # 港内水域(手描き多角形内の水面)
    poly=BAKE.get('terrain',{}).get('basin')
    if poly:
        pg=Image.new('L',(n,n),0)
        ImageDraw.Draw(pg).polygon([((x-cx+S/2)/S*n,(z-cz+S/2)/S*n) for x,z in poly],fill=255)
        basin=(np.asarray(pg)>0)&~land
        if basin.any(): quay=((nd.distance_transform_edt(~basin)*px<9)&(land|basin))|quay
    sd=((nd.distance_transform_edt(land)-nd.distance_transform_edt(~land))*px).astype(np.float32)
    np.savez_compressed('hires.npz',sd=np.clip(sd,-127,127).astype(np.float16),q=quay)
def aux():
    d=np.load('hires.npz');sd=d['sd'].astype(np.float32);q=d['q'].astype(np.float32)
    sdM=(np.asarray(Image.open(OUT+'/sdf_mid.png')).astype(np.float32)-128)*2
    hx,hz,hS,_=hires_cfg();M=SITE['height']['mid'];W=BAKE.get('terrain',{}).get('slopeForest')
    for L,(cx,cz,S,n,st) in levels().items():
        x,z=grid(cx,cz,S,n)
        if L=='mid': s=bil(sdM,x,z,M['cx'],M['cz'],M['size']);k=bil(q,x,z,hx,hz,hS)*((abs(x-hx)<hS/2-8)&(abs(z-hz)<hS/2-8))
        else: s=bil(sd,x,z,hx,hz,hS);k=bil(q,x,z,hx,hz,hS)
        m=4096 if L=='mid' else 2048
        P0=(OUT+'/a_near.jpg') if L=='near' else (OUT+'/a_mid.jpg')
        if L=='harb':
            X,Z=grid(cx,cz,S,m);ph=photo(17,X,Z)
        else: ph=np.asarray(Image.open(P0))
        lin=s2l(ph/255.).astype(np.float32)
        lin=np.clip(lin-np.array([.014,.026,.045]),.002,1)*np.array([1.32,1.26,1.16])
        # 樹林: 暗く、赤が弱い
        lum=lin@np.array([.3,.6,.1]);f=1 if L=='near' else (2 if L=='harb' else 6)
        sig={'near':7,'harb':4,'mid':1.6}[L]
        lb=nd.gaussian_filter(lum,sig);rb=nd.gaussian_filter(lin[...,0],sig);gb=nd.gaussian_filter(lin[...,1],sig)
        fo=(1-sm(.05,.085,lb))*(1-sm(1.0,1.35,rb/np.maximum(gb,.003)))
        if L=='near':
            hN=SITE['height']['near']['n'];hn=np.fromfile(OUT+'/h_near.bin','<i2').reshape(hN,hN)/100.;gz,gx=np.gradient(nd.gaussian_filter(hn,2),S/hN);sl=nd.zoom(np.hypot(gx,gz),m//hN,order=1)
            X,Z=grid(cx,cz,S,m);we=np.maximum(sm(*W['westX'],X),sm(*W['northZ'],Z)) if W else 0
            fo=np.maximum(fo,(1-sm(.105,.15,lb))*sm(.12,.3,sl)*(.35+.65*we)*(1-sm(1.25,1.6,rb/np.maximum(gb,.003))))
        r=m//n;fo=fo.reshape(n,r,n,r).mean((1,3));fo=fo*sm(4,18,s)
        if L!='mid': fo=fo*(1-np.clip(k,0,1))
        # 海面・砕波の色を砂へ
        X,Z=grid(cx,cz,S,m);sX=nd.zoom(s,r,order=1);kX=nd.zoom(k,r,order=1)
        rng=np.random.default_rng(1);ns=nd.zoom(nd.gaussian_filter(rng.standard_normal((m//8,m//8)),2),8,order=1);ns/=ns.std()
        kw=nd.zoom(np.clip(nd.gaussian_filter(k,(30 if L!='mid' else 5)*1.)*6,0,1),r,order=1);sand=np.array([.15,.128,.10])*(1+.12*ns[...,None])*(.55+.45*sm(-2,22,sX))[...,None]
        bright=sm(.16,.3,lum)
        w=np.maximum(1-sm(0,9,sX+ns*2),(1-sm(20,60,sX))*bright)*np.where(sX>0,1-kw,1)
        w=np.where(kX>.5,1-sm(-.5,.5,sX),w)
        conc=np.array([.25,.24,.215])*(1+.1*ns[...,None]);tgt=np.where(kX[...,None]>.5,conc,sand)
        lin=lin*(1-w[...,None])+tgt*w[...,None]
        Image.fromarray((l2s(lin)*255+.5).clip(0,255).astype(np.uint8)).save(f'{OUT}/terrain_{L}.jpg',quality=86 if L!='mid' else 80)
        a=np.stack([np.clip(s/st+128,0,255),np.clip(k,0,1)*255,fo*255],-1).astype(np.uint8)
        Image.fromarray(a).save(f'{OUT}/terrain_aux_{L}.png');print(L,'forest',fo.mean(),flush=True)
def harb():
    if 'harb' not in levels(): print('harb: 設定が無いため省略');return
    cx,cz,S=levels()['harb'][:3];x,z=grid(cx,cz,S,512);h,w=dem('dem_png',14,x,z);h5,w5=dem('dem5a_png',15,x,z);save('terrain_h_harb.bin',np.where(w5>.5,h5,h)*100)
def east():
    c=BAKE.get('terrain',{}).get('east')
    if not c: print('east: 設定が無いため省略');return
    S=c['size'];cx,cz=c['cx'],c['cz'];x,z=grid(cx,cz,S,512);h,w=dem('dem_png',14,x,z);h[w<.5]=-20;save('terrain_h_east.bin',h)
    x,z=grid(cx,cz,S,1024);p=s2l(photo(14,x,z)/255.);p=np.clip(p-np.array([.014,.026,.045]),.002,1)*np.array([1.32,1.26,1.16])
    Image.fromarray((l2s(p)*255).astype(np.uint8)).save(OUT+'/terrain_east.jpg',quality=82)
def far():
    g=height('far')
    if not g: print('far: site.json の height.far が無いため省略');return
    a=s2l(np.asarray(Image.open(OUT+'/a_far.jpg')).astype(np.float32)/255);nr,na=a.shape[:2]
    r0,r1,hn,ha=g['r0'],g['r1'],g['nr'],g['na'];a0,a1=BAKE.get('far',{}).get('az',[0,360])
    H=np.fromfile(OUT+'/h_far.bin','<i2').reshape(hn,ha).astype(np.float32)
    az=np.linspace(a0,a1 if a1>a0 else a1+360,2048);j=np.arange(nr);A,J=np.meshgrid(az,j)
    u=(A%360)/360*na;b=np.stack([nd.map_coordinates(a[...,c],[J,u],order=1,mode='grid-wrap') for c in range(3)],-1)
    h=nd.map_coordinates(H,[J/(nr-1)*(hn-1),(A%360)*(ha/360)],order=1,mode='grid-wrap');land=h>0
    r=r0*(r1/r0)**(j/(nr-1));e=[0]+[int(np.searchsorted(r,v[0])) for v in far_bands('photoBands',FAR_PHOTO)[1:]]+[nr]
    b[:e[1]]=np.clip(b[:e[1]]-np.array([.014,.026,.045]),.002,1)*np.array([1.32,1.26,1.16])
    R=(b[max(e[1]-120,0):e[1]][land[max(e[1]-120,0):e[1]]]);m0,s0=R.mean(0),R.std(0);print(m0,s0)
    for k in range(1,len(e)-1):
        s=slice(e[k],e[k+1]);q=b[s][land[s]];lm=np.log(np.maximum(q,.002));t=np.log(np.maximum(b[s],.002))
        g=np.exp((t-lm.mean(0))/lm.std(0)*.55);g/=g[land[s]].mean(0);b[s]=g*m0*np.array([1,1.02,.95])*[0,.95,.85,.7][k]
    b=np.clip(b,.004,.6);Image.fromarray((l2s(b)*255).clip(0,255).astype(np.uint8)).save(OUT+'/terrain_far.jpg',quality=84)
def fujin():
    # 富士・丹沢の法線/高さマップ
    g=height('fuji');c=BAKE.get('fuji',{}).get('detail')
    if not g or not c: print('fujin: 設定が無いため省略');return
    na,nr=c['na'],c['nr'];az=np.radians(g['az0']+np.arange(na)*(g['az1']-g['az0'])/(na-1));r=g['r0']+np.arange(nr)*(g['r1']-g['r0'])/(nr-1)
    A,R=np.meshgrid(az,r);x,z=R*np.sin(A),-R*np.cos(A);e=35
    f=lambda dx,dz:dem('dem_png',c['demZoom'],x+dx,z+dz)
    h,w=f(0,0);h[w<.5]=0;hx=(f(e,0)[0]-f(-e,0)[0])/(2*e);hz=(f(0,e)[0]-f(0,-e)[0])/(2*e)
    c=lambda v:np.clip(v/1.6*.5+.5,0,1)*255
    Image.fromarray(np.stack([c(hx),np.clip(h/3800,0,1)*255,c(hz)],-1).astype(np.uint8)).save(OUT+'/terrain_fuji.jpg',quality=93,subsampling=0)
    print('fuji max',h.max())
    save('terrain_h_fuji.bin',np.maximum(h[::2,::2],0))
for p in setup(('hires','aux','harb','east','far','fujin')): globals()[p]()
