import math,sys,os,urllib.request,concurrent.futures as cf
from PIL import Image
import io
def ll2px(lat,lon,z):
    n=256*2**z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def get(url):
    try: return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read()
    except Exception: return None
def mosaic(layers,ext,z,x0,y0,x1,y1,missing=(128,0,0)):
    S=Image.new('RGB',((x1-x0+1)*256,(y1-y0+1)*256),missing)
    def job(a):
        x,y=a;ims=[]
        for l in layers:
            os.makedirs('cache',exist_ok=True);p=f'cache/{l}_{z}_{x}_{y}'
            if os.path.exists(p): b=open(p,'rb').read()
            else:
                b=get(f'https://cyberjapandata.gsi.go.jp/xyz/{l}/{z}/{x}/{y}.{ext}') or b'';open(p,'wb').write(b)
            if b: ims.append(Image.open(io.BytesIO(b)).convert('RGB'))
        return x,y,ims
    with cf.ThreadPoolExecutor(6) as ex:
        for x,y,ims in ex.map(job,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):
            if not ims: continue
            S.paste(ims[0],((x-x0)*256,(y-y0)*256))
    return S
