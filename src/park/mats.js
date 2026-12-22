import * as THREE from 'three';
import { proc } from './util.js';
import { U } from '../core/shared.js';
const GN = 'float gn3(vec3 p){return .5*vn3(p)+.5*vn3(mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p*1.37+3.7);}';
export function makeMats(sign) {
  const m = {};
  // 擬木(コンクリ製の丸太風): 樹皮の縦溝・節・塩の白化・足元の苔
  m.log = proc('log', { roughness: .82, specularIntensity: .45 }, `
    vec2 q=vPu; float w=fbm(q*vec2(9.,2.2)+P.xz*.7); float g=fbm(vec2(q.x*95.+w*7.,q.y*5.+w*2.)); float f=vn(vec2(q.x*240.+w*9.,q.y*14.));
    float ring=smoothstep(.62,.8,fbm(q*vec2(26.,7.)+floor(P.x)*3.));
    col*=mix(.55,1.5,g)*mix(1.,.8+.4*f,aa(.005)); col*=1.-.45*ring;
    float up=smoothstep(.2,.95,vWn.y); float salt=smoothstep(.5,.75,fbm3(P*vec3(2.1,3.,2.1))+.12*up+.05*g); col=mix(col,vec3(.17,.15,.125),salt*(.08+.4*up)*(.5+.9*g));
    float chip=smoothstep(.755,.77,fbm3(P*9.+3.)); col=mix(col,vec3(.3,.28,.25),chip*.75);
    float moss=smoothstep(.5,.72,fbm3(P*5.+20.))*smoothstep(.55,-.2,vPu.y+(1.-abs(vWn.y))*.0); col=mix(col,vec3(.05,.065,.022),.5*moss*smoothstep(-.1,.6,vWn.y+.4));
    pR=.86-.2*g+.08*salt; pH=(g*.0055-.004*ring+f*.0008)*aa(.02)-chip*.002;`, { grime: .25, wet: .5 }, { physical: 1 });
  // 花崗岩(白御影・小叩き)
  const GRAN = `float s1=gn3(P*230.),s2=gn3(P*340.+9.),s3=gn3(P*130.+4.),big=fbm3(P*6.); float a2=aa(.009);
    float dk=smoothstep(.53,.68,s1)*.8+smoothstep(.58,.7,s3)*.6; float wt=smoothstep(.52,.7,s2);`;
  m.granite = proc('granite', { roughness: .8 }, GRAN + `col*=.8+.4*big; col*=mix(1.,mix(1.,.38,min(dk,1.)),a2)*mix(.8,1.,a2); col=mix(col,col*1.5+.05,wt*.6*a2); pR=mix(.86,.6,wt*a2);
    float rgh=fbm3(P*34.); pH=(rgh*.007+s3*.0012*a2)*aa(.01)*step(.5,1.-vWn.y*vWn.y);`, { streak: .75, grime: .45, wet: .5, moss: .25 }, { pars: GN });
  // 黒御影 本磨き
  m.black = proc('black', { roughness: .16, metalness: 0 }, GRAN + `col*=.75+.5*big; col+=vec3(.05,.052,.055)*wt*a2*vColor.r; pR=.13+.12*smoothstep(.4,.7,fbm3(P*2.3))+.25*smoothstep(.55,.8,fbm3(P*vec3(9.,2.,9.)))*.5; pH=.00012*fbm3(P*22.);`, { streak: .35, grime: .15, wet: 1 }, { pars: GN });
  // 石像: vColor=(AO, 叩き仕上げ率)
  m.statue = proc('statue', { roughness: .3 }, `vec3 Q=vPl; float ao=vColor.r,ro=vColor.g; float s1=gn3(Q*300.),s2=gn3(Q*380.+9.),s3=gn3(Q*170.+4.),big=fbm3(Q*5.); float a2=aa(.009);
    float hr=vPu.y*aa(.016),st=abs(sin(vPu.x*9.42+.8*fbm3(Q*6.)));
    vec3 pol=vec3(.07,.074,.077)*(.7+.6*big)+vec3(.075,.078,.08)*smoothstep(.56,.74,s2)*a2+.012*(1.-a2); pol*=mix(1.,.55+.9*s3,a2);
    vec3 tat=vec3(.5,.5,.48)*(.75+.5*big); tat*=mix(.85,mix(1.14,.42,smoothstep(.5,.68,s1)),a2); tat+=.12*smoothstep(.66,.8,s2)*a2;
    ro=clamp(ro+(fbm3(Q*40.)-.5)*.25*step(.01,ro),0.,1.); col=mix(pol,tat,ro); float dust=smoothstep(.5,.8,fbm3(Q*7.+2.))*smoothstep(.1,.9,vWn.y); col=mix(col,vec3(.17,.165,.15),dust*.22);
    float drip=smoothstep(.55,.75,vn(vec2((Q.x+Q.z)*38.,Q.y*1.6)))*(1.-abs(vWn.y)); col=mix(col,col*.6,drip*.5*ro); col=mix(col,vec3(.2),drip*.07*(1.-ro));
    col*=mix(.82,1.,ao)*(1.-.45*hr*(1.-smoothstep(0.,.3,st))); pAO=ao; pR=mix(.24+.14*smoothstep(.4,.7,fbm3(Q*3.))+dust*.3+.1*hr,.78,ro); pH=(s3*.0011+fbm3(Q*95.)*.0016)*ro*aa(.004)+hr*.0006*sqrt(st);`, { grime: 0, wet: .8 }, { raw: 1, pars: GN });
  m.concrete = proc('concrete', { roughness: .85 }, `float n=fbm3(P*3.),f=fbm3(P*28.),p=smoothstep(.72,.8,vn3(P*70.)); col*=.78+.45*n; col*=mix(1.,.8+.4*f,aa(.04)); col*=1.-.5*p*aa(.014); pR=.82+.14*f; pH=(f*.0022-p*.002)*aa(.007);`, { streak: .8, grime: .55, crack: .8, wet: 1, moss: .4 });
  // 石張り(乱張り・目地)
  m.clad = proc('clad', { roughness: .75 }, `vec2 q=abs(vWn.y)>.6?P.xz:vec2(P.x*abs(vWn.z)+P.z*abs(vWn.x),P.y*1.35); q*=5.2; q+=.25*vec2(fbm(q*.7),fbm(q*.7+9.)); vec2 i=floor(q),f=fract(q); float d1=9.,d2=9.; vec2 id; for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 g=vec2(a,b);vec2 r=g+.5+.36*(vec2(h12(i+g),h12(i+g+41.))-.5)*2.-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d;}
    float e=sqrt(d2)-sqrt(d1),jt=smoothstep(.05,.12,e),h=h12(id+3.); float n=fbm3(P*24.); col*=mix(vec3(.8,.72,.6),vec3(1.12,1.08,1.05),h)*(.65+.7*n); col=mix(vec3(.2,.19,.17),col,jt); pR=mix(.95,.66,jt); pH=(jt*.006+h*.002)*aa(.03)+n*.005*jt*aa(.01);`, { streak: .5, grime: .4, wet: 1, moss: .5 });
  // 黒/焦茶塗装の鋼管: 塩害で錆・塗膜剥がれ
  m.paint = proc('paint', { roughness: .42, metalness: 0 }, `float n=fbm3(P*vec3(31.,17.,31.))*.62+fbm3(P*vec3(3.1,1.7,3.1))*.38,f=fbm3(P*85.); float r=smoothstep(.648,.67,n+.1*f); float ed=smoothstep(.62,.648,n+.1*f)-r;
    float bub=smoothstep(.6,.75,vn3(P*140.))*smoothstep(.45,.6,n); col*=.85+.3*f; col=mix(col,vec3(.2,.17,.14),ed*.6); vec3 ru=mix(vec3(.12,.04,.015),vec3(.33,.13,.04),f); col=mix(col,ru,r); pR=mix(.4+.2*f,.93,r); pH=-r*.0009+r*f*.0016+bub*.0006;`, { streak: .3, grime: .2, wet: .5 });
  // ステンレス/亜鉛めっき
  m.steel = proc('steel', { roughness: .34, metalness: 1 }, `float n=fbm3(P*8.),f=vn(vec2(vPu.x*900.,vPu.y*7.)); col*=.85+.25*n; pR=.24+.22*n+.1*f*aa(.004); float t=smoothstep(.62,.72,fbm3(P*vec3(20.,7.,20.)+5.)); col=mix(col,vec3(.36,.2,.1),t*.65); pR=mix(pR,.75,t); pM=1.-.6*t; float salt=smoothstep(.5,.75,fbm3(P*31.)); col=mix(col,vec3(.5),salt*.15); pR+=salt*.14;`, { grime: .2, wet: .4 });
  // 緑青ブロンズ
  m.bronze = proc('bronze', { roughness: .4, metalness: 1 }, `float n=fbm3(P*vec3(9.,5.,9.)),f=fbm3(P*46.); float st=vn(vec2(atan(vPl.x,vPl.z)*0.+vPu.x*46.,P.y*2.5)); float g=smoothstep(.42,.6,n*.75+st*.3+.12*(1.-abs(vWn.y))*f); vec3 br=vec3(.29,.17,.075)*(.6+.7*f); vec3 pt=mix(vec3(.13,.29,.225),vec3(.27,.45,.36),f); col*=mix(br,pt,g*.88); pM=1.-g*.92; pR=mix(.34+.2*f,.86,g); pH=g*f*.0011;`, { grime: .1, wet: .6 });
  // 木材(座板・案内板枠)
  m.wood = proc('wood', { roughness: .72 }, `vec2 q=vPu+vec2(floor(P.x*7.)*.0,0.); float w=fbm(q*vec2(14.,1.3)); float g=fbm(vec2(q.x*150.+w*16.,q.y*5.)); float c=smoothstep(.68,.74,vn(vec2(q.x*110.+w*10.,q.y*2.3))); col*=.62+.75*g; col*=mix(1.,.45,c*aa(.01)); float gy=smoothstep(.4,.7,fbm3(P*2.4)); col=mix(col,vec3(dot(col,vec3(.4)))*1.35+.02,gy*.6); pR=.68+.2*g; pH=(g*.0016-c*.0022)*aa(.012);`, { streak: .4, grime: .35, wet: .7, moss: .2 });
  // 茶系タイル壁
  m.tile = proc('tile', { roughness: .55 }, `vec2 q=vPu/vec2(.215,.068); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=fract(q); vec2 e=min(f,1.-f)*vec2(.215,.068); float d=min(e.x,e.y),jt=smoothstep(.003,.0065,d); float a=aa(.035); jt=mix(.85,jt,a); float h=h12(i),n=fbm3(P*40.); vec3 b=mix(vec3(.72,.7,.72),vec3(1.3,1.18,1.08),h); col*=mix(vec3(1.),b,mix(.35,1.,a))*(.8+.4*n); float ef=smoothstep(.45,.75,fbm3(P*vec3(1.6,2.4,1.6))); col=mix(vec3(.3,.28,.26),col,jt); col=mix(col,vec3(.42,.4,.37),ef*.1*(.6+n)); pR=mix(.95,.5+.25*n,jt); pH=(jt*.0035+n*.0006)*a;`, { streak: .6, grime: .35, crack: .1, wet: .5, moss: .2 });
  // 化粧スレート屋根
  m.roof = proc('roof', { roughness: .75 }, `vec2 q=vPu/vec2(.3,.18); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=fract(q); float h=h12(i),n=fbm3(P*20.),a=aa(.05); float jt=smoothstep(0.,.03,min(f.x,1.-f.x))*smoothstep(0.,.1,f.y); col*=mix(1.,.72+.55*h,.7)*(.75+.5*n)*mix(.9,mix(.35,1.,jt),a); float li=smoothstep(.62,.7,fbm3(P*7.)); col=mix(col,vec3(.24,.24,.2),li*.4); pR=.7+.25*n; pH=(-f.y*.006+jt*.002+n*.001)*a;`, { grime: .3, wet: .12, moss: .5 });
  m.sign = proc('sign', { roughness: .38, map: sign }, `float n=fbm3(P*9.); pR=.3+.3*n; float sp=smoothstep(.77,.82,vn3(P*24.)+.12*n-.06); col=mix(col,vec3(.42,.38,.32),sp*.3); pE=vec3(0.);`, { streak: .22, grime: .18, rust: .0 });
  m.signStone = proc('signStone', { roughness: .13, map: sign }, `float s=smoothstep(.62,.8,vn3(P*420.)),b=max(col.r,max(col.g,col.b)); float k=step(b,.05); col+=vec3(.045)*s*aa(.005)*k; col*=mix(.7,1.,k); pR=mix(.75,.12+.12*fbm3(P*3.),k); pH=-(1.-k)*.0006;`, { streak: .3, grime: .1 });
  m.white = proc('white', { roughness: .4 }, `float n=fbm3(P*vec3(37.,19.,37.))*.6+fbm3(P*vec3(3.3,1.6,3.3))*.4,f=fbm3(P*85.); float r=smoothstep(.672,.69,n+.09*f),ed=smoothstep(.63,.672,n+.09*f); col*=.9+.15*f; col=mix(col,vec3(.42,.27,.15),ed*.4); col=mix(col,mix(vec3(.14,.05,.02),vec3(.36,.15,.05),f),r); pR=mix(.36+.2*f,.92,r); pH=-r*.0008+r*f*.0014;`, { streak: .7, grime: .3, wet: .5 });
  m.dark = proc('dark', { roughness: .7 }, `col*=.7+.6*fbm3(P*18.); pR=.62+.25*fbm3(P*30.);`, { grime: .2, wet: .3 });
  m.rope = proc('rope', { roughness: .95 }, `float t=sin(vPu.y*420.+vPu.x*190.); col*=.7+.35*t*aa(.015)+.3*fbm3(P*90.); pH=t*.0016*aa(.012);`, { grime: .4 });
  m.lens = proc('lens', { roughness: .25 }, `pE=vColor.rgb*uNight*mix(.75,1.15,fbm3(P*60.)); col=vec3(.62,.63,.62);`, { grime: .2 }, { uniforms: { uNight: U.uNight }, pars: 'uniform float uNight;' }); m.lens.userData.noCast = true;
  // 車
  m.car = proc('car', { roughness: .32, clearcoat: 1, clearcoatRoughness: .06, metalness: .25 }, `float d=fbm3(P*3.); float lo=smoothstep(.55,.05,vPl.y*0.+P.y-64.75); col=mix(col,vec3(.3,.27,.22),clamp(lo*.35+smoothstep(.45,.8,d)*.1,0.,1.)); pR=.3+.25*lo; pM=.25;`, { grime: .06, wet: .2 }, { physical: 1 });
  m.glass = proc('glass', { roughness: .04, metalness: 0 }, `float d=fbm3(P*5.); col=vec3(.012,.016,.017)+.02*smoothstep(.45,.8,d); pR=.035+.1*smoothstep(.5,.8,d);`, { grime: 0 });
  m.chrome = proc('chrome', { roughness: .1, metalness: 1 }, `pR=.08+.18*fbm3(P*12.);`, { grime: .15 });
  m.lamp = proc('lamp', { roughness: .08, metalness: .1 }, `float t=vn(vPu*vec2(90.,2.)); col*=.7+.5*t; pR=.07;`, { grime: .1 });
  return m;
}
