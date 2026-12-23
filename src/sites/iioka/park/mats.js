// 公園の材質一式。汎用品は kit/mats.js、ここは石像だけ。作る順番(=描画順)を変えないこと
import { proc } from '../../../kit/util.js';
import * as K from '../../../kit/mats.js';
import { ROAD_Y } from './layout.js';
export function makeMats(sign) {
  const m = {};
  m.log = K.log(); m.granite = K.granite(); m.black = K.black();
  // 石像: vColor=(AO, 叩き仕上げ率)
  m.statue = proc('statue', { roughness: .3 }, `vec3 Q=vPl; float ao=vColor.r,ro=vColor.g; float s1=gn3(Q*300.),s2=gn3(Q*380.+9.),s3=gn3(Q*170.+4.),big=fbm3(Q*5.); float a2=aa(.009);
    float hr=vPu.y*aa(.016),st=abs(sin(vPu.x*9.42+.8*fbm3(Q*6.)));
    vec3 pol=vec3(.07,.074,.077)*(.7+.6*big)+vec3(.075,.078,.08)*smoothstep(.56,.74,s2)*a2+.012*(1.-a2); pol*=mix(1.,.55+.9*s3,a2);
    vec3 tat=vec3(.5,.5,.48)*(.75+.5*big); tat*=mix(.85,mix(1.14,.42,smoothstep(.5,.68,s1)),a2); tat+=.12*smoothstep(.66,.8,s2)*a2;
    ro=clamp(ro+(fbm3(Q*40.)-.5)*.25*step(.01,ro),0.,1.); col=mix(pol,tat,ro); float dust=smoothstep(.5,.8,fbm3(Q*7.+2.))*smoothstep(.1,.9,vWn.y); col=mix(col,vec3(.17,.165,.15),dust*.22);
    float drip=smoothstep(.55,.75,vn(vec2((Q.x+Q.z)*38.,Q.y*1.6)))*(1.-abs(vWn.y)); col=mix(col,col*.6,drip*.5*ro); col=mix(col,vec3(.2),drip*.07*(1.-ro));
    col*=mix(.82,1.,ao)*(1.-.45*hr*(1.-smoothstep(0.,.3,st))); pAO=ao; pR=mix(.24+.14*smoothstep(.4,.7,fbm3(Q*3.))+dust*.3+.1*hr,.78,ro); pH=(s3*.0011+fbm3(Q*95.)*.0016)*ro*aa(.004)+hr*.0006*sqrt(st);`, { grime: 0, wet: .8 }, { raw: 1, pars: K.GN });
  m.concrete = K.concrete(); m.clad = K.clad(); m.paint = K.paint(); m.steel = K.steel(); m.bronze = K.bronze(); m.wood = K.wood(); m.tile = K.tile(); m.roof = K.roof(); m.sign = K.sign(sign); m.signStone = K.signStone(sign); m.white = K.white(); m.dark = K.dark(); m.rope = K.rope(); m.lens = K.lens(); m.car = K.car(ROAD_Y); m.glass = K.glass(); m.chrome = K.chrome(); m.lamp = K.lamp();
  return m;
}
