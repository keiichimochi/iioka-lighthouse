# terrain/bake 共通。usage: python src/terrain/bake/<script>.py <site-id> <osm-json-dir> <out-dir> [part...]
import sys,os
R=os.path.abspath(os.path.dirname(__file__)+'/../../..');sys.path.insert(0,R+'/tools')
# bake.py の関数と init() をこのモジュールへ取り込む(__name__ が __main__ でないので bake.py の本体は動かない)
_f=R+'/tools/bake.py';_me,__file__=__file__,_f
exec(compile(open(_f).read(),_f,'exec'));__file__=_me
def _usage(parts=None):
    sys.exit(f'usage: python src/terrain/bake/{os.path.basename(sys.argv[0])} <site-id> <osm-json-dir> <out-dir>'+('' if parts==() else f' <part>...'+(f'   part = {" | ".join(parts)}' if parts else '')))
# from common import * の時点で SITE/OUT などが要るので、読み込み時に初期化する
if len(sys.argv)<4: _usage(() if sys.argv[0].endswith('detail.py') else None)
init(*sys.argv[1:4]);SRC_,OUT_=SRC,OUT
def setup(parts=()):
    """part 指定を確かめる。parts が空のスクリプトは part を取らない"""
    p=sys.argv[4:]
    if (not p if parts else p) or any(q not in parts for q in p): _usage(parts)
    return p
def levels():
    """補助マップの段 {名前:(cx,cz,size,n,sdf段)}。near/mid の範囲は site.json、harb は任意"""
    c=BAKE.get('terrain',{}).get('levels',{});L={}
    for k in('near','harb','mid'):
        v=c.get(k)
        if v is None:
            if k=='harb': continue
            v=dict(near=dict(n=1024,step=.5),mid=dict(n=2048,step=2.))[k]
        g=SITE['height'][k] if k!='harb' else v
        L[k]=(g['cx'],g['cz'],g['size'],v['n'],v['step'])
    return L
def hires_cfg():
    h=BAKE.get('terrain',{}).get('hires')
    if not h: g=SITE['height']['near'];return g['cx'],g['cz'],4096,8192  # 省略時: near 中心の 4km 四方・0.5m
    return h['cx'],h['cz'],h['size'],h['n']
def inbox(x,z,b):
    """b=[x0,x1,z0,z1] の内側(境界は含まない)。null の辺は無制限"""
    x0,x1,z0,z1=[(-np.inf,np.inf)[i%2] if v is None else v for i,v in enumerate(b)]
    return (x>x0)&(x<x1)&(z>z0)&(z<z1)
s2l=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
l2s=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
def bil(a,x,z,cx,cz,size,order=1):
    n=a.shape[0];u=(x-cx+size/2)/size*n-.5;v=(z-cz+size/2)/size*n-.5
    return nd.map_coordinates(a.astype(np.float32),[v,u],order=order,mode='nearest')
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
