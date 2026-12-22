"""海面シェーダー用マップ。ocean_mid.png: R=汀線距離(128=0, 2m/段, 陸+) G=静水度  ocean_far.png: R=汀線距離(16m/段)"""
import sys,json
import numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw
D=sys.argv[1]
s=np.asarray(Image.open(D+'/sdf_mid.png')).astype(float);bw=np.asarray(Image.open(D+'/breakwater_mid.png'))>0
land=s>=128;sea=~land
# 外洋: 陸を70m膨張しても沖とつながる水域。それ以外は港内
d=nd.distance_transform_edt(sea)*6;lab,_=nd.label(d>70)
sy,sx=int((1500+1000+6144)/6),int((400+2000+6144)/6);op=lab==lab[sy,sx]
near=nd.distance_transform_edt(~op)*6<78
c0=sea&~near;c0[:,:1150]=0
c0|=land&(nd.distance_transform_edt(~c0)*6<42) # 岸壁側へ広げ、港内の縁に砕波を出さない
calm=nd.gaussian_filter(c0.astype(float),1.5)
calm[:,:1150]=0 # 西側の離岸堤背後は港ではない
Image.fromarray(np.stack([s.astype('u1'),(calm*255).astype('u1'),s.astype('u1')*0],-1)).save(D+'/ocean_mid.png')
# 遠方: x -72..+24km, z -24..+72km
n=2048;S=96000;x0,z0=-72000,-24000;im=Image.new('L',(n,n),0);dr=ImageDraw.Draw(im)
for c in json.load(open(D+'/coast.json')):
    dr.line([((c[i]-x0)/S*n,(c[i+1]-z0)/S*n) for i in range(0,len(c),2)],fill=255,width=1)
dist=nd.distance_transform_edt(np.asarray(im)==0)*S/n
f=np.fromfile(D+'/h_far.bin','<i2').reshape(256,1440)
a=(np.arange(n)+.5)/n*S;X,Z=np.meshgrid(a+x0,a+z0);R=np.hypot(X,Z);A=np.degrees(np.arctan2(X,-Z))%360
j=np.clip(np.log(np.maximum(R,3000)/3000)/np.log(230000/3000)*255,0,255).astype(int);L=f[j,(A*4).astype(int)%1440]>-10
sd=np.where(L,dist,-dist);Image.fromarray(np.clip(sd/16+128,0,255).astype('u1')).save(D+'/ocean_far.png')
