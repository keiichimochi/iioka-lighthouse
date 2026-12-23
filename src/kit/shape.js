// 建築用ジオメトリ小道具(場所に依存しない)。材質ごとに集めて最後に1メッシュへ統合する
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** メートル単位の箱投影UV */
export function boxUV(g) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array, n = p.length / 9, uv = new Float32Array(n * 6);
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
    const [a, b] = ny >= nx && ny >= nz ? [0, 2] : nx > nz ? [2, 1] : [0, 1];
    for (let k = 0; k < 3; k++) { uv[t * 6 + k * 2] = p[o + k * 3 + a]; uv[t * 6 + k * 2 + 1] = p[o + k * 3 + b]; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** 面取り箱 */
export function box(x0, x1, y0, y1, z0, z1, b = .008) {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2];
  b = Math.min(b, h[0] * .45, h[1] * .45, h[2] * .45);
  const P = [], N = [];
  // 頂点: 面軸aで外周、他軸はbだけ内側
  const q = (a, s) => { const v = [0, 1, 2].map(i => c[i] + s[i] * (i === a ? h[i] : h[i] - b)); return v; };
  const tri = (A, B, C, n) => {
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const d = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    P.push(...A, ...(d > 0 ? B : C), ...(d > 0 ? C : B)); N.push(...n, ...n, ...n);
  };
  const quad = (A, B, C, D, n) => { tri(A, B, C, n); tri(A, C, D, n); };
  for (let a = 0; a < 3; a++) {
    const i = (a + 1) % 3, j = (a + 2) % 3;
    for (const s of [-1, 1]) {
      const S = (u, v) => { const r = [0, 0, 0]; r[a] = s; r[i] = u; r[j] = v; return r; }, n = [0, 0, 0]; n[a] = s;
      quad(q(a, S(-1, -1)), q(a, S(1, -1)), q(a, S(1, 1)), q(a, S(-1, 1)), n);
    }
    for (const u of [-1, 1]) for (const v of [-1, 1]) { // 軸aに平行な稜線
      const S = w => { const r = [0, 0, 0]; r[a] = w; r[i] = u; r[j] = v; return r; }, n = [0, 0, 0]; n[i] = u * .7071; n[j] = v * .7071;
      quad(q(i, S(-1)), q(i, S(1)), q(j, S(1)), q(j, S(-1)), n);
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(q(0, [x, y, z]), q(1, [x, y, z]), q(2, [x, y, z]), [x * .577, y * .577, z * .577]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return boxUV(g);
}
const shapeOf = (pts, holes = []) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); return s; };
// 下辺に接する開口は穴でなく切り欠きにする(三角形分割の破綻防止)。pts[0]→pts[1]が下辺
function notch(pts, holes) { if (!holes?.length) return [pts, holes]; const y = pts[0][1], low = holes.filter(h => h[0][1] - y < .045 && Math.abs(pts[1][1] - y) < 1e-6 && pts[1][0] > pts[0][0]).sort((a, b) => a[0][0] - b[0][0]); if (!low.length) return [pts, holes]; const o = [pts[0]]; for (const h of low) o.push([h[0][0], y], ...h.slice(2).reverse(), [h[1][0], y]); return [[...o, ...pts.slice(1)], holes.filter(h => !low.includes(h))]; }
const ext = (pts, d, b, holes) => new THREE.ExtrudeGeometry(shapeOf(pts, holes), { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, steps: 1 }).translate(0, 0, b);
/** (x,y)断面を z0..z1 へ */
export const extZ = (pts, z0, z1, b = .008, holes) => { [pts, holes] = notch(pts, holes); return boxUV(ext(pts, z1 - z0, b, holes).translate(0, 0, z0)); };
/** (z,y)断面を x0..x1 へ */
export const extX = (pts, x0, x1, b = .008, holes) => { [pts, holes] = notch(pts, holes); return boxUV(ext(pts.map(p => [-p[0], p[1]]), x1 - x0, b, holes?.map(h => h.map(p => [-p[0], p[1]]))).rotateY(Math.PI / 2).translate(x0, 0, 0)); };
/** (x,z)平面形を y0..y1 へ */
export const extY = (pts, y0, y1, b = .008, holes) => boxUV(ext(pts.map(p => [p[0], -p[1]]), y1 - y0, b, holes?.map(h => h.map(p => [p[0], -p[1]]))).rotateX(-Math.PI / 2).translate(0, y0, 0));
export const rect = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
/** 開口つきの壁上端アーチ */
export const arch = (c, hw, y0, ys, rise, n = 16) => { const o = [[c - hw, y0], [c + hw, y0]]; for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; o.push([c + hw * Math.cos(t), ys + rise * Math.sin(t)]); } return o; };
export const pipe = (a, b, r = .02, n = 8, r2 = r) => {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length();
  return new THREE.CylinderGeometry(r2, r, L, n, 1).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(...a);
};
export const poly = (pts, r = .02, n = 8, close = false) => { const o = []; for (let i = 0; i < pts.length - (close ? 0 : 1); i++) o.push(pipe(pts[i], pts[(i + 1) % pts.length], r, n)); for (let i = close ? 0 : 1; i < pts.length - (close ? 0 : 1); i++) o.push(new THREE.SphereGeometry(r, n, 5).translate(...pts[i])); return o; };
export const tube = (pts, r = .02, seg = 24, n = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'catmullrom', .35), seg, r, n, closed);
/** 断面[r,y]を下→上→内 の順で。辺ごとに硬い稜線、UVはメートル */
export function lathe(pts, seg = 32, smooth = false) {
  const mk = q => { const g = new THREE.LatheGeometry(q.map(p => new THREE.Vector2(...p)), seg), uv = g.attributes.uv, m = q.length; let R = 0; for (const p of q) R = Math.max(R, p[0]); const L = [q[0][1]]; for (let i = 1; i < m; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.floor(i / m) / seg * 2 * Math.PI * R, L[i % m]); return g; };
  return smooth ? mk(pts) : mergeGeometries(pts.slice(1).map((p, i) => mk([pts[i], p])));
}
/** 平面輪郭loop [[x,z],..](反時計回り=上から見て) に沿う壁。u=周長 */
export function loopWall(pts, y0, y1, off0 = 0, off1 = 0, closed = true) {
  const n = pts.length, P = [], N = [], U = [], I = [], nr = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [-dz / l, dx / l]; });
  let u = 0; const slope = (off1 - off0) / (y1 - y0), m = closed ? n + 1 : n;
  for (let i = 0; i < m; i++) { const k = i % n, p = pts[k], q = nr[k], l = Math.hypot(1, slope); if (i) u += Math.hypot(p[0] - pts[k ? k - 1 : n - 1][0], p[1] - pts[k ? k - 1 : n - 1][1]);
    P.push(p[0] + q[0] * off0, y0, p[1] + q[1] * off0, p[0] + q[0] * off1, y1, p[1] + q[1] * off1); N.push(q[0] / l, -slope / l, q[1] / l, q[0] / l, -slope / l, q[1] / l); U.push(u, y0, u, y1);
    if (i < m - 1) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** 長円(上から見て外向き法線になる並び) */
export const stadium = (cx, cz, hs, r, n = 24) => { const o = []; for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + Math.PI * i / n; o.push([cx + hs + r * Math.cos(t), cz + r * Math.sin(t)]); } for (let i = 0; i <= n; i++) { const t = Math.PI / 2 + Math.PI * i / n; o.push([cx - hs + r * Math.cos(t), cz + r * Math.sin(t)]); } return o.reverse(); };
export const plane = (w, h, x, y, z, ry = 0, rx = 0) => new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z);

export class Batch {
  constructor() { this.m = new Map(); }
  add(mat, ...gs) { let a = this.m.get(mat); if (!a) this.m.set(mat, a = []); for (const g of gs.flat()) a.push(g.index ? g.toNonIndexed() : g); return this; }
  build(group) {
    let tris = 0; const cast = [];
    for (const [mat, gs] of this.m) {
      for (const g of gs) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      for (const g of gs) g.morphAttributes = {};
      const g = mergeGeometries(gs), me = new THREE.Mesh(g, mat), clear = mat.userData.clear; tris += g.attributes.position.count / 3;
      if (!clear && !mat.userData.noCast) cast.push(g); me.receiveShadow = !clear; if (clear) me.renderOrder = mat.userData.order || 5; me.name = mat.name; group.add(me);
    }
    // 影は1枚の統合メッシュだけが落とす(影パスのdraw callを1に)。本描画では何も書かない
    const sg = mergeGeometries(cast.map(g => { const q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); return q; })), sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sm.name = 'shadowProxy'; sm.castShadow = true; group.add(sm);
    return tris;
  }
}
