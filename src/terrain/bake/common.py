import sys,os
_a=sys.argv
R=os.path.abspath(os.path.dirname(__file__)+'/../../..');sys.path.insert(0,R+'/tools')
SRC_=_a[1];OUT_=R+'/public/data'
sys.argv=['bake',SRC_,OUT_,'none']
exec(open(R+'/tools/bake.py').read().replace('globals()[PART]()',''))
sys.argv=_a
s2l=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
l2s=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
def bil(a,x,z,cx,cz,size,order=1):
    n=a.shape[0];u=(x-cx+size/2)/size*n-.5;v=(z-cz+size/2)/size*n-.5
    return nd.map_coordinates(a.astype(np.float32),[v,u],order=order,mode='nearest')
LV=dict(near=(0,0,1024,1024,.5),harb=(-768,128,2048,1024,.5),mid=(-2000,-1000,12288,2048,2.))
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
