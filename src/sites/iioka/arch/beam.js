// 固定レンズの水平光面。レイ上の散乱積分 ∫I/r² ds を等角変換で閉形式に解く（面内にカメラが入っても有限）
import * as THREE from 'three';
import { U, NOISE } from '../../../core/shared.js';
export function makeBeam(pos, amp) {
  const R = 400, H = 22, g = new THREE.CylinderGeometry(R, R, H * 2, 48, 1), m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, toneMapped: true,
    uniforms: { uTime: U.uTime, uAmp: amp, uL: { value: pos } },
    vertexShader: `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */`uniform float uTime,uAmp;uniform vec3 uL;uniform mat4 projectionMatrix;varying vec3 vP;${NOISE}
float erfa(float x){float t=1./(1.+.47047*abs(x));return sign(x)*(1.-(((.7478556*t-.0958798)*t+.3480242)*t)*exp(-min(x*x,60.)));}
void main(){
  vec3 o=cameraPosition-uL,d=normalize(vP-cameraPosition); float tm=-dot(o,d); vec3 a=o+d*tm; float D=max(length(a),.02); a/=D;
  // 円筒(半径R)内の区間
  vec2 dh=d.xz; float A=max(dot(dh,dh),1e-6),B2=dot(o.xz,dh),C=dot(o.xz,o.xz)-${(R * R).toFixed(1)},disc=B2*B2-A*C; if(disc<=0.)discard; float sq=sqrt(disc),t0=max((-B2-sq)/A,0.),t1=(-B2+sq)/A; if(t1<=t0)discard;
  float a0=atan((t0-tm)/D),a1=atan((t1-tm)/D);            // 等角パラメータ
  float th=.020,Rr=max(length(vec2(a.y,d.y)),1e-4),ac=atan(-a.y,d.y); ac-=3.14159265*floor(ac/3.14159265+.5); // 光面との交差角
  float I=0.; for(int k=-1;k<=1;k++){ float c=ac+float(k)*3.14159265; I+=erfa(Rr*(a1-c)/th)-erfa(Rr*(a0-c)/th); }
  I*=.8862*th/Rr; I=min(I,a1-a0);
  float wd=min(th/Rr,(a1-a0)*.5),c1=ac-3.14159265,c2=ac+3.14159265,cc=ac; float g0=max(max(a0-ac,ac-a1),0.),g1=max(max(a0-c1,c1-a1),0.),g2=max(max(a0-c2,c2-a1),0.); if(g1<g0&&g1<=g2)cc=c1;else if(g2<g0)cc=c2;
  float ah=clamp(cc,a0+wd,a1-wd),t=tm+D*tan(clamp(ah,-1.5705,1.5705)); t=clamp(t,t0+.4,max(t1,t0+.4)); vec3 p=o+d*t; float r=length(p.xz);
  float az=atan(p.z,p.x),sharp=smoothstep(th*.7,th*3.,Rr);
  float mul=1.; { float q=abs(fract((az-.39)/.7853982+.5)-.5)*.7853982; mul-=.55*(1.-smoothstep(.012,.05,q)); } mul*=.80+.4*vn(vec2(az*38.,3.))*vn(vec2(az*97.,9.))*2.; 
  vec3 w=p+uL-vec3(1.6,0.,.7)*uTime; float n=fbm3(w*vec3(.11,.16,.11)+vec3(0.,uTime*.03,0.)),n2=fbm3(w*.75);
  float tex=mix(1.,mul*(.35+1.5*n*n*2.+.45*(n2-.5)),.35+.65*sharp);
  float fade=smoothstep(${R.toFixed(1)},${(R * .35).toFixed(1)},r)*exp(-r/260.);
  float L=uAmp*I/max(D,.6)*max(tex,0.)*fade; L=L/(1.+L*2.5);
  vec4 q=projectionMatrix*viewMatrix*vec4(p+uL,1.); float z=q.z/q.w;
  #ifdef USE_REVERSED_DEPTH_BUFFER
  gl_FragDepth=clamp(z,0.,1.);
  #else
  gl_FragDepth=clamp(z*.5+.5,0.,1.);
  #endif
  gl_FragColor=vec4(L*vec3(1.,.95,.84),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const me = new THREE.Mesh(g, m); me.position.copy(pos); me.renderOrder = 8; me.frustumCulled = false; me.name = 'beam'; me.visible = false; return me;
}
