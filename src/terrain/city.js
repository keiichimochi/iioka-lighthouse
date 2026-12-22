// 市街地: 切妻/寄棟/陸屋根の家並み (InstancedMesh 1種, 形状は属性で変形)
import * as THREE from 'three';
import { U } from '../core/shared.js';
import { curveDrop } from '../core/height.js';
import { groundY } from './ground.js';
import { bin, rng, dullSpec } from './data.js';
export function houseGeo() { // aP: 0壁 1軒 2棟, 座標は±.5
  const P = [], K = [], Nn = [], I = [];
  const f = (vs, n) => { const o = P.length / 3; for (const v of vs) { P.push(v[0], v[1], v[2]); K.push(v[3]); Nn.push(...n); } for (let i = 2; i < vs.length; i++) I.push(o, o + i - 1, o + i); };
  const h = .5; // y:0=地面 1=軒
  f([[-h, 0, h, 0], [h, 0, h, 0], [h, 1, h, 0], [-h, 1, h, 0]], [0, 0, 1]); f([[h, 0, -h, 0], [-h, 0, -h, 0], [-h, 1, -h, 0], [h, 1, -h, 0]], [0, 0, -1]);
  f([[h, 0, h, 0], [h, 0, -h, 0], [h, 1, -h, 0], [h, 1, h, 0]], [1, 0, 0]); f([[-h, 0, -h, 0], [-h, 0, h, 0], [-h, 1, h, 0], [-h, 1, -h, 0]], [-1, 0, 0]);
  f([[-h, 1, h, 1], [h, 1, h, 1], [h, 1, 0, 2], [-h, 1, 0, 2]], [0, 1, 1]); f([[h, 1, -h, 1], [-h, 1, -h, 1], [-h, 1, 0, 2], [h, 1, 0, 2]], [0, 1, -1]);
  f([[h, 1, h, 1], [h, 1, -h, 1], [h, 1, 0, 2]], [1, 1, 0]); f([[-h, 1, -h, 1], [-h, 1, h, 1], [-h, 1, 0, 2]], [-1, 1, 0]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
}
export function cityMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: .8 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNight: U.uNight }); dullSpec(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aP;attribute vec4 aS;attribute vec4 aR;varying vec3 vL;varying vec3 vLn;varying float vK;varying vec4 vS,vR;`)
      .replace('#include <beginnormal_vertex>', `vec2 sc=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));float rise=aS.y,hip=aS.w;vec3 objectNormal=normal;
      if(aP>.5||normal.y>.5){ if(abs(normal.z)>.5)objectNormal=normalize(vec3(0.,sc.y*.5,sign(normal.z)*rise+1e-4)); else objectNormal=normalize(vec3(sign(normal.x)*rise+1e-4,hip*sc.x*.5+(hip<.01?0.:.0),0.)); if(rise<.01)objectNormal=vec3(0.,1.,0.);}
      vLn=objectNormal;objectNormal*=vec3(sc.x,1.,sc.y);`)
      .replace('#include <begin_vertex>', `vec3 transformed=position;float ov=aP>.5?1.+(rise>.01?.9:.15)/min(sc.x,sc.y):1.;transformed.xz*=ov;
      transformed.y=position.y*aS.x+(aP>1.5?rise:0.)-(aP>.5&&aP<1.5&&rise>.01?.12:0.);if(aP>1.5)transformed.x*=1.-hip;if(aP<.5&&position.y<.5)transformed.y-=2.5;
      vL=vec3(transformed.x*sc.x,transformed.y,transformed.z*sc.y);vK=aP>.5&&!(hip<.01&&abs(normal.x)>.5)?1.:0.;vS=aS;vR=aR;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight;varying vec3 vL;varying vec3 vLn;varying float vK;varying vec4 vS,vR;float h2(vec3 p){p=fract(p*vec3(.1031,.1130,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}vec3 gE=vec3(0.);`)
      .replace('#include <map_fragment>', `{ float sd=vS.z;vec3 c;
      if(vK>.5){ c=vR.rgb;float rp=abs(vLn.z)>.5?vL.x:vL.z;float px=fwidth(rp);c*=1.-.22*(1.-smoothstep(.1,.5,px))*step(.8,fract(rp/.303))*step(.01,vS.y);c*=.86+.28*h2(vec3(floor(vL.xz*.7),sd)); }
      else { float k=h2(vec3(sd,2.,7.));c=k<.42?vec3(.40,.365,.30):k<.62?vec3(.29,.235,.17):k<.74?vec3(.46,.45,.42):k<.9?vec3(.17,.12,.085):vec3(.25,.27,.28);c*=.82+.3*fract(sd*7.3);if(vR.w<.5)c=vec3(.44,.42,.375);{float a=abs(vLn.x)>.5?vL.z:vL.x;float t=h2(vec3(floor(a*2.3),sd,1.))*h2(vec3(floor(a*7.),sd,4.));c*=1.-.35*t*smoothstep(vS.x-3.5,vS.x,vL.y);}
        c*=.72+.28*smoothstep(0.,1.6,vL.y);
        float u=abs(vLn.x)>.5?vL.z:vL.x;float bay=2.7+fract(sd*3.1)*.9,fl=2.85;vec2 g=vec2(u/bay+fract(sd*5.7),vL.y/fl);vec2 id=floor(g),f=fract(g);float px=max(fwidth(g.x),fwidth(g.y));
        float r=h2(vec3(id,sd+floor(vLn.x*2.+vLn.z*5.)));float ww=.13+.17*fract(r*9.);float w=smoothstep(ww+.03,ww,abs(f.x-.5))*smoothstep(.22,.25,abs(f.y-.58)-.0+.0*r);w=smoothstep(ww+.03+px*.5,ww-px*.5,abs(f.x-.5))*smoothstep(.20+px*.5,.17-px*.5,abs(f.y-.56-.06*step(.5,fract(r*5.))))*step(.42,r)*step(0.,vL.y)*step(vL.y,vS.x-.3);
        w=mix(w,.13,smoothstep(.45,1.3,px));c=mix(c,vec3(.045,.05,.055),w);
        float on=step(.66,h2(vec3(id*1.7,sd+3.)))*step(.35,fract(sd*11.7));on=mix(on,.22,smoothstep(.45,1.3,px));vec3 lc=mix(vec3(1.,.62,.30),vec3(.85,.95,1.),step(.72,fract(r*17.)));gE=lc*w*on*uNight*.05*(.4+r); }
      diffuseColor.rgb=c*(1.-.5*uNight); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.85,.5+.3*fract(vS.z*3.7),vK);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;');
  };
  mat.customProgramCacheKey = () => 'terrain-city'; return mat;
}
/** 1棟: {x,z,w,d,rot,h軒高,rise,hip,color[3],y?} */
export function houses(list, mat, base) {
  const g = base.clone(), n = list.length, S = new Float32Array(n * 4), R = new Float32Array(n * 4), im = new THREE.InstancedMesh(g, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), rd = rng(n + 3);
  list.forEach((b, i) => { p.set(b.x, b.y ?? groundY(b.x, b.z) - curveDrop(b.x, b.z) * (b.x * b.x + b.z * b.z > 9e6 ? 1 : 0), b.z); q.setFromAxisAngle(Y, b.rot); s.set(b.w, 1, b.d); im.setMatrixAt(i, m.compose(p, q, s)); S.set([b.h, b.rise, b.seed ?? rd() * 97, b.hip], i * 4); R.set([...b.color, b.white ? 0 : 1], i * 4); });
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(R, 4)); im.computeBoundingSphere(); im.boundingSphere.radius += 15; return im;
}
export async function createCity() {
  const d = await bin('terrain_bld.bin'), n = d.length / 9, R = rng(11), B = {}, group = new THREE.Group(), mat = cityMaterial(), base = houseGeo(); group.name = 'city';
  const pal = [[.085, .09, .10], [.13, .135, .14], [.17, .10, .07], [.10, .13, .19], [.22, .225, .23], [.09, .14, .12], [.24, .14, .09]];
  for (let i = 0; i < n; i++) {
    const o = i * 9, x = d[o] / 4, z = d[o + 1] / 4, r = Math.hypot(x, z); let w = d[o + 2] / 10, dp = d[o + 3] / 10, rot = d[o + 4] / 1000; const fl = d[o + 5] / 10, a = w * dp; if (r > 4000 && a < 105) continue;
    if (w < dp) { [w, dp] = [dp, w]; rot += Math.PI / 2; }
    const big = a > 420, flat = big ? R() < .55 : R() < .07 || fl >= 3, h = fl >= 3 ? fl * 3.1 : big ? 4.2 + R() * 3.2 : fl > 1.7 ? 5.2 + R() * .8 : 3 + R() * .7;
    const c = [d[o + 6] / 2000, d[o + 7] / 2000, d[o + 8] / 2000], pc = pal[(R() * R() * 7) | 0], L = c[0] + c[1] + c[2] || .3, lit = Math.min(Math.max(L / 3 * .72, .045), .30), pl = (pc[0] + pc[1] + pc[2]) / 3, color = pc.map((v, k) => .55 * v / pl * lit + .45 * Math.min(c[k] * [.66, .62, .54][k], .34));
    const b = { x, z, w, d: dp, rot, h, rise: flat ? 0 : big ? dp * .14 : dp * (.23 + R() * .1), hip: flat || big ? 0 : R() < .38 ? Math.min(.75, dp / w * .85) : 0, color };
    const q = r > 3300 ? 4 + (x < -2000 ? 0 : 1) : x > -100 ? 3 : z < -900 ? 2 : x < -1100 ? 1 : 0; (B[q] ||= []).push(b);
  }
  for (const k in B) group.add(houses(B[k], mat, base));
  return { group, mat, base };
}
