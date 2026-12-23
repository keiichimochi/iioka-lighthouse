import * as THREE from 'three';
import { U, NOISE } from '../core/shared.js';
import { dullSpec } from './data.js';
// GLSLの浮動小数点リテラル
const glf = v => Number.isInteger(v) ? v + '.' : String(v);
const FRAG = {
  pars: /* glsl */`
varying vec3 vWp;varying vec3 vWn;varying vec2 vPh;varying vec2 vX;
uniform sampler2D uPhoto,uAux,uGlow,uSiteA,uSiteB,uFj;uniform mediump sampler2DArray uDet,uDetN;uniform vec4 uHole;uniform float uWet,uNight;float gPud=0.;
const vec3 M0=vec3(.219,.174,.091),M1=vec3(.251,.193,.128),M5=vec3(.2,.172,.132),M6=vec3(.053,.056,.024);
vec3 gNw;float gR;vec3 gGlow;
vec3 D(vec2 u,float l){return texture(uDet,vec3(u,l)).rgb;}
vec3 DN(vec2 u,float l){vec3 t=texture(uDetN,vec3(u,l)).xyz;return vec3(t.xy*2.-1.,t.z);}
float S(float a,float b,float x){return smoothstep(a,b,x);}
vec2 rot(vec2 p){return mat2(.8,.6,-.6,.8)*p;}
`,
  cliff: ({ loam, veg, foot }) => /* glsl */`
// 地層: 標高に固定した三平面投影
void cliff(vec3 N,vec3 ph,float dist,inout vec3 col,inout vec3 n,inout float r,float k){
  float y=vWp.y+ (vn(vWp.xz*.012)-.5)*9.+(vn(vWp.xz*.05)-.5)*2.;vec2 w=abs(N.xz)+.001;w=pow(w,vec2(4.));w/=w.x+w.y;
  float o=vn(vWp.xz*.0061)*3.;vec2 ux=vec2(vWp.z/64.+o,1.-y/64.),uz=vec2(vWp.x/64.+o,1.-y/64.);
  vec3 cx=D(ux,7.),cz=D(uz,7.);vec3 c=cx*w.x+cz*w.y;vec3 a=DN(ux,7.),b=DN(uz,7.);
  // 近景用の細部(同じ層を拡大)
  vec3 c2=D(uz*vec2(5.3,4.1)*.9+.37,7.)*w.y+D(ux*vec2(5.3,4.1)*.9+.37,7.)*w.x;float hi=dot(c2,vec3(.33))/.37;c*=mix(1.,clamp(hi,.6,1.3),.35);
  vec3 b2=DN(uz*vec2(5.3,4.1)*.9+.37,7.);
  float big=fbm(vWp.xz*.021+vWp.y*.013),fine=fbm3(vWp*vec3(.16,.22,.16)),f2=vn3(vWp*vec3(.9,.5,.9));
  float open_=clamp(vX.x+.25*(fine-.5),0.,1.);
  // 新鮮な泥岩面(灰白~淡黄) / 鉄分の染み・雨だれ / 崩土(赤褐)
  vec3 warm=vec3(.30,.185,.095)*(.45+1.25*dot(c,vec3(.36)));float stain=S(.42,.62,vn(vec2((vWp.x+vWp.z)*.33,vWp.y*.035+7.))*.6+fine*.5);
  c=mix(vec3(.44,.385,.29)*(.7+.6*fine),c,.6);vec3 face=mix(c*vec3(1.,.90,.75),c*vec3(.66,.50,.33),stain*.62);
  c=mix(mix(c*vec3(.62,.50,.38),warm,.6),face,S(.30,.62,open_+.18*(big-.5)));
  float loamy=S(${glf(loam[0])},${glf(loam[1])},y+6.*(fine-.5));c=mix(c,vec3(.31,.155,.065)*(.55+.9*fine)*(.8+.4*f2),loamy*.75*(1.-.4*vX.x));
  float steep=1.-S(.38,.66,N.y);
  vec3 tal=D(vWp.xz*.33,1.)*vec3(.95,.78,.62);c=mix(tal*(.6+.6*fine),c,steep);
  c*=1.-.62*S(.25,1.,vX.y);
  // 植生: 谷・棚・肩・崖錐に張り付く枯草と低木
  float g=S(-.010,.012,ph.g-ph.r*.84)*S(.09,.03,ph.g);
  float vg=S(.40,.53,fbm3(vWp*vec3(.085,.12,.085)+3.)*.70+.16*g+.24*(1.-steep)+.20*S(${glf(veg[0])},${glf(veg[1])},vWp.y+8.*(big-.5))+.12*S(${glf(foot[0])},${glf(foot[1])},vWp.y)-.30*vX.x+.10*vX.y);
  float bs=S(.44,.60,vn3(vWp*.33)*.6+fine*.35+g*.22);
  vec3 dry=mix(vec3(.205,.14,.068),vec3(.045,.052,.020),bs)*(.35+1.15*fbm3(vWp*vec3(2.3,1.3,2.3)))*(.75+.5*f2);
  c=mix(c*.80,dry,vg*.96);
  vec3 nn=normalize(N+(vec3(b.x,-b.y,0.)*w.y+vec3(0.,-a.y,a.x)*w.x)*mix(.42,.8,open_)+(vec3(b2.x,-b2.y,0.)*.10)*(1.-S(60.,260.,dist)));
  nn=normalize(mix(nn,normalize(N+(vec3(vn3(vWp*2.3),vn3(vWp*2.3+9.),vn3(vWp*2.3+17.))-.5)*.9),vg));
  col=mix(col,c,k);n=normalize(mix(n,nn,k));r=mix(r,.93,k);
}
`,
};
export function groundMaterial(kind, t, cfg) {
  const C = cfg.cliffs, strata = C ? 'cliff(N,ph,dist,col,gNw,gR,cl);' : '', rect = cfg.siteMasks || { x0: 0, z0: 0, size: 1 };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.defines = { ...m.defines, ['L_' + kind]: '' };
  const h = t.hole ? new THREE.Vector4(...t.hole) : new THREE.Vector4(1, 1, 0, 0);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: U.uWet, uNight: U.uNight, uPhoto: { value: t.photo }, uAux: { value: t.aux }, uGlow: { value: t.glow }, uDet: { value: t.det }, uDetN: { value: t.detN }, uSiteA: { value: t.siteA }, uSiteB: { value: t.siteB }, uFj: { value: t.fuji }, uHole: { value: h } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;varying vec2 vPh;attribute vec2 aX;varying vec2 vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vWn=normal;vPh=uv;vX=aX;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + FRAG.pars + (C ? FRAG.cliff(C.bands) : ''))
      .replace('#include <map_fragment>', /* glsl */`
  if(vWp.x>uHole.x&&vWp.x<uHole.z&&vWp.z>uHole.y&&vWp.z<uHole.w)discard;
  { vec3 N=normalize(vWn),col;gNw=N;gR=.95;gGlow=vec3(0.);float dist=length(vWp-cameraPosition);
  #ifdef L_fuji
    vec3 f=texture2D(uFj,vPh).rgb;float H=f.g*3800.;vec2 g=(f.rb*2.-1.)*1.6;vec3 n=normalize(vec3(-g.x,1.,-g.y));
    float Hl=textureLod(uFj,vPh,3.5).g*3800.,Hl2=textureLod(uFj,vPh,5.5).g*3800.;float cave=(Hl-H)*.6+(Hl2-H)*.12;
    float ns=fbm(vWp.xz*vec2(.0011,.0011))*.6+fbm(vWp.xz*.0041)*.4;
    float line=2080.+n.z*620.-n.x*260.+(ns-.5)*1500.-clamp(cave,-90.,90.)*6.5;
    float isF=${cfg.fujiSnow};
    float sn=S(-140.,240.,H-line)*isF;
    // 尾根筋・急斜面は風で雪が飛び岩が出る
    float ridge=S(12.,50.,-cave)*S(.45,.6,ns+.12)+S(.70,.62,n.y)*S(.5,.62,ns);sn*=1.-.72*clamp(ridge,0.,1.)*S(3500.,2500.,H);
    float hz=S(1150.,1650.,H+(ns-.5)*500.)*S(.46,.58,ns)*.3*(1.-isF);sn=max(sn,hz*S(.0,.35,-n.z+.15));
    vec3 forest=mix(vec3(.030,.036,.022),vec3(.075,.062,.04),S(.4,.65,ns)),rock=mix(vec3(.085,.062,.052),vec3(.13,.085,.066),ns);
    col=mix(forest,rock,S(1500.,2350.,H+(ns-.5)*500.)*isF);col=mix(col,vec3(.80,.82,.85)*(.93+.1*ns),sn);
    gNw=normalize(mix(N,n,.92));gR=mix(.95,.72,sn);
  #else
    vec3 ph=texture2D(uPhoto,vPh).rgb*vec3(.60,.555,.455);{float l=dot(ph,vec3(.33));ph=max(mix(vec3(l),ph,1.3),vec3(.004))*mix(.62,1.12,S(.02,.2,l));}col=ph;
   #if defined(L_near)||defined(L_harb)||defined(L_mid)
    vec3 aux=texture2D(uAux,vPh).rgb;float lum=dot(ph,vec3(.3,.6,.1));
    float green=S(-.003,.012,ph.g-ph.r*.90),fo=S(.25,.65,aux.b);
    float slope=1.-S(.62,.86,N.y);
    // 海岸の濡れ砂
    float sd=(aux.r*255.-128.)*${glf(cfg.levels[kind]?.st ?? 1)};
    float wetS=S(9.,1.,sd+3.*(vn(vWp.xz*.07)-.5))*(1.-S(.3,.6,aux.g));
   #endif
   #ifdef L_mid
    float mac=fbm(vWp.xz*.045)*.5+fbm(vWp.xz*.21)*.5;col*=.74+.52*mac;
    vec3 cn=D(vWp.xz/41.,6.);col=mix(col,mix(ph*1.4,cn*1.0,.5)*(.55+.9*mac),fo);
    vec3 nt=DN(vWp.xz/41.,6.);gNw=normalize(N+vec3(nt.x,0.,nt.y)*fo*.9*(1.-S(2500.,5000.,dist))+vec3(vn(vWp.xz*.3)-.5,0.,vn(vWp.xz*.3+31.)-.5)*.10);
    float cl=slope*${C?.mid?.glsl ?? '0.'};${strata}
    col=mix(col,vec3(.062,.053,.042),wetS*(1.-cl));gR=mix(gR,.32,wetS);
   #endif
   #if defined(L_near)||defined(L_harb)
    vec2 P=vWp.xz;float mac=fbm(P*.11)*.55+fbm(P*.6)*.45;
    float tan_=S(1.03,1.22,ph.r/max(ph.g,.004)),grey=1.-S(.03,.16,abs(ph.r-ph.b)/max(lum,.01));
    // 空撮の低周波色 × ディテール層
    vec3 g0=mix(D(P/2.4,0.),D(rot(P)/7.3,0.),.45)/M0,s1=mix(D(P/3.,1.),D(rot(P)/11.,1.),.4)/M1,sa=mix(D(P/4.,5.),D(rot(P)/13.7,5.),.4)/M5;
    vec3 na=DN(P/2.4,0.),nb=DN(P/3.,1.);
    float kg=clamp(green+.45*tan_,0.,1.)*(1.-grey*.7);
    col=ph*mix(s1,g0,kg)*(.80+.40*mac);vec3 nt=mix(nb,na,kg);gR=nt.z;
    #ifdef L_near
    { float nr=${cfg.dryGrass}*(1.-S(.15,.3,lum));vec3 gg=mix(D(P/2.4,0.),D(rot(P)/3.9,0.),.5)*vec3(.92,.80,.60)*(.55+.8*mac);col=mix(col,mix(gg,col*vec3(1.05,.95,.72),.35),nr*(1.-fo*.5)); }
    #endif
    // 砂浜
    float sandy=S(60.,25.,sd)*S(4.,1.5,vWp.y)*(1.-S(.3,.6,aux.g));
    col=mix(col,ph*sa*1.02,sandy);
    vec3 cn=mix(D(P/20.,6.),D(rot(P)/33.,6.),.4);vec3 cc=mix(ph*1.5,cn*1.0,.6)*(.6+.8*mac);col=mix(col,cc,fo);nt=mix(nt,DN(P/20.,6.),fo);
    gNw=normalize(N+vec3(nt.x,0.,nt.y)*mix(.8,1.,fo));
    float wallQ=slope*S(.3,.6,aux.g);
    vec3 conc=D(vec2((P.x+P.y)*.3,vWp.y*.33),4.)*.8*mix(.45,1.,S(.2,1.5,vWp.y));col=mix(col,conc,wallQ);
    #ifdef L_near
    float cl=S(.86,.70,N.y+.10*(fbm(P*.12)-.5))*${C?.near?.glsl ?? '0.'}*(1.-wallQ);${strata}
    #else
    float cl=0.;
    #endif
    col=mix(col,vec3(.066,.056,.045)*sa,wetS*(1.-cl)*(1.-wallQ));gR=mix(gR,.28,wetS*(1.-cl));
    #ifdef L_near
    vec2 su=(P-vec2(${rect.x0.toFixed(1)},${rect.z0.toFixed(1)}))/${rect.size.toFixed(1)};
    if(su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.){
      vec2 jit=(vec2(vn(P*7.),vn(P*7.+40.))-.5)*.07/${rect.size.toFixed(1)};
      vec3 A=texture2D(uSiteA,su).rgb,A2=texture2D(uSiteA,su+jit).rgb,B=texture2D(uSiteB,su+jit).rgb,B0=texture2D(uSiteB,su).rgb;
      float site=S(.35,.65,B.g+.25*(vn(P*1.3)-.5));
      // 高麗芝の冬枯れ: 色ムラ・踏圧で露出した土・青み
      float m1=fbm(P*.09+3.),m2=fbm(P*.41+9.),m3=vn(P*2.1);
      vec3 gr=mix(D(P/2.4,0.),D(rot(P)/3.9+.3,0.),S(.35,.65,vn(P*.7)));gr*=mix(vec3(1.08,.95,.72),vec3(.80,.76,.60),S(.35,.65,m2));
      gr=mix(gr,gr*vec3(.66,.92,.60),S(.52,.68,m1)*.65);
      float bare=S(.60,.70,m2*.7+m1*.3+.05*m3);vec3 so=D(P/3.,1.);vec3 lc=mix(gr,so,bare*.75);vec3 ln=mix(DN(P/2.4,0.),DN(P/3.,1.),bare);float lr=.95;
      vec3 bk=D(P/3.*1.7,1.)*vec3(.42,.38,.34);lc=mix(lc,bk,S(.4,.6,B.b));
      // 舗装
      float kc=S(.4,.6,B0.r),ka=S(.4,.6,A.r+.12*(vn(P*9.)-.5)),kb=S(.45,.55,A.g),kw=S(.05,.45,A.b);
      vec3 pc=D(P/3.,4.)*(.80+.35*m2),pn=DN(P/3.,4.);
      vec3 ac=mix(D(P/2.,2.),D(rot(P)/2.7,2.),.5)*(.86+.5*m1)*(.9+.25*m2);vec3 an=DN(P/2.,2.);
      float ck=abs(fbm(P*.33+fbm(P*1.3)*.5)-.5);ac*=1.-.55*(1.-S(.0,.0045,ck))*S(.45,.6,m1);
      float pt=S(.63,.64,vn(floor(P/vec2(3.1,2.2)+m1*.2)*7.7))*.0;ac*=1.-pt;
      vec3 lnw=vec3(.62,.61,.57)*(.75+.35*m3);ac=mix(ac,lnw,kw*S(.30,.5,vn(P*13.)*.6+m2*.7));
      vec3 bc=D(P/1.6,3.)*(.80+.42*m2)*mix(vec3(1.),vec3(.78,.8,.74),S(.5,.7,m1)),bn=DN(P/1.6,3.);
      float hard=max(kc,max(ka,kb));vec3 c=mix(pc,ac,ka);vec3 nn=mix(pn,an,ka);c=mix(c,bc,kb);nn=mix(nn,bn,kb);
      // 縁に積もる砂と落ち葉
      float ed=hard*(1.-S(.55,.98,max(max(A2.r,A2.g),B.r*.0+kb)))*(1.-kc*.6);c=mix(c,D(P/3.,1.)*.8,ed*.5);
      c=mix(lc,c,hard);nn=mix(ln,nn,hard);float r=mix(lr,nn.z,hard);
      // 濡れ
      float pd=fbm(P*.42+20.)*.72+fbm(P*2.3)*.28-.05*(D(P/1.6,3.).r-.3)*kb;
      float damp=uWet*S(.28,.56,pd+uWet*.2),pud=hard*S(.675-.2*uWet,.72-.18*uWet,pd)*step(.02,uWet)*(1.-.35*kb);
      c*=mix(1.,.55,max(damp*mix(.35,1.,hard),pud));r=mix(r,r*.5,damp*hard);r=mix(r,.03,pud);gPud=pud;nn.xy*=1.-.96*pud;
      col=mix(col,c,site);gR=mix(gR,r,site);gNw=normalize(mix(gNw,normalize(N+vec3(nn.x,0.,nn.y)*mix(.5,.9,hard)),site));
    }
    #endif
   #endif
   #if defined(L_far)||defined(L_east)
    float mac=fbm(vWp.xz*.004)*.5+fbm(vWp.xz*.019)*.5;col*=.72+.56*mac;
        #ifdef L_east
    float cl=(1.-S(.86,.97,N.y))*${C?.east ?? '0.'};col=mix(col,vec3(.42,.36,.27)*(.75+.5*vn(vec2(vWp.x*.02,vWp.y*.2))),cl);
    #endif
    gNw=N;
   #endif
   #if defined(L_near)||defined(L_harb)||defined(L_mid)
    vec3 gl=texture2D(uGlow,vPh).rgb;gGlow=gl*gl*.9*.3183*uNight;
   #endif
  #endif
  diffuseColor.rgb=col; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.03,1.);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNw,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*gGlow;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef OPAQUE\ngl_FragColor.a=1.-.97*gPud; // 水たまりをSSRへ\n#endif');
  };
  const obc = m.onBeforeCompile; m.onBeforeCompile = s => { obc(s); dullSpec(s); };
  m.customProgramCacheKey = () => 'terrain-' + kind;
  return m;
}
