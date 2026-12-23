"""海面シェーダー用マップ。ocean_mid.png: R=汀線距離(128=0, 2m/段, 陸+) G=静水度  ocean_far.png: R=汀線距離(16m/段)
usage: python tools/bake_ocean.py <site-id> <data-dir>"""
import sys,json
import numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw
sys.dont_write_bytecode=True
from bake import load_site
if len(sys.argv)!=3: sys.exit(__doc__)
SITE,BAKE=load_site(sys.argv[1]);D=sys.argv[2];SEA=SITE.get('sea')
if not SEA: print('海なしのため不要');sys.exit(0)
if 'seaPoint' not in BAKE: sys.exit('エラー: 海がある場所は bake.json の seaPoint [x,z] が必要です')
mx0,mz0,CELL=SEA['mid']['x0'],SEA['mid']['z0'],SEA['mid']['size']/2048
s=np.asarray(Image.open(D+'/sdf_mid.png')).astype(float);bw=np.asarray(Image.open(D+'/breakwater_mid.png'))>0
land=s>=128;sea=~land
# 外洋: 陸を70m膨張しても沖とつながる水域。それ以外は港内
d=nd.distance_transform_edt(sea)*CELL;lab,_=nd.label(d>70)
px,pz=BAKE['seaPoint'];sy,sx=int((pz-mz0)/CELL),int((px-mx0)/CELL)
if not(0<=sx<2048 and 0<=sy<2048) or lab[sy,sx]==0: sys.exit(f'エラー: seaPoint ({px},{pz}) が沖の水面ではありません(陸・海岸線・岸から70m以内・範囲外)')
op=lab==lab[sy,sx]
near=nd.distance_transform_edt(~op)*CELL<78
# harborMinX より西は港内扱いしない
hx=BAKE.get('ocean',{}).get('harborMinX');west=0 if hx is None else max(int((hx-mx0)/CELL),0)
c0=sea&~near;c0[:,:west]=0
c0|=land&(nd.distance_transform_edt(~c0)*CELL<42) # 岸壁側へ広げ、港内の縁に砕波を出さない
calm=nd.gaussian_filter(c0.astype(float),1.5)
calm[:,:west]=0 # 西側の離岸堤背後は港ではない
Image.fromarray(np.stack([s.astype('u1'),(calm*255).astype('u1'),s.astype('u1')*0],-1)).save(D+'/ocean_mid.png')
# 遠方
n=2048;S=SEA['far']['size'];x0,z0=SEA['far']['x0'],SEA['far']['z0'];im=Image.new('L',(n,n),0);dr=ImageDraw.Draw(im)
for c in json.load(open(D+'/coast.json')):
    dr.line([((c[i]-x0)/S*n,(c[i+1]-z0)/S*n) for i in range(0,len(c),2)],fill=255,width=1)
dist=nd.distance_transform_edt(np.asarray(im)==0)*S/n
g=SITE['height']['far'];na,nr,r0,r1=g['na'],g['nr'],g['r0'],g['r1']
f=np.fromfile(D+'/h_far.bin','<i2').reshape(nr,na)
a=(np.arange(n)+.5)/n*S;X,Z=np.meshgrid(a+x0,a+z0);R=np.hypot(X,Z);A=np.degrees(np.arctan2(X,-Z))%360
j=np.clip(np.log(np.maximum(R,r0)/r0)/np.log(r1/r0)*(nr-1),0,nr-1).astype(int);L=f[j,(A*(na/360)).astype(int)%na]>-10
sd=np.where(L,dist,-dist);Image.fromarray(np.clip(sd/16+128,0,255).astype('u1')).save(D+'/ocean_far.png')
