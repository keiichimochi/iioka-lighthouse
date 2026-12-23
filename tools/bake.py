"""国土地理院タイル(標高DEM・シームレス空中写真)とOSMから public/data を生成する。
座標: 飯岡灯台を原点、東=+X 南=+Z、正距方位図法(pyproj aeqd)。
場所ごとの値は src/sites/<site-id>/site.json と bake.json から読む(手順は docs/BAKING.md)。
usage: python tools/bake.py <site-id> <osm-json-dir> <out-dir> <part>   part = near | mid | far | fuji | osm"""
import sys,json,math,os
import numpy as np
from scipy import ndimage as nd
from pyproj import Proj
from tiles import *
Image.MAX_IMAGE_PIXELS=None
ROOT=os.path.abspath(os.path.dirname(__file__)+'/..')
PARTS=('near','mid','far','fuji','osm')
FAR_DEM=[[0,25000,12],[25000,90000,10],[90000,None,8]]
FAR_PHOTO=[[0,9000,14],[9000,30000,12],[30000,90000,10],[90000,None,8]]
def load_site(sid):
    d=f'{ROOT}/src/sites/{sid}'
    if not os.path.isfile(d+'/site.json'): sys.exit(f'エラー: {d}/site.json がありません')
    site=json.load(open(d+'/site.json'))
    return site,(json.load(open(d+'/bake.json')) if os.path.isfile(d+'/bake.json') else {})
def init(sid,src,out):
    global SITE,BAKE,SRC,OUT,LON0,LAT0,P
    SITE,BAKE=load_site(sid);SRC,OUT=src,out;os.makedirs(OUT,exist_ok=True)
    o=BAKE.get('originTile')
    if o:
        # 原点の正はタイル画素(site.json の緯度経度は丸め値)
        N=256*2**o['z'];LON0=o['x']/N*360-180;LAT0=math.degrees(math.atan(math.sinh(math.pi*(1-2*o['y']/N))))
    else: LON0,LAT0=SITE['origin']['lon'],SITE['origin']['lat']
    P=Proj(proj='aeqd',lat_0=LAT0,lon_0=LON0,ellps='GRS80')
def xz2px(x,z,zm):
    lon,lat=P(np.asarray(x,float),-np.asarray(z,float),inverse=True)
    n=256*2**zm;return (lon+180)/360*n,(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n
def sampler(layers,ext,zm,x,z,missing=(128,0,0)):
    u,v=xz2px(x,z,zm);x0,y0,x1,y1=int(u.min()//256),int(v.min()//256),int(u.max()//256),int(v.max()//256)
    print(layers,zm,'tiles',(x1-x0+1)*(y1-y0+1),flush=True)
    a=np.asarray(mosaic(layers,ext,zm,x0,y0,x1,y1,missing));return a,u-x0*256-.5,v-y0*256-.5
def dem(layer,zm,x,z):
    a,u,v=sampler([layer],'png',zm,x,z);b=a.astype(np.int64);h=b[...,0]*65536+b[...,1]*256+b[...,2]
    na=h==2**23;h=np.where(h>2**23,h-2**24,h)*.01;h[na]=0
    w=nd.map_coordinates((~na).astype(np.float32),[v,u],order=1,mode='nearest')
    H=nd.map_coordinates(h.astype(np.float32),[v,u],order=1,mode='nearest')
    return np.where(w>.05,H/np.maximum(w,.05),0),w
def photo(zm,x,z):
    a,u,v=sampler(['seamlessphoto'],'jpg',zm,x,z)
    return np.stack([nd.map_coordinates(a[...,c],[v,u],order=1,mode='nearest') for c in range(3)],-1)
def grid(cx,cz,size,n):
    a=(np.arange(n)+.5)/n*size-size/2;return np.meshgrid(a+cx,a+cz)
def geom(e): return [P(p['lon'],p['lat']) for p in e['geometry']]
def sea_region(free,solid,cx,cz,size,n):
    """海判定点とつながる水域。判定点が陸・線上・範囲外なら止める(海陸の逆転を防ぐ)"""
    if 'seaPoint' not in BAKE: sys.exit('エラー: 海がある場所は bake.json の seaPoint [x,z] が必要です')
    px,pz=BAKE['seaPoint'];sx=int((px-cx+size/2)/size*n);sz=int((pz-cz+size/2)/size*n)
    def fail(why): sys.exit(f'エラー: seaPoint ({px},{pz}) {why}。bake.json の seaPoint を沖の水面にしてください')
    if not(0<=sx<n and 0<=sz<n): fail('が地図の範囲外です')
    lab,_=nd.label(free)
    if lab[sz,sx]==0: fail('が海岸線の線上です')
    if solid[sz,sx]: fail('が防波堤などの構造物の上です')
    # OSM の海岸線は進行方向の右側が海
    q=np.array([px,-pz],float);best=None
    for e in json.load(open(SRC+'/coast.json'))['elements']:
        if e.get('tags',{}).get('natural')!='coastline': continue
        g=np.array(geom(e),float);a,d=g[:-1],np.diff(g,axis=0);L=np.hypot(*d.T);k=L>0;a,d,L=a[k],d[k],L[k]
        if not len(L): continue
        r=q-a;t=np.clip((r*d).sum(1)/L**2,0,1);dist=np.hypot(*(r-d*t[:,None]).T);side=(d[:,0]*r[:,1]-d[:,1]*r[:,0])/L
        i=np.lexsort((-np.abs(side),np.round(dist,3)))[0];key=(round(float(dist[i]),3),-abs(float(side[i])))
        if best is None or key<best[0]: best=(key,side[i])
    if best is None: fail('の判定ができません(coast.json に海岸線がありません)')
    if best[1]>0: fail('が海岸線の陸側にあります')
    return lab==lab[sz,sx]
def landmask(cx,cz,size,n):
    from PIL import ImageDraw
    im=Image.new('L',(n,n),0);d=ImageDraw.Draw(im);bw=Image.new('L',(n,n),0);db=ImageDraw.Draw(bw)
    f=lambda g:[((x-cx+size/2)/size*n,(-y-cz+size/2)/size*n) for x,y in g]
    for e in json.load(open(SRC+'/coast.json'))['elements']:
        t=e.get('tags',{});g=f(geom(e))
        if t.get('natural')=='coastline': d.line(g,fill=255,width=2)
        if 'man_made' in t:
            if e['geometry'][0]==e['geometry'][-1] and len(g)>3: db.polygon(g,fill=255)
            else: db.line(g,fill=255,width=max(2,int(9/size*n)))
    B=np.asarray(bw)>0;sea=sea_region(np.asarray(im)==0,B,cx,cz,size,n)
    return (~sea)|B,B
def save(name,a): a.astype('<i2').tofile(f'{OUT}/{name}');print(name,a.shape,a.min(),a.max(),flush=True)
def height(k): return SITE['height'].get(k)
def near():
    g=height('near');cx,cz,S,n=g['cx'],g['cz'],g['size'],g['n'];x,z=grid(cx,cz,S,n);h,w=dem('dem5a_png',15,x,z);save('h_near.bin',h*100)
    x,z=grid(cx,cz,S,2048);Image.fromarray(photo(18,x,z)).save(OUT+'/a_near.jpg',quality=88)
    print('h0',h[n//2,n//2])
def mid():
    g=height('mid');S,n=g['size'],g['n'];C=(g['cx'],g['cz']);x,z=grid(*C,S,n);sea=SITE.get('sea')
    if sea:
        m_=sea['mid']
        if (m_['x0'],m_['z0'],m_['size'])!=(C[0]-S/2,C[1]-S/2,S): sys.exit('エラー: site.json の sea.mid と height.mid の範囲が一致しません')
    h,w=dem('dem_png',14,x,z);h5,w5=dem('dem5a_png',15,x,z);h=np.where(w5>.5,h5,h)
    if sea:
        m,bw=landmask(*C,S,2048*1)
        sd=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))*(S/2048)
        sdf=np.clip(sd/2+128,0,255).astype(np.uint8)
    else: sdf=np.full((2048,2048),255,np.uint8);bw=np.zeros((2048,2048),bool)
    Image.fromarray(sdf).save(OUT+'/sdf_mid.png')
    Image.fromarray((bw*255).astype(np.uint8)).save(OUT+'/breakwater_mid.png')
    save('h_mid.bin',h*100)
    x,z=grid(*C,S,4096);Image.fromarray(photo(16,x,z)).save(OUT+'/a_mid.jpg',quality=80)
def far_sel(A):
    a0,a1=BAKE.get('far',{}).get('az',[0,360])
    if (a0,a1)==(0,360): return np.ones(A.shape,bool)
    lo,hi=A>math.radians(a0),A<math.radians(a1)
    return lo|hi if a0>a1 else lo&hi
def far_bands(key,default):
    return [(lo,height('far')['r1']+1 if hi is None else hi,zm) for lo,hi,zm in BAKE.get('far',{}).get(key,default)]
def far():
    # 極座標 [r][az]。az は北0°時計回り、r は対数
    g=height('far')
    if not g: print('far: site.json の height.far が無いため省略');return
    r0,r1=g['r0'],g['r1']
    def polar(na,nr):
        az=np.radians(np.arange(na)*360/na);r=r0*(r1/r0)**(np.arange(nr)/(nr-1))
        A,R=np.meshgrid(az,r);return A,R,R*np.sin(A),-R*np.cos(A)
    A,R,x,z=polar(g['na'],g['nr']);sel=far_sel(A)
    H=np.zeros_like(x);W=np.zeros_like(x)
    for lo,hi,zm in far_bands('demBands',FAR_DEM):
        s=sel&(R>=lo)&(R<hi)
        if s.any(): H[s],W[s]=dem('dem_png' if zm>8 else 'demgm_png',zm,x[s],z[s])
    H[(W<.5)]=-20;save('h_far.bin',H)
    # 海岸〜関東平野の空撮(極座標テクスチャ)
    na,nr=2048,1024;A,R,x,z=polar(na,nr);out=np.zeros((nr,na,3),np.uint8);sel=far_sel(A)
    for lo,hi,zm in far_bands('photoBands',FAR_PHOTO):
        s=sel&(R>=lo)&(R<hi)
        if s.any(): out[s]=photo(zm,x[s],z[s])
    Image.fromarray(out).save(OUT+'/a_far.jpg',quality=80)
def fuji():
    from pyproj import Geod
    g=height('fuji');c=BAKE.get('fuji')
    if not g or not c: print('fuji: site.json の height.fuji か bake.json の fuji が無いため省略');return
    a,b,d=Geod(ellps='GRS80').inv(LON0,LAT0,c['peak']['lon'],c['peak']['lat']);print('Fuji az',a%360,'dist',d)
    na,nr=g['na'],g['nr'];az=np.radians(g['az0']+np.arange(na)*(g['az1']-g['az0'])/(na-1));r=g['r0']+np.arange(nr)*(g['r1']-g['r0'])/(nr-1)
    A,R=np.meshgrid(az,r);x,z=R*np.sin(A),-R*np.cos(A);h,w=dem('dem_png',c.get('demZoom',11),x,z);h[w<.5]=0
    print('peak idx',np.unravel_index(h.argmax(),h.shape));save('h_fuji.bin',h)
def osm():
    B=[]
    for e in json.load(open(SRC+'/bldg.json'))['elements']:
        g=np.array(geom(e)[:-1]);g[:,1]*=-1
        if len(g)<3: continue
        ed=np.roll(g,-1,0)-g;L=np.hypot(*ed.T);k=L.argmax();t=math.atan2(ed[k,1],ed[k,0]);c,s=math.cos(t),math.sin(t)
        q=g@np.array([[c,-s],[s,c]]);lo,hi=q.min(0),q.max(0);m=(lo+hi)/2;C=np.array([[c,-s],[s,c]])@m;w,dp=hi-lo
        T=e.get('tags',{});lv=float(T.get('building:levels','0').split(';')[0] or 0)
        if w*dp<12: continue
        B.append([round(C[0],1),round(C[1],1),round(w,1),round(dp,1),round(-t,3),lv or (2 if w*dp<350 else 1.6)])
    json.dump(B,open(OUT+'/buildings.json','w'),separators=(',',':'));print('buildings',len(B))
    R=[]
    for e in json.load(open(SRC+'/road.json'))['elements']:
        k={'trunk':3,'primary':3,'secondary':2,'tertiary':2}.get(e['tags']['highway'],1)
        R.append([k]+[round(v,1) for p in geom(e) for v in(p[0],-p[1])])
    json.dump(R,open(OUT+'/roads.json','w'),separators=(',',':'));print('roads',len(R))
    c=[]
    for e in (json.load(open(SRC+'/coast.json'))['elements'] if SITE.get('sea') else []):
        if e.get('tags',{}).get('natural')=='coastline': c.append([round(v) for p in geom(e) for v in(p[0],-p[1])])
    json.dump(c,open(OUT+'/coast.json','w'),separators=(',',':'))
if __name__=='__main__':
    a=sys.argv[1:]
    if len(a)!=4 or a[3] not in PARTS: sys.exit(__doc__)
    init(*a[:3]);globals()[a[3]]()
