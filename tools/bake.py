"""国土地理院タイル(標高DEM・シームレス空中写真)とOSMから public/data を生成する。
座標: 飯岡灯台を原点、東=+X 南=+Z、正距方位図法(pyproj aeqd)。
usage: python bake.py <osm-json-dir> <out-dir> <part>   part = near | mid | far | fuji | osm"""
import sys,json,math,os
import numpy as np
from scipy import ndimage as nd
from pyproj import Proj
from tiles import *
Image.MAX_IMAGE_PIXELS=None
SRC,OUT,PART=sys.argv[1:4]
# 空中写真上で灯台基部中心を読んだ位置(z18 px)
N18=256*2**18;PX,PY=233552*256+832,103214*256+467
LON0=PX/N18*360-180;LAT0=math.degrees(math.atan(math.sinh(math.pi*(1-2*PY/N18))))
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
    free=np.asarray(im)==0;lab,_=nd.label(free)
    # 沖合(灯台の真南)のラベル=海
    sx=int((400-cx+size/2)/size*n);sz=int((1500-cz+size/2)/size*n);sea=lab==lab[sz,sx]
    return (~sea)|(np.asarray(bw)>0),np.asarray(bw)>0
def save(name,a): a.astype('<i2').tofile(f'{OUT}/{name}');print(name,a.shape,a.min(),a.max(),flush=True)
def near():
    n=512;x,z=grid(0,0,1024,n);h,w=dem('dem5a_png',15,x,z);save('h_near.bin',h*100)
    x,z=grid(0,0,1024,2048);Image.fromarray(photo(18,x,z)).save(OUT+'/a_near.jpg',quality=88)
    print('h0',h[256,256],h[240:262:4,250:262:3])
def mid():
    S=12288;n=1024;C=(-2000,-1000);x,z=grid(*C,S,n)
    h,w=dem('dem_png',14,x,z);h5,w5=dem('dem5a_png',15,x,z);h=np.where(w5>.5,h5,h)
    m,bw=landmask(*C,S,2048*1)
    sd=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))*(S/2048)
    Image.fromarray(np.clip(sd/2+128,0,255).astype(np.uint8)).save(OUT+'/sdf_mid.png')
    Image.fromarray((bw*255).astype(np.uint8)).save(OUT+'/breakwater_mid.png')
    save('h_mid.bin',h*100)
    x,z=grid(*C,S,4096);Image.fromarray(photo(16,x,z)).save(OUT+'/a_mid.jpg',quality=80)
def far():
    # 極座標 [r][az]。az は北0°時計回り、r は対数
    na,nr=1440,256;az=np.radians(np.arange(na)*360/na);r=3000*(230000/3000)**(np.arange(nr)/(nr-1))
    A,R=np.meshgrid(az,r);x,z=R*np.sin(A),-R*np.cos(A)
    sel=(A>math.radians(200))|(A<math.radians(70))
    H=np.zeros_like(x);W=np.zeros_like(x)
    for lo,hi,zm in((0,25000,12),(25000,90000,10),(90000,230001,8)):
        s=sel&(R>=lo)&(R<hi);H[s],W[s]=dem('dem_png' if zm>8 else 'demgm_png',zm,x[s],z[s])
    H[(W<.5)]=-20;save('h_far.bin',H)
    # 海岸〜関東平野の空撮(極座標テクスチャ)
    na,nr=2048,1024;az=np.radians(np.arange(na)*360/na);r=3000*(230000/3000)**(np.arange(nr)/(nr-1))
    A,R=np.meshgrid(az,r);x,z=R*np.sin(A),-R*np.cos(A);out=np.zeros((nr,na,3),np.uint8)
    sel=(A>math.radians(200))|(A<math.radians(70))
    for lo,hi,zm in((0,9000,14),(9000,30000,12),(30000,90000,10),(90000,230001,8)):
        s=sel&(R>=lo)&(R<hi);out[s]=photo(zm,x[s],z[s])
    Image.fromarray(out).save(OUT+'/a_far.jpg',quality=80)
    lon,lat=P(0,0,inverse=True)
def fuji():
    from pyproj import Geod
    a,b,d=Geod(ellps='GRS80').inv(LON0,LAT0,138.7274,35.3606);print('Fuji az',a%360,'dist',d)
    na,nr=1024,192;az=np.radians(250+np.arange(na)*17/(na-1));r=140000+np.arange(nr)*75000/(nr-1)
    A,R=np.meshgrid(az,r);x,z=R*np.sin(A),-R*np.cos(A);h,w=dem('dem_png',11,x,z);h[w<.5]=0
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
    for e in json.load(open(SRC+'/coast.json'))['elements']:
        if e.get('tags',{}).get('natural')=='coastline': c.append([round(v) for p in geom(e) for v in(p[0],-p[1])])
    json.dump(c,open(OUT+'/coast.json','w'),separators=(',',':'))
globals()[PART]()
