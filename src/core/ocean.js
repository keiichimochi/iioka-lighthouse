// 太平洋: 分散関係に従う多数の正弦波を周期タイルへ直接合成(3カスケード)。傾きの2次モーメントもミップ化し(LEAN)、遠方のサンロード幅を物理的に保つ
import * as THREE from 'three';
import { pass, draw } from './fsq.js';
import { A } from './atmosphere.js';
import { U, NOISE } from './shared.js';
import { R_EFF } from './height.js';
import { SITE, dataUrl } from './site.js';
const fl = v => { const s = String(v); return /[.e]/.test(s) ? s : s + '.'; };
const TILES = [430, 71, 11.3], N = 256, NW = 56;
function waves(L, lo, hi, seed, wind, mss) { // mss=目標傾斜分散(Cox–Munk, 風速約6m/s相当を3帯域へ配分)
  const amp = 1;
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, k = [], p = [], used = new Set(), g = 9.81; let guard = 0;
  while (k.length < NW && guard++ < 9000) {
    const lam = lo * (hi / lo) ** rnd(), th = wind + (rnd() + rnd() + rnd() - 1.5) * 1.5, K = 2 * Math.PI / lam, i = Math.round(K * Math.cos(th) * L / 2 / Math.PI), j = Math.round(K * Math.sin(th) * L / 2 / Math.PI);
    if ((!i && !j) || used.has(i + ',' + j)) continue; used.add(i + ',' + j);
    const kr = Math.hypot(i, j) * 2 * Math.PI / L, w = Math.sqrt(g * kr), wp = 2 * Math.PI / 8.5, a = amp * Math.pow(kr, -1.42) * Math.exp(-.7 * (wp / w) ** 4) * (.55 + .9 * rnd());
    k.push(new THREE.Vector4(i, j, w, a)); p.push(rnd() * 6.283);
  }
  let m = 0; for (const w of k) m += (w.w * Math.hypot(w.x, w.y) * 2 * Math.PI / L) ** 2 / 2; const q = Math.sqrt(mss / m); k.forEach(w => w.w *= q);
  while (k.length < NW) { k.push(new THREE.Vector4(1, 0, 1, 0)); p.push(0); } return { k, p };
}
export class Ocean {
  constructor(r) {
    this.r = r; // 波の進行角はxz平面のラジアン(南東からのうねりが北西の岸へ向かう)
    const spec = [waves(TILES[0], 26, 200, 11, 4.45, .0030), waves(TILES[1], 4.2, 25, 77, 4.0, .0095), waves(TILES[2], .42, 4, 991, 3.7, .0170)];
    this.rts = spec.map(() => new THREE.WebGLRenderTarget(N, N, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8 }));
    this.rts.forEach(t => t.textures.forEach(x => { x.anisotropy = 8; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; }));
    this.mats = spec.map((s, i) => pass(`layout(location=0) out vec4 a;layout(location=1) out vec4 b;uniform vec4 k[${NW}];uniform float p[${NW}];uniform float uTime,L;
      void main(){float h=0.;vec2 s=vec2(0);vec3 J=vec3(0);for(int i=0;i<${NW};i++){vec4 w=k[i];float f=6.2831853*dot(w.xy,vUv)-w.z*uTime+p[i];vec2 K=w.xy*6.2831853/L;float c=cos(f),n=sin(f);h+=w.w*c;s-=K*w.w*n;vec2 q=K/length(K);J-=vec3(q.x*K.x,q.y*K.y,q.x*K.y)*w.w*c;}
      float jac=(1.+J.x*1.2)*(1.+J.y*1.2)-J.z*J.z*1.44;a=vec4(h,s,jac);b=vec4(s*s,s.x*s.y,h*h);}`, { k: { value: s.k }, p: { value: s.p }, uTime: U.uTime, L: { value: TILES[i] } }, { noOut: true }));
    const NA = 512, NR = 420, pos = [], idx = []; // カメラ追従の極格子
    for (let j = 0; j <= NR; j++) { const q = j / NR, rr = j === 0 ? 0 : 1.2 * Math.pow(60000 / 1.2, q); for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2; pos.push(Math.cos(a) * rr, 0, Math.sin(a) * rr); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; idx.push(a, b, a + NA, b, b + NA, a + NA); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const T = new THREE.TextureLoader(), lt = f => { const t = T.load(dataUrl(f)); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
    const u = this.u = { ...A, ...U, tMid: { value: lt('ocean_mid.png') }, tFar: { value: lt('ocean_far.png') }, uLamp: { value: new THREE.Vector4(...(SITE.sea.lamp?.pos || [0, 1e4, 0]), 0) } };
    this.rts.forEach((t, i) => { u['a' + i] = { value: t.textures[0] }; u['b' + i] = { value: t.textures[1] }; });
    const { mid: MM, far: MF } = SITE.sea;
    const COMMON = /* glsl */`uniform sampler2D tMid,tFar,a0,a1,a2,b0,b1,b2;uniform float uTime;
      const vec3 TL=vec3(${TILES.map(t => t.toFixed(1)).join(',')});
      vec2 shore(vec2 p){vec2 q=(p-vec2(${fl(MM.x0)},${fl(MM.z0)}))/${fl(MM.size)};vec2 e=min(q,1.-q);if(min(e.x,e.y)>0.){vec4 t=textureLod(tMid,q,0.);float d=(t.r*255.-128.)*2.;if(d<-240.){vec2 f=(p-vec2(${fl(MF.x0)},${fl(MF.z0)}))/${fl(MF.size)};d=min(d,(textureLod(tFar,f,0.).r*255.-128.)*16.);}return vec2(d,t.g);}
        vec2 f=(p-vec2(${fl(MF.x0)},${fl(MF.z0)}))/${fl(MF.size)};e=min(f,1.-f);if(min(e.x,e.y)<0.)return vec2(-3000.,0.);return vec2((textureLod(tFar,f,0.).r*255.-128.)*16.,0.);}
      // 砕波帯: 汀線距離に沿って岸へ寄せる波列。x=波面形状 y=泡
      vec2 surf(vec2 p,float d,float calm){float s=-d;if(s<-30.||s>330.||calm>.5)return vec2(0);
        float n=fbm(p*.006+3.)*95.+vn(p*.021)*26.;float wl=46.;float ph=(s+n+uTime*4.6)/wl;float id=floor(ph),f=fract(ph);
        float gate=smoothstep(.36,.6,vn(vec2(id*7.3,0.)+p*.0075+id));float zone=smoothstep(300.,150.,s+n*.6)*smoothstep(-22.,6.,s);
        float crest=smoothstep(.0,.06,f)*exp(-max(f-.06,0.)*9.);return vec2(crest,mix(.35,1.,gate)*max(crest,exp(-f*2.1)*.9*step(.03,f)))*zone*vec2(gate,1.);}`;
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: u,
      vertexShader: `out vec3 vP;out vec2 vS;uniform vec3 uCam;${NOISE}${COMMON}
        void main(){vec2 w=position.xz+uCam.xz;float d=length(position.xz);vec2 s=shore(w);float amp=(1.-s.y*.93)*mix(.35,1.,smoothstep(0.,250.,-s.x));vec3 q=vec3(0);
          float h=0.;if(d<9000.){h+=textureLod(a0,w/TL.x,max(0.,log2(d/220.))).x;if(d<1500.)h+=textureLod(a1,w/TL.y,max(0.,log2(d/40.))).x;if(d<120.)h+=textureLod(a2,w/TL.z,max(0.,log2(d/6.))).x;}
          h*=amp*(1.-smoothstep(700.,4500.,d));if(d<2500.)h+=surf(w,s.x,s.y).x*1.5;vP=vec3(w.x,h,w.y);vS=s;vec4 wp=vec4(w.x,h-dot(w,w)/${(2 * R_EFF).toExponential(6)},w.y,1.);gl_Position=projectionMatrix*viewMatrix*wp;}`,
      fragmentShader: `layout(location=0) out highp vec4 o;in vec3 vP;in vec2 vS;uniform vec3 uCam,uSunDir,uSunCol,uSkyIrr;uniform samplerCube tCube;uniform vec4 uLamp;uniform float uNight;${NOISE}${COMMON}
        const float PI=3.14159265;
        void main(){vec2 w=vP.xz;vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 sh=shore(w);if(sh.x>26.)discard;float calm=sh.y,amp=(1.-calm*.86)*mix(.5,1.,smoothstep(0.,250.,-sh.x));
          // 二つの回転・縮尺でタイル感を崩す
          vec2 r2=mat2(.83,.557,-.557,.83)*w*.713;
          vec4 A0=texture(a0,w/TL.x),A1=texture(a1,w/TL.y),A2=texture(a2,w/TL.z),A3=texture(a1,r2/TL.y+.37),A4=texture(a0,r2/TL.x/2.3+.21);
          vec4 B0=texture(b0,w/TL.x),B1=texture(b1,w/TL.y),B2=texture(b2,w/TL.z),B3=texture(b1,r2/TL.y+.37);
          float gust=mix(.62,1.25,smoothstep(.3,.7,fbm(w*.0011+uTime*.004)));
          // 遠方では波を法線から傾斜分散へ移す(タイル周期の縞を防ぐ)
          vec3 fd=1.-smoothstep(vec3(3000.,500.,70.),vec3(16000.,3500.,420.),vec3(dist));vec2 M0=textureLod(b0,vec2(.5),9.).xy,M1=textureLod(b1,vec2(.5),9.).xy,M2=textureLod(b2,vec2(.5),9.).xy;
          vec2 s=(A0.yz+A4.yz*.35)*amp*fd.x+(A1.yz*.75+transpose(mat2(.83,.557,-.557,.83))*A3.yz*.5)*amp*gust*fd.y+A2.yz*gust*mix(1.,.55,calm)*fd.z;
          vec2 var=mix(M0,max(B0.xy-A0.yz*A0.yz,0.),fd.x)*amp*amp+mix(M1,max(B1.xy-A1.yz*A1.yz,0.),fd.y)*.8*amp*amp*gust+mix(M2,max(B2.xy-A2.yz*A2.yz,0.),fd.z)*gust*gust*mix(1.,.3,calm)+.0011;
          vec2 sf=surf(w,sh.x,calm);
          vec3 N=normalize(vec3(-s.x,1.,-s.y));float nv=dot(N,V);if(nv<.02)N=normalize(N+V*(.02-nv));nv=max(dot(N,V),.02);
          float sv=sqrt(var.x+var.y);
          // 荒れた海面の平均フレネル(Bruneton 2010)
          float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sv))/(1.+22.7*pow(sv,1.5));
          vec3 R=reflect(-V,N);R.y=abs(R.y)+sv*.18;R=normalize(R);
          vec3 sky=textureLod(tCube,R,clamp(1.+sv*11.,0.,5.)).rgb;
          // 太陽の鏡面: 傾き分布(ガウス)をマイクロファセットとして評価 → 揺らめくサンロード
          vec3 H=normalize(V+uSunDir);vec3 spec=vec3(0);if(H.y>0.&&uSunDir.y>-.012){vec2 z=-H.xz/H.y-(-0.)-s;vec2 v2=var+vec2(6e-5);float D=exp(-.5*(z.x*z.x/v2.x+z.y*z.y/v2.y))/(2.*PI*sqrt(v2.x*v2.y))/pow(H.y,4.);
            float Fh=.02+.98*pow(1.-max(dot(V,H),0.),5.);float vis=1./max(4.*max(nv,.06),1e-3);spec=uSunCol*min(D*Fh*vis,900.);}
          // 水中散乱光: 沖の群青→沿岸の青緑→砂を巻く浅瀬
          float s0=-sh.x;vec3 rb=mix(vec3(.030,.052,.042),vec3(.0065,.024,.030),smoothstep(20.,520.,s0+fbm(w*.004)*220.));rb=mix(rb,vec3(.0024,.0105,.0215),smoothstep(300.,3200.,s0+fbm(w*.0006)*900.));rb=mix(rb,vec3(.006,.017,.016),calm);
          vec3 E=uSunCol*max(uSunDir.y,0.)*.95+uSkyIrr;vec3 body=rb*E/PI*3.2;
          float crest=clamp(vP.y*.5+.4,0.,1.6);body+=vec3(.004,.021,.018)*uSunCol*pow(max(dot(-V.xz,uSunDir.xz),0.),3.)*crest*.10*(1.-calm);
          // 泡: 沖の白波(ヤコビアン) + 砕波帯
          float jac=A0.w*.5+A1.w*.5+(A3.w-1.)*.35;float nz=fbm(w*.55+uTime*.05)*.6+vn(w*2.7-uTime*.15)*.4;
          float wc=smoothstep(.885,.80,jac)*smoothstep(.35,.62,nz)*(1.-calm)*gust;float far=smoothstep(1500.,7000.,dist);wc=mix(wc,.006,far);
          float lace=smoothstep(.62-.55*sf.y,.98-.5*sf.y,nz*.55+vn(w*.9)*.25+vn(w*6.)*.2+.12);float fo=clamp(sf.y*1.05,0.,1.)*mix(lace,.55,smoothstep(900.,4000.,dist));
          float wash=smoothstep(26.,4.,s0+8.*sin(uTime*.42+vn(w*.018)*7.)+vn(w*.05)*10.)*(1.-calm);fo=max(fo,wash*mix(lace*.8+.25,.6,smoothstep(400.,1500.,dist))*.9);
          float foam=clamp(max(wc,fo),0.,.96);vec3 fc=vec3(.66,.69,.70)*(uSunCol*max(dot(normalize(N+vec3(0,.6,0)),uSunDir),0.)*.9+uSkyIrr)/PI;
          vec3 c=mix(body*(1.-F)+sky*F+spec*(1.-foam),fc,foam);
          // 灯台の灯火・港の灯りの海面反射
          vec3 Lp=uLamp.xyz-vP;float ld=length(Lp);vec3 hl=normalize(Lp/ld+V);vec2 zz=-hl.xz/hl.y-s;c+=vec3(1.,.96,.88)*uLamp.w*exp(-.5*dot(zz*zz,1./(var+.004)))/(6.28*(sv*sv+.004))*F/(ld*ld*.25+1.);
          // 汀線: 濡れ砂へ薄く
          o=vec4(max(c,0.),1.-(calm*.5+.2)*(1.-foam));}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.name = 'ocean'; this.mesh.renderOrder = 5;
  }
  update() { this.rts.forEach((t, i) => draw(this.r, this.mats[i], t)); this.r.setRenderTarget(null); }
}
