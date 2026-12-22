// 飯岡漁港: 係留漁船・荷捌き所・倉庫・車・消波ブロック・灯標・護岸遊歩道
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from '../core/shared.js';
import { weather } from '../core/weathering.js';
import { groundY, sdAt } from './ground.js';
import { houses } from './city.js';
import { bin, json, rng } from './data.js';
const col = (g, c, t = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n).fill(t); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aT', new THREE.BufferAttribute(b, 1)); return g; };
const box = (w, h, d, x, y, z, c, t = 0, ry = 0) => col(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c, t);
const rod = (a, b, r, c, n = 4) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r * .7, r, L, n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return col(g, c); };
const W = [.68, .68, .66], DK = [.03, .035, .04], ST = [.33, .34, .34];
function boat(L, kind) { // 船首=+X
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
const tint = (mat, rock) => { mat.onBeforeCompile = s => {
  s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;uniform float uTime;').replace('#include <color_vertex>', '#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)\nvColor=vec4(1.);vColor.xyz=color.xyz*mix(vec3(1.),instanceColor.xyz,aT);\n#endif');
  if (rock) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float p=instanceMatrix[3].x*.7+instanceMatrix[3].z*1.3;float r=.018*sin(uTime*1.25+p)+.008*sin(uTime*2.1+p*2.);transformed.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*transformed.yz;transformed.y+=.05*sin(uTime*.9+p*1.7)+.012*sin(uTime*.8+p)*transformed.x; }');
}; mat.customProgramCacheKey = () => 'terrain-tint' + rock; return mat; };
function car() { const g = [box(4.1, .62, 1.62, 0, .62, 0, [1, 1, 1], 1), box(2.5, .55, 1.44, -.25, 1.18, 0, DK), box(2.2, .06, 1.38, -.25, 1.47, 0, [1, 1, 1], 1), box(.05, .16, 1.3, 2.06, .72, 0, [.6, .6, .6]), box(.05, .14, 1.4, -2.06, .78, 0, [.3, .02, .02])]; for (const x of [1.3, -1.3]) for (const z of [.74, -.74]) g.push(col(new THREE.CylinderGeometry(.31, .31, .2, 8).rotateX(Math.PI / 2).translate(x, .31, z), [.02, .02, .02])); return mergeGeometries(g); }
function tetrapod(n) { const g = [], r = 1.25; for (const v of [[0, 1, 0], [.943, -.333, 0], [-.471, -.333, .816], [-.471, -.333, -.816]]) { const c = new THREE.CylinderGeometry(.27, .47, r, n, 1, false).translate(0, r / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...v))); g.push(c.toNonIndexed()); } const m = mergeGeometries(g); m.deleteAttribute('uv'); // 根元の蓋を除去
  const p = m.attributes.position, o = [], no = []; for (let i = 0; i < p.count; i += 3) { let a = 0; for (let k = 0; k < 3; k++) a = Math.max(a, Math.hypot(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); if (a < .5) continue; for (let k = 0; k < 3; k++) { o.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); no.push(m.attributes.normal.getX(i + k), m.attributes.normal.getY(i + k), m.attributes.normal.getZ(i + k)); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); return q; }
export async function createHarbor(city) {
  const [B, T] = await Promise.all([json('terrain_boats.json'), bin('terrain_tetra.bin')]), group = new THREE.Group(), R = rng(21), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), C = new THREE.Color(); group.name = 'harbor';
  const paint = tint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, side: THREE.DoubleSide }), true);
  const Ls = [9, 12.5, 17], by = [[], [], []]; for (const b of B) by[b[3] < 10 ? 0 : b[3] < 14 ? 1 : 2].push(b);
  by.forEach((l, k) => { const im = new THREE.InstancedMesh(boat(Ls[k], k), paint, l.length); l.forEach((b, i) => { e.set(0, -b[2] + (k && R() < .5 ? Math.PI : 0), 0); s.setScalar(b[3] / Ls[k] * (.93 + R() * .12)); im.setMatrixAt(i, m.compose(p.set(b[0], .05, b[1]), q.setFromEuler(e), s)); const r = R(); im.setColorAt(i, b[5] || r < .28 ? C.setRGB(.05, .30, .20) : b[4] || r < .62 ? C.setRGB(.04, .14, .40) : r < .9 ? C.setRGB(.74, .76, .74) : C.setRGB(.55, .12, .08)); }); im.computeBoundingSphere(); im.boundingSphere.radius += 5; group.add(im); });
  // 車
  const cars = []; const row = (x, z, n, dx, dz, rot, pr = .8) => { for (let i = 0; i < n; i++) if (R() < pr) cars.push([x + dx * i + R() * .3, z + dz * i + R() * .3, rot + (R() - .5) * .07 + (R() < .5 ? Math.PI : 0)]); };
  row(-341, 6, 9, 3, .3, 1.5, .7); row(-339, 15, 9, 3, .3, 1.5, .8); row(-338, 27, 9, 3, .3, 1.5, .85); row(-337, 34, 8, 3, .3, 1.5, .6); row(-478, -182, 11, 1.7, 3, .5, .75); row(-462, -190, 11, 1.7, 3, .5, .7); row(-448, -176, 8, 1.7, 3, .5, .6); row(-207.5, -78, 9, .2, 4.8, 1.55, .8); row(-521, 52, 15, .1, 3.1, .02, .75); row(-162, 70, 4, 1.5, 7, 1.2, .8); row(-196, 118, 5, 4.5, -5, .7, .8); row(-405, -258, 12, 2.7, -1.5, 1.1, .7); row(-420, -248, 9, 2.7, -1.5, 1.1, .6);
  const ci = new THREE.InstancedMesh(car(), tint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .15 }), false), cars.length), pal = [[.7, .7, .69], [.7, .7, .69], [.42, .43, .44], [.03, .03, .035], [.10, .12, .18], [.35, .04, .03], [.55, .54, .48]];
  cars.forEach((c, i) => { ci.setMatrixAt(i, m.compose(p.set(c[0], groundY(c[0], c[1]) + .02, c[1]), q.setFromEuler(e.set(0, c[2], 0)), s.setScalar(1))); ci.setColorAt(i, C.setRGB(...pal[(R() * 7) | 0])); }); ci.computeBoundingSphere(); group.add(ci);
  // テトラポッド
  const conc = weather(new THREE.MeshStandardMaterial({ color: new THREE.Color(.185, .175, .155), roughness: .93, flatShading: true }), { grime: .8, streak: .3, moss: .25, wet: .5 }), tb = [[], [], []]; for (let i = 0; i < T.length; i += 4) tb[T[i + 3]].push([T[i] / 10, T[i + 1] / 10, T[i + 2] / 100]);
  tb.forEach((l, k) => { const im = new THREE.InstancedMesh(tetrapod([6, 4, 3][k]), conc, l.length); l.forEach((t, i) => { const f = [1.12, 1.25, 2.1][k]; q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)); im.setMatrixAt(i, m.compose(p.set(t[0], Math.max(groundY(t[0], t[1]), -1.2) + .45 * f + t[2], t[1]), q, s.setScalar(f * (.94 + R() * .12)))); }); im.computeBoundingSphere(); group.add(im); });
  // 崖下の護岸遊歩道: 汀線に沿う帯+波返し
  { const P = [], I = []; let pz = null, n = 0; for (let x = 18; x <= 505; x += 3) { let z = 110; while (z > -60 && sdAt('near', x, z) < 11) z -= .5; pz = pz === null ? z : pz + (z - pz) * .35; const Y = 3.3, prof = [[.3, -2.5], [.3, Y + .75], [0, Y + .75], [-.15, Y], [-4.4, Y - .02], [-4.6, -.5]]; for (const [dz, y] of prof) P.push(x, y, pz + dz); if (n) for (let k = 0; k < 5; k++) { const a = (n - 1) * 6 + k, b = n * 6 + k; I.push(a, b, a + 1, b, b + 1, a + 1); } n++; }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); const w = new THREE.Mesh(g, weather(new THREE.MeshStandardMaterial({ color: new THREE.Color(.38, .365, .33), roughness: .9, side: THREE.DoubleSide }), { grime: .5, streak: .6, crack: .5, wet: .6 })); group.add(w); }
  // 建物: 荷捌き所(白屋根・開放), 3階建て事務所, 倉庫群
  const F = 2.05, Gs = [], wall = [.42, .41, .38], b2 = (w, h, d, x, y, z, c, ry = 0) => Gs.push(box(w, h, d, x, y, z, c, 0, ry));
  b2(20, .5, 37, -559, F + 7, 104, [.66, .67, .66]); b2(20.2, 1.1, .25, -559, F + 6.6, 122.6, [.5, .52, .54]); b2(.25, 1.1, 37, -549, F + 6.6, 104, [.5, .52, .54]); b2(.25, 1.1, 37, -569, F + 6.6, 104, [.5, .52, .54]); for (let i = 0; i < 7; i++) for (const x of [-568, -550]) b2(.45, 6.6, .45, x, F + 3.3, 87 + i * 5.7, [.40, .40, .38]); b2(6, 3, 30, -564, F + 1.5, 104, [.33, .33, .31]); for (let i = 0; i < 14; i++) b2(1.2, .7 + (i % 3) * .5, 1.2, -555 + (i % 2) * 2.4, F + .5, 90 + i * 2, i % 3 ? [.08, .2, .42] : [.5, .36, .08]);
  b2(16, 10.8, 18, -558, F + 5.4, 75.5, wall); b2(5, 2.6, 5, -561, F + 12.1, 71, wall); for (let f = 0; f < 3; f++) { b2(16.08, 1.35, 15.5, -558, F + 2.1 + f * 3.5, 75.5, [.05, .06, .065]); b2(13.5, 1.35, 18.08, -558, F + 2.1 + f * 3.5, 75.5, [.05, .06, .065]); for (let i = 0; i < 6; i++) { b2(16.2, 1.5, .4, -558, F + 2.1 + f * 3.5, 68.5 + i * 2.8, wall); b2(.4, 1.5, 18.2, -564 + i * 2.4, F + 2.1 + f * 3.5, 75.5, wall); } }
  const g = mergeGeometries(Gs), bm = weather(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { streak: .7, grime: .5, rust: .12 }); const mm = new THREE.Mesh(g, bm); group.add(mm);
  const HS = [[-334, -247.6, 66, 6.5, -.972, 3.8, .7, 0, [.34, .34, .33]], [-289, -175, 17, 14, -.97, 6.5, .9, 0, [.3, .3, .3]], [-279, -160, 12, 9, -.97, 4, .8, 0, [.12, .12, .13]], [-421, -36, 13, 10, .1, 5.4, 2.2, .3, [.10, .11, .12]], [-147, 5, 17, 9, .35, 5.2, 2.4, 0, [.055, .055, .06]], [-140, 11, 12, 8, 1.92, 4.6, 2, 0, [.06, .06, .065]], [-110, 40, 8, 7, .3, 3.2, 1.3, 0, [.38, .10, .06]], [-446, -248, 12, 9, .55, 5.4, 2, 0, [.09, .09, .1]], [-428, -262, 14, 9, .55, 4, 1.6, 0, [.13, .13, .14]], [-398, -286, 12, 10, .55, 6, 0, 0, [.4, .4, .38]], [-343, -315, 20, 9, .55, 4.5, 1.4, 0, [.12, .13, .14]], [-745, 62, 9, 7, 0, 3.4, .8, 0, [.3, .3, .3]], [119.6, -18.4, 27, 6.6, -1.27, 3.7, 1.3, 0, [.22, .23, .25]], [139.8, -13.5, 27, 6.2, .336, 3.7, 1.25, 0, [.21, .22, .24]], [151.7, -26, 24, 7.6, -.664, 3.9, 1.5, 0, [.22, .23, .25]], [108, -100, 11, 8, .2, 4, 1.2, 0, [.08, .22, .15]]].map(v => ({ x: v[0], z: v[1], w: v[2], d: v[3], rot: v[4], h: v[5], rise: v[6], hip: v[7], color: v[8], white: v[9] }));
  group.add(houses(HS, city.mat, city.base));
  // 灯標(赤/緑) と港湾灯の支柱
  const bc = []; const beacon = (x, z, c) => { const y = groundY(x, z); bc.push(col(new THREE.CylinderGeometry(.55, .75, 6, 12).translate(x, y + 3, z), c), col(new THREE.CylinderGeometry(1.1, 1.1, .18, 12).translate(x, y + 6.1, z), c), col(new THREE.CylinderGeometry(.35, .35, .9, 8).translate(x, y + 6.7, z), [.5, .5, .5])); return [x, y + 6.9, z]; };
  const r1 = beacon(-990, 1003, [.45, .05, .035]), g1 = beacon(-901, 415, [.62, .62, .6]), g2 = beacon(-975, 622, [.05, .30, .16]);
  for (const [x, z] of [[-206, -60], [-206, 0], [-206, 60], [-250, -150], [-335, -240], [-455, -170], [-395, -60], [-310, -18], [-285, 20], [-340, 48], [-460, 44], [-560, 42], [-570, 140], [-660, 60], [-790, 50]]) { const y = groundY(x, z); bc.push(rod([x, y, z], [x, y + 9, z], .1, [.3, .31, .31], 5), box(1.1, .14, .35, x + .4, y + 9, z, [.4, .4, .4])); }
  group.add(new THREE.Mesh(mergeGeometries(bc), bm));
  return { group, lights: [[...r1, 900, 7], [...g1, 700, 8], [...g2, 500, 8]] };
}
