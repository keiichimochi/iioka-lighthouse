// 物理ベース大気散乱: Rayleigh / Mie / Ozone。透過率LUT + 多重散乱LUT + SkyView LUT (Hillaire 2020 方式)
import * as THREE from 'three';
import { pass, draw, rt } from './fsq.js';
import { U, NOISE } from './shared.js';
export const A = { // 大気専用uniform
  uMie: { value: new THREE.Vector2(.008, .0085) }, // 散乱, 消散 [1/km]
  tTrans: { value: null }, tMS: { value: null }, tSky: { value: null }, tCube: { value: null },
  uE0: { value: 128 }, uGlow: { value: 0 }, uCirrus: { value: .35 },
};
export const ATM = /* glsl */`
uniform vec2 uMie;uniform float uE0;uniform sampler2D tTrans,tMS;uniform vec3 uSunDir;
const float RG=6360.,RT=6460.;const vec3 BR=vec3(5.802,13.558,33.1)*1e-3,BO=vec3(.65,1.881,.085)*1e-3;const float PI=3.14159265;
void medium(float h,out vec3 sR,out float sM,out vec3 ex){float r=exp(-h/8.),m=exp(-h/1.2);sR=BR*r;sM=uMie.x*m;ex=sR+uMie.y*m+BO*max(0.,1.-abs(h-25.)/15.);}
float raySph(float r,float mu,float R){float d=r*r*(mu*mu-1.)+R*R;return d<0.?-1.:-r*mu+sqrt(d);}
bool hitG(float r,float mu){return mu<0.&&r*r*(mu*mu-1.)+RG*RG>=0.;}
vec2 trUV(float r,float mu){float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG)),d=raySph(r,mu,RT),a=RT-r,b=rho+H;return vec2((d-a)/(b-a),rho/H);}
vec3 Tr(float r,float mu){return texture(tTrans,clamp(trUV(r,mu),vec2(.002,.008),vec2(.998,.992))).rgb;}
vec3 TSun(float r,float mu){float h=-sqrt(max(0.,1.-RG*RG/(r*r)));return Tr(r,max(mu,h))*smoothstep(h-.0046,h+.0046,mu);}
float phR(float c){return .0596831*(1.+c*c);}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return .0795775*(1.-g*g)/(k*sqrt(k));}
float phM(float c){return mix(hg(c,.72),hg(c,.93),.13)*.96+.04*hg(c,-.3);}
vec3 msS(float r,float mu){return texture(tMS,clamp(vec2(mu*.5+.5,(r-RG)/(RT-RG)),.016,.984)).rgb;}
// 視点(高度h0 km)から方向dへ距離tmax[km]の内散乱と透過率
vec3 march(float h0,vec3 d,float tmax,int N,out vec3 T){
  float r0=RG+max(h0,.002);vec3 L=vec3(0);T=vec3(1);float c=dot(d,uSunDir),pR=phR(c),pM=phM(c),tp=0.;
  for(int i=0;i<N;i++){float q=(float(i)+1.)/float(N);float t1=tmax*q*q,dt=t1-tp,t=tp+dt*.5;tp=t1;
    vec3 p=vec3(0,r0,0)+d*t;float r=length(p),mu=dot(p,uSunDir)/r;vec3 sR,ex;float sM;medium(max(r-RG,0.),sR,sM,ex);
    vec3 S=TSun(r,mu)*(sR*pR+sM*pM)+msS(r,mu)*(sR+sM);vec3 Ts=exp(-ex*dt);L+=T*S*(1.-Ts)/max(ex,1e-7);T*=Ts;}
  return L*uE0;}
`;
const SKYUV = /* glsl */`
uniform sampler2D tSky;
vec3 skyLUT(vec3 d,vec3 s){float l=asin(clamp(d.y,-1.,1.));vec2 a=normalize(d.xz+1e-6),b=normalize(s.xz+1e-6);float az=acos(clamp(dot(a,b),-1.,1.));
return texture(tSky,vec2(sqrt(az/3.14159265)*.992+.004,.5+.5*sign(l)*sqrt(abs(l)/1.5707963))).rgb;}`;
/** 表示用の空(星・薄雲・太陽円盤・街明かりの大気光)。cube=1 で環境マップ用 */
export const SKYFN = /* glsl */`${SKYUV}
uniform float uGlow,uCirrus,uTime,uNight;uniform vec3 uSunCol,uSkyIrr;
vec3 skyColor(vec3 d,bool disc){
  vec3 L=skyLUT(d,uSunDir);
  float up=max(d.y,0.);
  L*=mix(vec3(1.),vec3(.55,.93,1.10),smoothstep(-.015,-.1,uSunDir.y)*smoothstep(-.01,.22,abs(d.y))); // 薄明視の青
  // 夜天光 + 街明かりの光害(西〜北西の市街地側)
  float az=dot(normalize(d.xz+1e-5),normalize(vec2(-1.,-.35)));
  L+=vec3(.40,.56,1.12)*7.5e-4*(.6+.8*exp(-up*5.));
  L+=uGlow*vec3(1.,.72,.45)*7e-4*exp(-up*9.)*(.35+.65*smoothstep(-.4,1.,az));
  if(d.y>.0){
    // 巻雲(9km)。太陽光は雲の高度での透過率で着色される
    float t=9./(d.y+.012);vec2 p=d.xz*t*.055+vec2(uTime*.0006,0.);
    float wv=fbm(p*vec2(.55,1.5)+fbm(p*.8)*1.6);float ci=smoothstep(.52,.86,wv)*(.35+.65*fbm(p*vec2(3.,11.)+wv*3.))*smoothstep(.015,.12,d.y);
    float c=dot(d,uSunDir);float r=RG+9.;vec3 Es=TSun(r,uSunDir.y+ .004)*uE0;
    float a=ci*uCirrus;vec3 T=Tr(RG+.07,max(d.y,.01));
    L=mix(L,L*.72+Es*T*(hg(c,.6)*1.4+.035)+msS(r,uSunDir.y)*uE0*.6,a);
    // 水平線近くの低い層雲の帯
    float e=d.y*57.3;float th=atan(d.x,-d.z);float b=fbm(vec2(th*7.,e*2.6+3.))*smoothstep(.2,1.2,e)*(1.-smoothstep(2.5,5.5,e));b=smoothstep(.36,.6,b)*uCirrus;
    vec3 Eb=TSun(RG+1.6,uSunDir.y)*uE0;L=mix(L,L*.55+Eb*Tr(RG+.07,max(d.y,.006))*(hg(c,.7)*.55+.02),b*.75);
    if(disc){vec3 q=d*420.;vec3 i=floor(q);float s=h13(i);vec3 o=vec3(h13(i+7.),h13(i+3.),h13(i+11.))*.6+.2;
      float st=step(.9965,s)*smoothstep(.34,.0,length(fract(q)-o))*pow(h13(i+1.),5.)*.09*(.75+.25*sin(uTime*3.+s*900.));
      L+=st*mix(vec3(1.,.75,.5),vec3(.7,.85,1.),h13(i+5.))*Tr(RG+.07,max(d.y,.01))*(1.-a);}
  }
  if(disc&&d.y>-.0065){float c=dot(d,uSunDir),ang=acos(min(c,1.))*57.2958;float m=smoothstep(.275,.255,ang);
    if(m>0.){float ld=sqrt(max(0.,1.-pow(ang/.27,2.)));vec3 E=Tr(RG+.07,max(d.y,-.004))*uE0/6.8e-5*(.4+.6*ld);E*=min(1.,9000./max(E.r,1e-3));L+=E*m;}}
  return L;}
`;
export class Atmosphere {
  constructor(r) {
    this.r = r; const f = THREE.HalfFloatType, F = r.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : f; r.extensions.has('OES_texture_float_linear');
    this.trans = rt(256, 64, { type: f }); this.ms = rt(32, 32, { type: f }); this.sky = rt(256, 256, { type: f });
    A.tTrans.value = this.trans.texture; A.tMS.value = this.ms.texture; A.tSky.value = this.sky.texture;
    const u = { ...A, ...U };
    this.mT = pass(ATM + `void main(){float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+vUv.x*(b-a),mu=d<=0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
      vec3 s=vec3(0);float dt=raySph(r,mu,RT)/64.;for(int i=0;i<64;i++){float t=(float(i)+.5)*dt,h=sqrt(r*r+t*t+2.*r*mu*t)-RG;vec3 sR,ex;float sM;medium(h,sR,sM,ex);s+=ex*dt;}o=vec4(exp(-s),1);}`, u);
    this.mM = pass(ATM + `void main(){float mu=vUv.x*2.-1.,r=RG+.01+vUv.y*(RT-RG-.02);vec3 sun=vec3(0,mu,sqrt(max(0.,1.-mu*mu))),Lt=vec3(0),ft=vec3(0);
      for(int k=0;k<64;k++){float a=(float(k%8)+.5)/8.*2.-1.,p=(float(k/8)+.5)/8.*6.2831853;vec3 d=vec3(sqrt(1.-a*a)*cos(p),a,sqrt(1.-a*a)*sin(p));
        bool g=hitG(r,d.y);float tm=g?-r*d.y-sqrt(max(0.,r*r*(d.y*d.y-1.)+RG*RG)):raySph(r,d.y,RT),dt=tm/20.;vec3 T=vec3(1);
        for(int i=0;i<20;i++){vec3 q=vec3(0,r,0)+d*(float(i)+.5)*dt;float R=length(q);vec3 sR,ex;float sM;medium(R-RG,sR,sM,ex);vec3 Ts=exp(-ex*dt),I=(1.-Ts)/max(ex,1e-7);
          Lt+=T*(sR+sM)*TSun(R,dot(q,sun)/R)*I*.0795775;ft+=T*(sR+sM)*I;T*=Ts;}
        if(g){vec3 q=vec3(0,r,0)+d*tm;Lt+=T*TSun(RG,dot(q,sun)/RG)*max(0.,dot(normalize(q),sun))*.12/PI;}}
      o=vec4(Lt/64./(1.-ft/64.),1);}`, u);
    this.mS = pass(ATM + `void main(){float x=(vUv.x-.004)/.992,az=x*x*PI,v=vUv.y*2.-1.,l=sign(v)*v*v*PI*.5;vec2 s=normalize(uSunDir.xz+1e-6);float c=cos(az),n=sin(az);
      vec2 h=vec2(s.x*c-s.y*n,s.x*n+s.y*c)*cos(l);vec3 d=vec3(h.x,sin(l),h.y);float r=RG+.07;bool g=hitG(r,d.y);
      float t=g?-r*d.y-sqrt(max(0.,r*r*(d.y*d.y-1.)+RG*RG)):raySph(r,d.y,RT);vec3 T;o=vec4(march(.07,d,t,56,T),1);}`, u);
    // 環境キューブ
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: f, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); A.tCube.value = this.cube.texture;
    this.cc = new THREE.CubeCamera(.1, 10, this.cube); this.cs = new THREE.Scene();
    this.dome = (cube) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, depthTest: !cube, uniforms: { ...A, ...U, uFar: { value: 0 } },
      vertexShader: `out vec3 vD;uniform float uFar;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=vec4(p.xy,uFar*p.w,p.w);}`,
      fragmentShader: `layout(location=0) out highp vec4 o;in vec3 vD;${NOISE}${ATM}${SKYFN}
        void main(){vec3 d=normalize(vD);vec3 c=skyColor(d,${cube ? 'false' : 'true'});${cube ? `
        vec3 g=vec3(.10,.105,.095)*(uSunCol*max(uSunDir.y,0.)+uSkyIrr)/PI;c=mix(c,g,smoothstep(.0,-.04,d.y));` : ''}o=vec4(max(c,0.),1);}` })); m.frustumCulled = false; m.renderOrder = -1000; return m; };
    this.cs.add(this.dome(true)); this.mesh = this.dome(false); this.mesh.name = 'sky';
    this.pm = new THREE.PMREMGenerator(r); this.pmT = null;
    this.irrT = rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.buf = new Float32Array(4);
    this.mI = pass(`uniform samplerCube tCube;void main(){vec3 s=vec3(0);for(int i=0;i<32;i++){float a=(float(i)+.5)/32.,p=float(i)*2.399963;float r=sqrt(a);s+=textureLod(tCube,vec3(r*cos(p),sqrt(1.-a),r*sin(p)),4.).rgb;}o=vec4(s/32.*3.14159265,1);}`, A);
  }
  sunColor(h, dir, out) { // CPU側の直達光: 高度h[km]
    const RG = 6360, r = RG + h, mu = dir.y, hor = -Math.sqrt(Math.max(0, 1 - (RG / r) ** 2)), RT = 6460, t = -r * mu + Math.sqrt(r * r * (mu * mu - 1) + RT * RT), s = [0, 0, 0], N = 96, m = Math.max(mu, hor); let tp = 0;
    for (let i = 0; i < N; i++) { const t1 = t * ((i + 1) / N) ** 2, dt = t1 - tp, q = tp + dt / 2; tp = t1; const a = Math.max(0, Math.sqrt(r * r + q * q + 2 * r * m * q) - RG), R = Math.exp(-a / 8), M = Math.exp(-a / 1.2) * A.uMie.value.y, O = Math.max(0, 1 - Math.abs(a - 25) / 15);
      [5.802, 13.558, 33.1].forEach((b, k) => s[k] += (b * 1e-3 * R + M + [.65, 1.881, .085][k] * 1e-3 * O) * dt); }
    const x = THREE.MathUtils.smoothstep(mu, hor - .0046, hor + .0046); return out.setRGB(...s.map(v => Math.exp(-v) * A.uE0.value * x));
  }
  setVisibility(km) { const e = Math.max(2.996 / km - .0116, .0006); A.uMie.value.set(e * .93, e); this.dirtyT = true; }
  update() { // 太陽・視程が変わった時だけ
    const r = this.r; if (this.dirtyT !== false) { draw(r, this.mT, this.trans); draw(r, this.mM, this.ms); this.dirtyT = false; }
    this.sunColor(.07, U.uSunDir.value, U.uSunCol.value); draw(r, this.mS, this.sky);
    this.cc.update(r, this.cs); draw(r, this.mI, this.irrT); r.readRenderTargetPixels(this.irrT, 0, 0, 1, 1, this.buf); U.uSkyIrr.value.setRGB(this.buf[0], this.buf[1], this.buf[2]);
    this.pmT = this.pm.fromCubemap(this.cube.texture, this.pmT); r.setRenderTarget(null); return this.pmT.texture;
  }
}

/** 遠景(数km〜200km)用: その地点・標高での太陽高度と大気透過で直達光を置き換える(紅富士・地球影)。y は curveDrop 適用済みのワールド座標 */
export function farSunlight(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); Object.assign(s.uniforms, A, { uSunDir: U.uSunDir });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFar;').replace('#include <project_vertex>', '#include <project_vertex>\nvFar=(modelMatrix*vec4(transformed,1.)).xyz;');
    const decl = ATM.replace(/const float PI=[^;]+;/, '').replace(s.fragmentShader.includes('uniform vec3 uSunDir') ? 'uniform vec3 uSunDir;' : '@@', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFar;${decl}
      vec3 farSun(){vec2 k=vFar.xz*1e-3;float h=vFar.y*1e-3+dot(k,k)/14800.;vec3 up=normalize(vec3(k.x,RG,k.y));return TSun(RG+max(h,.02),dot(up,uSunDir))*uE0;}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = farSun(); directLight.visible = true;')); };
  mat.customProgramCacheKey = () => key + 'far'; mat.needsUpdate = true; return mat;
}
