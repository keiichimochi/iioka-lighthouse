// RTIN(Martini法)による誤差制御・ひび割れなしの適応メッシュ
import * as THREE from 'three';
const cache = {};
function coords(n) { // n = 2^k+1
  if (cache[n]) return cache[n];
  const t = n - 1, N = t * t * 2 - 2, c = new Uint16Array(N * 4);
  for (let i = 0; i < N; i++) {
    let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0;
    if (id & 1) bx = by = cx = t; else ax = ay = cy = t;
    while ((id >>= 1) > 1) {
      const mx = (ax + bx) >> 1, my = (ay + by) >> 1;
      if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; }
      cx = mx; cy = my;
    }
    const k = i * 4; c[k] = ax; c[k + 1] = ay; c[k + 2] = bx; c[k + 3] = by;
  }
  return cache[n] = c;
}
export const freeCoords = () => { for (const k in cache) delete cache[k]; };
/**
 * g = { n, X,Y,Z:Float32Array(n*n) 頂点格子, err(i,j,k,e)=>重み付き誤差, max, keep(ka,kb,kc)=>bool, uv(i,j)=>[u,v], chunk(x,z)=>番号, chunks, skirt }
 * 返り値: 属性共有のチャンク別 BufferGeometry[]
 */
export function buildMesh(g) {
  const { n, X, Y, Z, max } = g, t = n - 1, N = t * t * 2 - 2, P = N - t * t, C = coords(n), E = new Float32Array(n * n);
  for (let i = N - 1; i >= 0; i--) {
    const k = i * 4, ax = C[k], ay = C[k + 1], bx = C[k + 2], by = C[k + 3], mx = (ax + bx) >> 1, my = (ay + by) >> 1, cx = mx + my - ay, cy = my + ax - mx, m = my * n + mx, a = ay * n + ax, b = by * n + bx;
    const e = g.err(mx, my, m, Math.abs((Y[a] + Y[b]) / 2 - Y[m]) + (g.dxz ? Math.abs((X[a] + X[b]) / 2 - X[m]) + Math.abs((Z[a] + Z[b]) / 2 - Z[m]) : 0));
    let v = Math.max(E[m], e);
    if (i < P) { const l = ((ay + cy) >> 1) * n + ((ax + cx) >> 1), r = ((by + cy) >> 1) * n + ((bx + cx) >> 1); v = Math.max(v, E[l], E[r]); }
    E[m] = v;
  }
  const id = new Int32Array(n * n).fill(-1), vk = [], idx = Array.from({ length: g.chunks || 1 }, () => []), sk = [];
  const V = k => { if (id[k] < 0) { id[k] = vk.length; vk.push(k); } return id[k]; };
  const border = (ax, ay, bx, by) => (ax === bx && (ax === 0 || ax === t)) || (ay === by && (ay === 0 || ay === t));
  const rec = (ax, ay, bx, by, cx, cy) => {
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * n + mx] > max) { rec(cx, cy, ax, ay, mx, my); rec(bx, by, cx, cy, mx, my); return; }
    const a = ay * n + ax, b = by * n + bx, c = cy * n + cx;
    if (g.keep && !g.keep(a, b, c)) return;
    const q = g.chunk ? g.chunk((X[a] + X[b] + X[c]) / 3, (Z[a] + Z[b] + Z[c]) / 3) : 0, o = idx[q];
    if (g.flip) o.push(V(a), V(c), V(b)); else o.push(V(a), V(b), V(c));
    if (g.skirt) for (const [px, py, qx, qy] of [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]]) if (border(px, py, qx, qy)) sk.push(q, py * n + px, qy * n + qx);
  };
  rec(0, 0, t, t, t, 0); rec(t, t, 0, 0, 0, t);
  const nb = vk.length, ns = sk.length / 3 * 2, pos = new Float32Array((nb + ns) * 3), nor = new Int16Array((nb + ns) * 3), uv = new Float32Array((nb + ns) * 2), ex = g.extra ? new Float32Array((nb + ns) * 2) : null;
  const put = (o, k, dy) => {
    const i = k % n, j = (k / n) | 0, l = i > 0 ? k - 1 : k, r = i < t ? k + 1 : k, u = j > 0 ? k - n : k, d = j < t ? k + n : k;
    const ax = X[r] - X[l], ay = Y[r] - Y[l], az = Z[r] - Z[l], bx = X[d] - X[u], by = Y[d] - Y[u], bz = Z[d] - Z[u];
    let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const s = (g.flip ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1);
    pos[o * 3] = X[k]; pos[o * 3 + 1] = Y[k] - dy; pos[o * 3 + 2] = Z[k]; nor[o * 3] = nx * s * 32767; nor[o * 3 + 1] = ny * s * 32767; nor[o * 3 + 2] = nz * s * 32767;
    const w = g.uv(i, j, k); uv[o * 2] = w[0]; uv[o * 2 + 1] = w[1]; if (ex) { ex[o * 2] = g.extra[k * 2]; ex[o * 2 + 1] = g.extra[k * 2 + 1]; }
  };
  for (let o = 0; o < nb; o++) put(o, vk[o], 0);
  let o = nb;
  for (let s = 0; s < sk.length; s += 3) { const a = sk[s + 1], b = sk[s + 2]; put(o, a, g.skirt); put(o + 1, b, g.skirt); idx[sk[s]].push(id[a], id[b], o, id[b], o + 1, o, id[a], o, id[b], id[b], o, o + 1); o += 2; }
  const ap = new THREE.BufferAttribute(pos, 3), an = new THREE.BufferAttribute(nor, 3, true), au = new THREE.BufferAttribute(uv, 2), ae = ex && new THREE.BufferAttribute(ex, 2);
  return idx.filter(q => q.length).map(q => {
    const G = new THREE.BufferGeometry(); G.setAttribute('position', ap); G.setAttribute('normal', an); G.setAttribute('uv', au); if (ae) G.setAttribute('aX', ae); G.setIndex(new THREE.BufferAttribute(nb + ns > 65535 ? new Uint32Array(q) : new Uint16Array(q), 1));
    const bb = new THREE.Box3(), v = new THREE.Vector3(); for (const k of q) bb.expandByPoint(v.set(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2])); G.boundingBox = bb; G.boundingSphere = bb.getBoundingSphere(new THREE.Sphere()); return G;
  });
}
