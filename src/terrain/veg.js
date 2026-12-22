// 樹木・低木・ススキ: 交差カード(植生アトラス)の InstancedMesh
import * as THREE from 'three';
import { U } from '../core/shared.js';
import { groundY } from './ground.js';
import { bin, tex, rng, dullSpec } from './data.js';
const cell = [[0, 0], [1, 0], [0, 1], [1, 1]], N = 512;
function card(kind, planes, tilt) { // 高さ1・幅wの交差面。法線は球状
  const w = [1.25, 1.05, 1.15, 1.2][kind], P = [], Nn = [], T = [], I = []; const e = .004;
  const quad = (c, cy, a, tl) => {
    const o = P.length / 3, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tl), st = Math.sin(tl);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const x = (u - .5) * w, y = (v - cy) * ct, d = (v - cy) * st, p = [x * ca + d * sa, y + cy, -x * sa + d * ca];
      P.push(...p); const n = [p[0] * 1.5, (p[1] - .3) * .95 + .42, p[2] * 1.5], l = Math.hypot(...n); Nn.push(n[0] / l, n[1] / l, n[2] / l);
      T.push((cell[kind][0] + e + u * (1 - 2 * e)) / 2, (cell[kind][1] + 1 - e - v * (1 - 2 * e)) / 2);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (let i = 0; i < planes; i++) quad(0, 0, i * Math.PI / planes, 0);
  for (let i = 0; i < tilt; i++) quad(0, .55, i * Math.PI * 2 / tilt + .5, .95);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
}
export async function createVeg() {
  const [d, map] = await Promise.all([bin('terrain_trees.bin'), tex('terrain_foliage.webp')]), group = new THREE.Group(), n = d.length / 4, R = rng(5); group.name = 'veg';
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .88, metalness: 0 });
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime; dullSpec(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;varying float vHt;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 q=instanceMatrix[3].xz;float sw=position.y*position.y*.045;vHt=position.y;transformed.xz+=sw*vec2(sin(uTime*1.7+q.x*.21+q.y*.13)+.4*sin(uTime*4.3+q.x),cos(uTime*1.3+q.y*.19)*.6); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHt;')
      .replace('#include <alphatest_fragment>', `{ float a=diffuseColor.a;vec2 tx=vMapUv*1024.;float lod=.5*log2(max(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx))),1.));a*=1.+lod*.28;if(a<.42)discard;diffuseColor.a=1.;diffuseColor.rgb*=mix(.26,.74,smoothstep(0.,.8,vHt)); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  mat.customProgramCacheKey = () => 'terrain-veg';
  // 区画: 0 敷地周り(影あり) 1 西斜面 2 北・東 3 港/市街 4 海岸林
  const B = {}; for (let i = 0; i < n; i++) { const x = d[i * 4] / 4, z = d[i * 4 + 1] / 4, k = d[i * 4 + 3], r = Math.hypot(x - 25, z + 20); if (x > -19 + Math.min(0, z + 40) * .15 && x < 109 && z < 13 && z > -92 && !(x > 32 && z < -58)) continue; const q = r < 95 ? 0 : r > 760 ? (x < -1100 && k === 1 ? 4 : 3) : x < 10 ? 1 : 2; (B[q + '_' + k] ||= []).push(i); }
  const m = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  for (const key in B) {
    const [q, k] = key.split('_').map(Number), L = B[key], im = new THREE.InstancedMesh(card(k, q < 2 ? 3 : 2, q < 3 && k !== 2 ? 3 : (q < 3 ? 0 : 2)), mat, L.length);
    L.forEach((i, j) => { const x = d[i * 4] / 4, z = d[i * 4 + 1] / 4, h = d[i * 4 + 2] / 100, w = h * (k === 1 ? .95 : k === 2 ? 1.15 : 1.35) * (.85 + R() * .5); P.set(x, groundY(x, z) - h * (k === 2 ? .15 : .07), z); Q.setFromAxisAngle(Y, R() * 6.283); S.set(w * (R() < .5 ? -1 : 1), h, w); im.setMatrixAt(j, m.compose(P, Q, S)); const t = R(); im.setColorAt(j, k === 0 ? C.setRGB(.72 + t * .55, .74 + t * .25, .62 + R() * .3) : C.setRGB(.70 + t * .35, .70 + t * .3, .66 + t * .28)); });
    im.castShadow = q === 0; im.receiveShadow = q === 0; im.computeBoundingSphere(); group.add(im);
  }
  return group;
}
