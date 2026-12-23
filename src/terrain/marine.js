// 港と海岸の部品: 船・車・消波ブロックと、頂点色の部材(場所の座標は持たない)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from '../core/shared.js';
export const col = (g, c, t = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n).fill(t); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aT', new THREE.BufferAttribute(b, 1)); return g; };
export const box = (w, h, d, x, y, z, c, t = 0, ry = 0) => col(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c, t);
export const rod = (a, b, r, c, n = 4) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r * .7, r, L, n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return col(g, c); };
export const W = [.68, .68, .66], DK = [.03, .035, .04], ST = [.33, .34, .34];
export function boat(L, kind) { // 船首=+X
  const w = L * .27, P = [], K = [], I = [], S = 9, free = L * .062 + .35;
  const st = i => { const u = i / (S - 1), x = -L / 2 + L * u, b = w / 2 * (u < .55 ? .9 + .1 * Math.sin(u / .55 * 1.57) : Math.pow(Math.max(0, 1 - ((u - .55) / .45) ** 2.1), .75)), sh = free * (1 + .15 * (1 - u) + 1.25 * Math.max(0, u - .5) ** 1.7 * 2.2); return { x, b, sh, u }; };
  const tri = [], push = (a, b, c, k, t) => { for (const v of [a, b, c]) { P.push(...v); K.push(...k, t); } };
  const quad = (a, b, c, d, k, t = 0) => { push(a, b, c, k, t); push(a, c, d, k, t); };
  for (let i = 0; i < S - 1; i++) { const A = st(i), B = st(i + 1); for (const s of [1, -1]) {
    const q = (o, f, y) => [o.x + (y > 0 ? .06 * L * Math.max(0, o.u - .7) * y : 0), y, o.b * f * s], r = (a, b, c, d, k, t) => s > 0 ? quad(a, b, c, d, k, t) : quad(b, a, d, c, k, t);
    r(q(A, .72, -.35), q(B, .72, -.35), q(B, .9, .12), q(A, .9, .12), [.20, .05, .035]);
    r(q(A, .9, .12), q(B, .9, .12), q(B, .98, B.sh * .62), q(A, .98, A.sh * .62), W);
    r(q(A, .98, A.sh * .62), q(B, .98, B.sh * .62), q(B, 1, B.sh), q(A, 1, A.sh), [.9, .9, .9], 1);
    r(q(A, 1, A.sh), q(B, 1, B.sh), q(B, .9, B.sh), q(A, .9, A.sh), W);
    r(q(A, .9, A.sh), q(B, .9, B.sh), q(B, .88, B.sh * .55), q(A, .88, A.sh * .55), [.4, .47, .48]);
    r(q(A, .88, A.sh * .55), q(B, .88, B.sh * .55), [B.x, B.sh * .55, 0], [A.x, A.sh * .55, 0], [.62, .72, .74], .85);
  } } { const A = st(0); quad([A.x, -.3, -A.b * .72], [A.x, -.3, A.b * .72], [A.x, A.sh, A.b], [A.x, A.sh, -A.b], W); }
  const h = new THREE.BufferGeometry(), n = P.length / 3, c = new Float32Array(n * 3), t = new Float32Array(n); for (let i = 0; i < n; i++) { c.set(K.slice(i * 4, i * 4 + 3), i * 3); t[i] = K[i * 4 + 3]; }
  h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('color', new THREE.BufferAttribute(c, 3)); h.setAttribute('aT', new THREE.BufferAttribute(t, 1)); h.computeVertexNormals();
  const G = [h], dk = free * .55, hx = kind === 0 ? -L * .22 : kind === 1 ? -L * .12 : -L * .05, hl = L * (.2 + .04 * kind), hw = w * .56, hh = 1.75 + kind * .22;
  G.push(box(hl, hh, hw, hx, dk + hh / 2, 0, W), box(hl * 1.015, .52, hw * 1.02, hx, dk + hh * .72, 0, DK), box(hl * 1.18, .1, hw * 1.16, hx + .1, dk + hh + .05, 0, [.6, .62, .62]));
  if (kind) G.push(box(hl * .5, .9, hw * .7, hx + hl * .1, dk + hh + .55, 0, W), box(hl * .51, .36, hw * .71, hx + hl * .1, dk + hh + .65, 0, DK));
  const mh = dk + hh + 1.6 + L * .16; G.push(rod([hx - hl * .3, dk + hh, 0], [hx - hl * .3, mh, 0], .06, ST), rod([L * .24, dk, 0], [L * .22, mh * .86, 0], .055, ST), rod([-L * .42, dk, 0], [-L * .43, mh * .7, 0], .05, ST), rod([hx - hl * .3, mh * .93, 0], [L * .22, mh * .82, 0], .022, DK, 3), rod([hx - hl * .3, mh * .93, 0], [-L * .43, mh * .68, 0], .022, DK, 3), rod([L * .22, mh * .82, 0], [L * .5, free * 1.9, 0], .02, DK, 3));
  G.push(box(.9, .1, .22, hx, dk + hh + .75 + (kind ? .5 : 0), 0, W, 0, .5)); // レーダー
  if (kind) for (const s of [1, -1]) { for (let i = 0; i < 6; i++) G.push(col(new THREE.OctahedronGeometry(.17, 0).translate(hx - hl * .3 + (L * .52 + 0) * (i + .5) / 6 * .9, mh * .80, s * .42), [.72, .74, .72])); G.push(rod([hx, dk + 1.2, s * w * .4], [hx - L * .1, mh * .95, s * w * .85], .035, ST, 3)); }
  else G.push(rod([-L * .35, dk, .3], [-L * .5, dk + 2.6, .9], .03, ST, 3));
  G.push(box(L * .1, .5, w * .4, L * .1, dk + .25, 0, [.10, .22, .40]), box(L * .08, .45, w * .3, -L * .38, dk + .2, w * .1, [.45, .16, .05]), box(L * .06, .35, w * .25, L * .27, dk + .3, -w * .08, [.12, .34, .28]));
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) G.push(col(new THREE.OctahedronGeometry(.2, 0).translate(-L * .3 + i * L * .24, free * .55, s * w * .5), i % 2 ? [.6, .18, .04] : DK));
  return mergeGeometries(G);
}
export const tint = (mat, rock) => { mat.onBeforeCompile = s => {
  s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;uniform float uTime;').replace('#include <color_vertex>', '#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)\nvColor=vec4(1.);vColor.xyz=color.xyz*mix(vec3(1.),instanceColor.xyz,aT);\n#endif');
  if (rock) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float p=instanceMatrix[3].x*.7+instanceMatrix[3].z*1.3;float r=.018*sin(uTime*1.25+p)+.008*sin(uTime*2.1+p*2.);transformed.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*transformed.yz;transformed.y+=.05*sin(uTime*.9+p*1.7)+.012*sin(uTime*.8+p)*transformed.x; }');
}; mat.customProgramCacheKey = () => 'terrain-tint' + rock; return mat; };
export function car() { const g = [box(4.1, .62, 1.62, 0, .62, 0, [1, 1, 1], 1), box(2.5, .55, 1.44, -.25, 1.18, 0, DK), box(2.2, .06, 1.38, -.25, 1.47, 0, [1, 1, 1], 1), box(.05, .16, 1.3, 2.06, .72, 0, [.6, .6, .6]), box(.05, .14, 1.4, -2.06, .78, 0, [.3, .02, .02])]; for (const x of [1.3, -1.3]) for (const z of [.74, -.74]) g.push(col(new THREE.CylinderGeometry(.31, .31, .2, 8).rotateX(Math.PI / 2).translate(x, .31, z), [.02, .02, .02])); return mergeGeometries(g); }
export function tetrapod(n) { const g = [], r = 1.25; for (const v of [[0, 1, 0], [.943, -.333, 0], [-.471, -.333, .816], [-.471, -.333, -.816]]) { const c = new THREE.CylinderGeometry(.27, .47, r, n, 1, false).translate(0, r / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...v))); g.push(c.toNonIndexed()); } const m = mergeGeometries(g); m.deleteAttribute('uv'); // 根元の蓋を除去
  const p = m.attributes.position, o = [], no = []; for (let i = 0; i < p.count; i += 3) { let a = 0; for (let k = 0; k < 3; k++) a = Math.max(a, Math.hypot(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); if (a < .5) continue; for (let k = 0; k < 3; k++) { o.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); no.push(m.attributes.normal.getX(i + k), m.attributes.normal.getY(i + k), m.attributes.normal.getZ(i + k)); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); return q; }
