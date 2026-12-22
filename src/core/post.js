import * as THREE from 'three';
import { pass, draw, rt } from './fsq.js';
import { A, ATM } from './atmosphere.js';
import { U, NOISE } from './shared.js';
const DEPTH = /* glsl */`uniform highp sampler2D tD;uniform vec4 uP;uniform vec2 uZ;uniform mat4 uCW;uniform vec3 uCam;
float vz(float d){return uZ.y/(d+uZ.x);} // 正の視線深度
vec3 vpos(vec2 uv,float z){return vec3((uv*2.-1.)*uP.xy*z,-z);}
bool isSky(float d){return FAR(d);}`;
export class Post {
  constructor(r, w, h) {
    this.r = r; this.rev = r.capabilities.reversedDepthBuffer === true; const F = this.rev ? 'd<=1e-7' : 'd>=.9999999';
    this.k = { uP: { value: new THREE.Vector4() }, uZ: { value: new THREE.Vector2() }, uCW: { value: new THREE.Matrix4() }, tD: { value: null }, uCam: U.uCam };
    const D = DEPTH.replace('FAR(d)', F), k = this.k, V = v => ({ value: v }); this.expo = [rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })]; this.ei = 0;
    // SSGI: 半解像度。遮蔽(AO)と、周辺画素から届く1バウンスの色を同時に積分
    this.mGI = pass(`${D}uniform sampler2D tC;uniform float uFr;uniform vec2 uPx;
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){float d=texture(tD,vUv).r;if(isSky(d)){o=vec4(0,0,0,1);return;}float z=vz(d);if(z>220.){o=vec4(0,0,0,1);return;}
        vec3 P=vpos(vUv,z);vec2 e=uPx;float zl=vz(texture(tD,vUv-vec2(e.x,0)).r),zr=vz(texture(tD,vUv+vec2(e.x,0)).r),zb=vz(texture(tD,vUv-vec2(0,e.y)).r),zt=vz(texture(tD,vUv+vec2(0,e.y)).r);
        vec3 dx=abs(zl-z)<abs(zr-z)?P-vpos(vUv-vec2(e.x,0),zl):vpos(vUv+vec2(e.x,0),zr)-P,dy=abs(zb-z)<abs(zt-z)?P-vpos(vUv-vec2(0,e.y),zb):vpos(vUv+vec2(0,e.y),zt)-P;vec3 n=normalize(cross(dx,dy));
        float R=clamp(z*.12,.5,2.6);float rs=R/(z*uP.y*2.);float n0=ign(gl_FragCoord.xy);float occ=0.;vec3 gi=vec3(0);
        for(int i=0;i<18;i++){float a=(float(i)+n0)/18.;float th=float(i)*2.399963+n0*6.2831853;vec2 q=vUv+vec2(cos(th)*uP.y/uP.x,sin(th))*a*sqrt(a)*rs;if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1))))continue;
          float zz=vz(texture(tD,q).r);vec3 v=vpos(q,zz)-P;float l2=dot(v,v);float nd=max(0.,dot(n,v)/sqrt(l2+1e-5)-.06-.0015*z/ (sqrt(l2)+.02));float w=1./(1.+l2/(R*R)*3.);w*=smoothstep(R*2.2,R*.8,sqrt(l2));
          occ+=nd*w;gi+=min(textureLod(tC,q,2.).rgb,vec3(60.))*nd*w;}
        float f=smoothstep(220.,120.,z);o=vec4(gi/18.*1.6*f,mix(1.,clamp(1.-occ/18.*2.1,0.,1.),f));}`, { ...k, tC: V(null), uFr: V(0), uPx: V(new THREE.Vector2()) });
    this.mBl = pass(`${D}uniform sampler2D tC;uniform vec2 uDir;void main(){float z=vz(texture(tD,vUv).r);vec4 s=texture(tC,vUv);float w=1.;for(int i=-4;i<=4;i++){if(i==0)continue;vec2 q=vUv+uDir*float(i);float zz=vz(texture(tD,q).r);float k=exp(-abs(zz-z)/(z*.02+.02))*(1.-abs(float(i))/5.5);s+=texture(tC,q)*k;w+=k;}o=s/w;}`, { ...k, tC: V(null), uDir: V(new THREE.Vector2()) });
    // 合成: SSGI + 空気遠近(各画素を実距離まで大気積分)
    this.mC = pass(`${D}${ATM}uniform float uTime;uniform sampler2D tC,tG;uniform float uGI;uniform samplerCube tCube;
      float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y)-.5;}
      // SSR: 濡れた路面・静かな水面(HDRのα<1)で、空の映り込みを画面内の実景へ置き換える
      vec3 ssr(vec3 c,vec3 P,float wet){mat3 W=mat3(uCW);vec3 wp=W*P+uCam;bool sea=wp.y<2.2;vec3 nw=vec3(0,1,0);if(sea){vec2 q=wp.xz+uTime*vec2(.35,.2);nw.xz+=vec2(n2(q*.8)+n2(q*2.7),n2(q*.8+9.)+n2(q*2.7+5.))*.055;nw=normalize(nw);}
        vec3 n=transpose(W)*nw,v=normalize(P),r=reflect(v,n);float F=.02+.98*pow(1.-max(dot(-v,n),0.),5.);if(r.z>.35)return c;
        float mx=max(12.,-P.z*1.6),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),pt=0.;
        for(int i=0;i<30;i++){float t=(float(i)+.3+j*.7)/30.;t=mx*t*t;vec3 q=P+r*t;if(q.z>-.15)break;vec2 u=q.xy/(-q.z*uP.xy)*.5+.5;if(any(lessThan(u,vec2(.0)))||any(greaterThan(u,vec2(1.))))break;
          float d=texture(tD,u).r;if(!isSky(d)){float z=vz(d),e=-q.z-z;if(e>.02&&e<(t-pt)*1.3+.25+t*.05){float a=pt,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;q=P+r*m;u=q.xy/(-q.z*uP.xy)*.5+.5;if(-q.z>vz(texture(tD,u).r))b=m;else a=m;}
            vec3 h=textureLod(tC,u,sea?2.:.5).rgb;vec2 f=smoothstep(vec2(0.),vec2(.08),u)*smoothstep(vec2(0.),vec2(.08),1.-u);vec3 s=textureLod(tCube,W*r,0.).rgb;return max(c+F*wet*f.x*f.y*(min(h,vec3(200.))-s),c*.12);}}pt=t;}
        return c;}
      void main(){vec4 c4=texture(tC,vUv);vec3 c=c4.rgb;float d=texture(tD,vUv).r;if(!isSky(d)){float z=vz(d);vec3 P=vpos(vUv,z);float dist=length(P);
        if(c4.a<.97&&z<2500.)c=ssr(c,P,clamp(1.-c4.a,0.,1.));
        if(uGI>0.&&z<220.){vec4 g=texture(tG,vUv);float m=max(max(c.r,c.g),c.b);vec3 al=mix(vec3(.28),c/(m+1e-6)*.4,.6);c=c*mix(1.,g.a,.85)+g.rgb*al*uGI;}
        vec3 w=normalize(mat3(uCW)*P);float km=dist*1e-3;vec3 T;vec3 L=march(max(uCam.y,2.)*1e-3,w,km,km<1.5?3:(km<20.?7:20),T);c=c*T+L;}
        o=vec4(min(c,vec3(3e4)),1.);}`, { ...k, ...A, uSunDir: U.uSunDir, uTime: U.uTime, tC: V(null), tG: V(null), uGI: V(1) });
    this.mDn = pass(`uniform sampler2D tC;uniform vec2 uPx;uniform float uK;vec3 s(float x,float y){vec3 c=texture(tC,vUv+vec2(x,y)*uPx).rgb;return uK>0.?c/(1.+max(c.r,max(c.g,c.b))*uK):c;}
      void main(){vec3 a=s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);vec3 b=s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.);vec3 e=s(0.,-2.)+s(0.,2.)+s(-2.,0.)+s(2.,0.);vec3 c=a*.125+b*.03125+e*.0625+s(0.,0.)*.125;if(uK>0.)c=c/max(1.-max(c.r,max(c.g,c.b))*uK,.02);o=vec4(c,1);}`, { tC: V(null), uPx: V(new THREE.Vector2()), uK: V(0) });
    this.mUp = pass(`uniform sampler2D tC;uniform vec2 uPx;uniform float uW;void main(){vec3 c=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=texture(tC,vUv+vec2(i,j)*uPx).rgb*float((2-abs(i))*(2-abs(j)));o=vec4(c/16.*uW,1);}`, { tC: V(null), uPx: V(new THREE.Vector2()), uW: V(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // 自動露出: 中央重点の対数平均 + 高輝度の寄与
    this.mE = pass(`uniform sampler2D tC,tP;uniform float uDt,uSnap,uEv;void main(){float s=0.,w=0.,hi=0.;for(int i=0;i<16;i++)for(int j=0;j<12;j++){vec2 q=(vec2(i,j)+.5)/vec2(16.,12.);float k=exp(-dot(q-.5,q-.5)*5.);vec3 c=textureLod(tC,q,0.).rgb;float l=dot(c,vec3(.2126,.7152,.0722));s+=log2(max(l,2e-5))*k;hi+=min(l,400.)*k;w+=k;}
      float av=exp2(s/w),mx=hi/w;float m=mix(av,mx,.10);float key=.215*mix(.27,1.,smoothstep(-10.,-1.5,log2(m)));float t=log2(key/clamp(m,.0009,40.))+uEv;float p=texture(tP,vec2(.5)).r;float sp=t<p?2.6:1.1;o=vec4(uSnap>.5?t:p+(t-p)*(1.-exp(-uDt*sp)));}`, { tC: V(null), tP: V(null), uDt: V(0), uSnap: V(1), uEv: V(0) });
    this.mF = pass(`uniform sampler2D tC,tB,tE,tL;uniform float uTime,uTele,uAsp;uniform vec2 uSunUv;uniform float uFlare;${NOISE}
      vec3 agx(vec3 c){const mat3 M=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
        c=M*max(c,0.);c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
        float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.16));l=pow(max(l,0.),1.16);c=l+(c-l)*1.20;c=I*c;return clamp(c,0.,1.);}
      // 内部解像度→画面解像度: Catmull-Rom拡大 + 近傍で制限した鮮鋭化
      vec3 up(vec2 uv){vec2 sz=vec2(textureSize(tC,0)),p=uv*sz,b=floor(p-.5)+.5,f=p-b,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,t0=(b-1.)/sz,t1=(b+w2/w)/sz,t3=(b+2.)/sz;
        vec3 n=texture(tC,vec2(t1.x,t0.y)).rgb,l=texture(tC,vec2(t0.x,t1.y)).rgb,m=texture(tC,t1).rgb,r=texture(tC,vec2(t3.x,t1.y)).rgb,s=texture(tC,vec2(t1.x,t3.y)).rgb;
        float a=w.x*w0.y,d=w0.x*w.y,e=w.x*w.y,g=w3.x*w.y,h=w.x*w3.y;vec3 c=(n*a+l*d+m*e+r*g+s*h)/(a+d+e+g+h);vec3 lo=min(m,min(min(n,s),min(l,r))),hi=max(m,max(max(n,s),max(l,r)));c+=(c-(n+s+l+r)*.25)*.28;return clamp(c,lo,hi);}
      void main(){float ex=exp2(texture(tE,vec2(.5)).r);vec2 q=vUv-.5;float r2=dot(q*vec2(uAsp,1.),q*vec2(uAsp,1.));
        vec2 ca=q*r2*.0009;vec3 c=up(vUv);c.r+=texture(tC,vUv-ca).r-texture(tC,vUv).r;c.b+=texture(tC,vUv+ca).b-texture(tC,vUv).b;c=max(c,0.);
        vec3 b=texture(tB,vUv).rgb*.29;c=mix(c,b,.055);
        // レンズフレア: 明部のゴーストとハロー(ごく控えめ)
        vec2 g=1.-vUv,gv=(vec2(.5)-g);vec3 f=vec3(0);for(int i=1;i<5;i++){vec2 u=g+gv*float(i)*.41;float k=smoothstep(.62,.1,length(u-.5));vec3 s=texture(tL,u).rgb;f+=min(max(s-vec3(26.)/ex*.18,0.),vec3(40./ex))*k*mix(vec3(1.,.55,.3),vec3(.35,.7,1.),float(i)/4.);}
        c+=f*.00035;
        c*=ex;c*=1.-r2*.34;c=agx(c);
        float gr=h12(gl_FragCoord.xy+fract(uTime*7.13)*511.)-.5;float l=dot(c,vec3(.33));c+=gr*mix(.034,.010,smoothstep(0.,.55,l));
        o=vec4(c,1);}`, { tC: V(null), tB: V(null), tE: V(null), tL: V(null), uTime: U.uTime, uTele: V(0), uAsp: V(1), uSunUv: V(new THREE.Vector2()), uFlare: V(0) });
    this.gi = 1; this.snap = 3; this.resize(w, h);
  }
  resize(w, h) {
    this.w = w; this.h = h; [this.main, this.hdr, this.g1, this.g2, ...(this.b || [])].forEach(t => t?.dispose());
    const dt = new THREE.DepthTexture(w, h, THREE.FloatType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: dt, minFilter: THREE.LinearMipmapNearestFilter, generateMipmaps: true });
    this.hdr = rt(w, h); this.g1 = rt(w >> 1, h >> 1); this.g2 = rt(w >> 1, h >> 1); this.b = []; for (let i = 1; i < 8; i++) this.b.push(rt(Math.max(1, w >> i), Math.max(1, h >> i)));
  }
  render(scene, cam, dt) {
    const r = this.r, w = this.w, h = this.h, k = this.k; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const e = cam.projectionMatrix.elements; k.uP.value.set(1 / e[0], 1 / e[5]); k.tD.value = this.main.depthTexture; k.uCW.value.copy(cam.matrixWorld);
    if (this.rev) k.uZ.value.set(e[10], e[14]); // clip z∈[0,1]: d = (e10*z+e14)/-z
    else k.uZ.value.set((e[10] - 1) / 2, e[14] / 2);
    if (this.gi) {
      const g = this.mGI.uniforms; g.tC.value = this.main.texture; g.uPx.value.set(1 / w, 1 / h); draw(r, this.mGI, this.g1);
      const b = this.mBl.uniforms; b.tC.value = this.g1.texture; b.uDir.value.set(2 / w, 0); draw(r, this.mBl, this.g2); b.tC.value = this.g2.texture; b.uDir.value.set(0, 2 / h); draw(r, this.mBl, this.g1);
    }
    const c = this.mC.uniforms; c.tC.value = this.main.texture; c.tG.value = this.g1.texture; c.uGI.value = this.gi; draw(r, this.mC, this.hdr);
    let src = this.hdr; for (let i = 0; i < this.b.length; i++) { const u = this.mDn.uniforms; u.tC.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uK.value = 0; draw(r, this.mDn, this.b[i]); src = this.b[i]; }
    const E = this.mE.uniforms; E.tC.value = this.b[3].texture; E.tP.value = this.expo[this.ei].texture; E.uDt.value = dt; E.uSnap.value = this.snap > 0 ? 1 : 0; this.snap--; this.ei ^= 1; draw(r, this.mE, this.expo[this.ei]);
    for (let i = this.b.length - 1; i > 0; i--) { const u = this.mUp.uniforms, s = this.b[i]; u.tC.value = s.texture; u.uPx.value.set(1 / s.width, 1 / s.height); u.uW.value = .72; draw(r, this.mUp, this.b[i - 1]); }
    // 加重和の正規化は最終パスの係数で吸収(下で 1/Σw)
    const f = this.mF.uniforms; f.tC.value = this.hdr.texture; f.tB.value = this.b[0].texture; f.tL.value = this.b[2].texture; f.tE.value = this.expo[this.ei].texture; f.uAsp.value = w / h; draw(r, this.mF, null);
  }
}
