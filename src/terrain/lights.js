// 夜景の発光点群。光度[cd]→画素輝度へエネルギー保存で変換
import * as THREE from 'three';
import { U } from '../core/shared.js';
import { H, MID, FAR, curveDrop } from '../core/height.js';
import { groundY } from './ground.js';
import { bin, rng } from './data.js';
const C = [[1, .92, .80], [1, .52, .17], [1, .38, .05], [.46, 1, .76], [1, .08, .03], [.08, 1, .45], [.78, .92, 1], [1, .05, .02], [.05, 1, .35], [1, .95, .85]];
const hFar = (x, z) => { const { na, nr, r0, r1 } = FAR, a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360 * (na / 360), j = Math.min(Math.log(Math.max(Math.hypot(x, z), r0) / r0) / Math.log(r1 / r0) * (nr - 1), nr - 2), i = a | 0; return Math.max(H.far[(j | 0) * na + i % na], H.far[((j | 0) + 1) * na + (i + 1) % na], 1); };
export async function createLights(T, extra) {
  const d = T.data.lights ? await bin('terrain_lights.bin', Float32Array) : new Float32Array(0), dim = T.lights.farDim, n = d.length / 5, N = n + extra.length, P = new Float32Array(N * 3), A = new Float32Array(N * 4), R = rng(3);
  for (let i = 0; i < N; i++) {
    let x, y, z, I, t; if (i < n) { [x, z, y, I, t] = d.subarray(i * 5, i * 5 + 5); const mid = Math.abs(x - MID.cx) < MID.size / 2 - 14 && Math.abs(z - MID.cz) < MID.size / 2 - 14; y += (mid || !FAR ? groundY(x, z) : hFar(x, z)); if (x * x + z * z > 9e6) y -= curveDrop(x, z); } else [x, y, z, I, t] = extra[i - n];
    if (dim && x * x + z * z > dim.r2 && t < 7) I *= dim.k;
    P.set([x, y, z], i * 3); A.set([...C[t], (t === 7 || t === 8 ? -1 : 1) * I * .001], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(A, 4)); g.computeBoundingSphere();
  const u = { uTime: U.uTime, uNight: U.uNight, uH: { value: 1080 }, uK: { value: .000015 }, uGain: { value: 5 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: /* glsl */`#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aC;uniform float uTime,uNight,uH,uK;varying vec3 vC;
void main(){ vec4 mv=modelViewMatrix*vec4(position,1.);float d=length(mv.xyz);mv.xyz*=1.-min(1.2,d*.02)/d;gl_Position=projectionMatrix*mv;
 float ph=fract(sin(dot(position.xz,vec2(12.9898,78.233)))*43758.5453),pxA=2./(uH*projectionMatrix[1][1]);
 float px=clamp(.32/(d*pxA),1.25,uH*.03);gl_PointSize=px*2.2;float r=px*d*pxA; // 実半径[m]
 float I=abs(aC.w);if(aC.w<0.)I*=step(.5,fract(uTime/3.+ph));
 float sc=min(d/22000.,1.);float tw=1.+sc*.42*(sin(uTime*(7.+9.*ph)+ph*60.)*.5+sin(uTime*(17.+13.*ph)+ph*170.)*.5);
 float on=smoothstep(ph*.7,ph*.7+.3,uNight);
 vC=aC.rgb*I/(1.05*r*r)*exp(-d*uK*mix(vec3(.7,.95,1.35),vec3(1.),.35))*on*tw; if(on<=0.)gl_Position=vec4(2.,2.,2.,1.);
 #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uGain;varying vec3 vC;void main(){
#include <logdepthbuf_fragment>
 vec2 p=(gl_PointCoord-.5)*2.;float a=exp(-dot(p,p)*3.6)-.027;if(a<=0.)discard;gl_FragColor=vec4(vC*a*uGain,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const o = new THREE.Points(g, m); o.name = 'cityLights'; o.renderOrder = 5; const v = new THREE.Vector2();
  o.onBeforeRender = r => { const t = r.getRenderTarget(); u.uH.value = t ? t.height : r.getDrawingBufferSize(v).y; m.uniformsNeedUpdate = true; };
  return { points: o, update(s) { o.visible = U.uNight.value > .001; u.uK.value = 3 / Math.max(s.vis || 200, 3) / 1000; } };
}
