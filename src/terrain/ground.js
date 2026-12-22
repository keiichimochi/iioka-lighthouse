import * as THREE from 'three';
import { farSunlight } from '../core/atmosphere.js';
import { heightAt, H, FAR, FUJI, curveDrop } from '../core/height.js';
import { buildMesh, freeCoords } from './mesh.js';
import { groundMaterial } from './groundmat.js';
import { siteMasks } from './site.js';
import { LV, tex, bin, pixels, arrayTex, samp, sm, noise } from './data.js';
export const aux = {};
let hHarb, hEast, hFuji;
// 溜池(DEM欠測で0になる窪み)の水位
const POND = [[341, -429, 413, -345, 37.5], [165, -243, 265, -139, 44]];
const pond = (x, z, h) => { for (const p of POND) if (x > p[0] && x < p[2] && z > p[1] && z < p[3] && h < p[4]) return p[4]; return h; };
/** 岸壁・水域を含む地表高 (level = near|harb|mid) */
export function groundY(x, z) {
  const L = Math.abs(x) < 511 && Math.abs(z) < 511 ? 'near' : (x > -1791 && x < 255 && z > -895 && z < 1151 ? 'harb' : 'mid');
  return shape(L, x, z, L === 'near' ? pond(x, z, heightAt(x, z)) : L === 'harb' ? samp(hHarb, 512, LV.harb, x, z) * .01 : samp(H.mid, 1024, LV.mid, x, z));
}
export const sdAt = (L, x, z) => (samp(aux[L].d, aux[L].w, LV[L], x, z, 4) - 128) * LV[L].st;
const auxC = (L, x, z, c) => samp(aux[L].d, aux[L].w, LV[L], x, z, 4, c) / 255;
function shape(L, x, z, h, sd = sdAt(L, x, z)) {
  if (sd > 60 && L !== 'mid') return h;
  const q = auxC(L, x, z, 1);
  if (q > .5) return sd > 0 ? Math.max(h, L === 'mid' ? 1.6 : 1.9 + (auxC(L, x, z, 1) > .5 && z > 560 ? 1.4 : 0)) : -5;
  if (sd < 0) return Math.max(Math.min(h, .1) * Math.max(0, 1 + sd / 6) + sd * .035 - .02, -6);
  return Math.max(h, Math.min(sd, 14) * .055);
}
/** 断崖の側方変位: 露頭を垂直に立て、尾根・谷・雨裂・層理の棚を刻む。out=[外向き変位, 露頭度, 谷の深さ] */
const CO = [0, 0, 0];
function cliffShift(x, y) {
  CO[0] = 0; CO[1] = 0; CO[2] = 0;
  let o = sm(.42, .58, noise(x * .0125 + 5, 1.7) * .62 + noise(x * .037 + y * .01, 7.3) * .38);
  const ridge = v => (1 - Math.abs(2 * v - 1)) ** 2;
  o = Math.max(o, Math.exp(-(((x - 22) / 26) ** 2)) * sm(.2, .5, noise(x * .06 + 3, y * .05)) * sm(48, 40, y));
  CO[1] = o * sm(6, 14, y) * sm(56, 46, y); if (y < 2.5 || y > 63) return CO;
  const top = 50 - 12 * noise(x * .021, 3.1), bot = 15 - 8 * noise(x * .03, 9.1);
  let d = 0; if (y < top) d = y > bot ? -(top - y) * .62 : -(top - bot) * .62 * sm(2, bot, y);
  d *= .15 + .85 * o;
  const mid = sm(3, 14, y) * sm(63, 55, y), but = sm(.3, .72, noise(x * .024 + 11, y * .008 + 3)), g1 = ridge(noise(x * .062 + y * .010, 2.2 + y * .012)), g2 = ridge(noise(x * .19 + y * .02, 5.5 + y * .02));
  const gu = but * 8 + g1 * (6.5 - 2.5 * o) + g2 * 2.1;
  d -= mid * (gu - 3); CO[2] = mid * Math.min(1, g1 * .75 + g2 * .45);
  d += mid * ((noise(y * .5 + noise(x * .03, 0) * 3, x * .02) - .5) * (.3 + 1.9 * o) + (noise(x * .31, y * .35) - .5) * (.3 + .9 * o));
  CO[0] = d; return CO;
}
export async function createGround(ren) {
  const T = {}, lv = ['near', 'harb', 'mid'];
  const jobs = [...lv.map(async L => { aux[L] = await pixels(`terrain_aux_${L}.png`); }), ...lv.map(async L => { T[L] = { photo: await tex(`terrain_${L}.jpg`), glow: await tex(`terrain_glow_${L}.jpg`, false, 2) }; }),
  (async () => { hHarb = await bin('terrain_h_harb.bin'); hEast = await bin('terrain_h_east.bin'); hFuji = await bin('terrain_h_fuji.bin'); })()];
  let det, detN, east, far, fuji; jobs.push(arrayTex('terrain_detail.jpg', true).then(t => det = t), arrayTex('terrain_detail_n.jpg', false).then(t => detN = t), tex('terrain_east.jpg').then(t => east = t), tex('terrain_far.jpg').then(t => far = t), tex('terrain_fuji.jpg', false).then(t => fuji = t));
  await Promise.all(jobs);
  const [siteA, siteB] = siteMasks(), meshes = [], group = new THREE.Group(); group.name = 'ground';
  const auxTex = L => { const a = aux[L], t = new THREE.DataTexture(new Uint8Array(a.d.buffer), a.w, a.h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const add = (geos, mat, sh) => { for (const g of geos) { const m = new THREE.Mesh(g, mat); m.receiveShadow = sh; m.castShadow = false; m.matrixAutoUpdate = false; group.add(m); meshes.push(m); } };
  const rect = (L, i = 0) => { const s = LV[L].size / 2; return [LV[L].cx - s + i, LV[L].cz - s + i, LV[L].cx + s - i, LV[L].cz + s - i]; };
  const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  // --- 直交格子レベル
  const cart = (L, n, hf, o) => {
    const { cx, cz, size } = LV[L], X = new Float32Array(n * n), Y = new Float32Array(n * n), Z = new Float32Array(n * n), st = size / (n - 1), sea = new Uint8Array(n * n);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const x = cx - size / 2 + i * st, z = cz - size / 2 + j * st; X[k] = x; Z[k] = z; Y[k] = hf(x, z, k, sea); }
    const extra = o.post?.(X, Y, Z, n, st);
    if (L === 'mid' || L === 'east') for (let k = 0; k < n * n; k++) if (X[k] ** 2 + Z[k] ** 2 > 9e6) Y[k] -= curveDrop(X[k], Z[k]) ;
    return buildMesh({ n, X, Y, Z, extra, max: o.max, err: (i, j, k, e) => o.w(X[k], Z[k], e, Y[k]), keep: (a, b, c) => !(sea[a] && sea[b] && sea[c]) && !(o.hole && inR(o.hole, X[a], Z[a]) && inR(o.hole, X[b], Z[b]) && inR(o.hole, X[c], Z[c])) && !(o.hole2 && inR(o.hole2, X[a], Z[a]) && inR(o.hole2, X[b], Z[b]) && inR(o.hole2, X[c], Z[c])), uv: (i, j) => [i / (n - 1), j / (n - 1)], chunk: o.chunk, chunks: o.chunks, skirt: o.skirt, dxz: o.dxz });
  };
  // 岸壁の輪郭へ頂点を吸着
  const snap = (L, X, Y, Z, n, st) => { for (let k = 0; k < n * n; k++) { const x = X[k], z = Z[k]; const s = sdAt(L, x, z); if (Math.abs(s) > st * 1.05 || auxC(L, x, z, 1) < .5) continue; const e = 1.5, gx = sdAt(L, x + e, z) - sdAt(L, x - e, z), gz = sdAt(L, x, z + e) - sdAt(L, x, z - e), l = Math.hypot(gx, gz); if (l < .5) continue; const d = (s > 0 ? .12 : -.12) - s; X[k] += gx / l * d; Z[k] += gz / l * d; } };
  const shiftCliff = (X, Y, Z, n, wide, f) => {
    const EX = new Float32Array(n * n * 2), gx = new Float32Array(n * n), gz = new Float32Array(n * n), s = wide ? 1 : 5;
    for (let j = s; j < n - s; j++) for (let i = s; i < n - s; i++) { const k = j * n + i; if (Y[k] < 2.5) continue; const w = X[k + s] - X[k - s], a = (Y[k + s] - Y[k - s]) / w, b = (Y[k + s * n] - Y[k - s * n]) / w, sl = Math.hypot(a, b); if (sl < .3) continue; const x = X[k], z = Z[k]; const m = f(x, z, -b / sl, sl); if (m <= .01) continue; const c = cliffShift(x - z * .3, Y[k]), d = c[0] * m; EX[k * 2] = c[1] * m; EX[k * 2 + 1] = c[2] * m; gx[k] = -a / sl * d; gz[k] = -b / sl * d; }
    for (let k = 0; k < n * n; k++) { X[k] += gx[k]; Z[k] += gz[k]; }
    return EX;
  };
  const quad = (cx, cz) => (x, z) => (x > cx ? 1 : 0) + (z > cz ? 2 : 0);
  const nearEdge = (x, z) => sm(511, 470, Math.max(Math.abs(x), Math.abs(z)));
  add(cart('near', 1025, (x, z, k, sea) => { const sd = sdAt('near', x, z); if (sd < -60) sea[k] = 1; return shape('near', x, z, pond(x, z, heightAt(x, z)), sd); }, {
    max: 1, dxz: true, skirt: 4, chunk: quad(-60, -60), chunks: 4,
    w: (x, z, e) => { const d = Math.hypot(x - 20, z + 25); return e / (d < 105 ? .035 : .035 + (d - 105) * .0022); },
    post: (X, Y, Z, n, st) => { snap('near', X, Y, Z, n, st); return shiftCliff(X, Y, Z, n, false, (x, z, nz, sl) => sm(.3, .55, sl) * sm(.35, .75, nz) * sm(15, 21, z + Math.max(x - 95, 0) * .55) * sm(-55, 0, x) * nearEdge(x, z)); },
  }), groundMaterial('near', { ...T.near, aux: auxTex('near'), det, detN, siteA, siteB }), true);
  add(cart('harb', 1025, (x, z, k, sea) => { const sd = sdAt('harb', x, z); if (sd < -60) sea[k] = 1; return shape('harb', x, z, samp(hHarb, 512, LV.harb, x, z) * .01, sd); }, {
    max: 1, dxz: true, skirt: 5, chunk: quad(-900, -250), chunks: 4, hole: rect('near', 3), w: (x, z, e) => e / (.12 + Math.hypot(x, z) * .0006), post: (X, Y, Z, n, st) => snap('harb', X, Y, Z, n, st),
  }), groundMaterial('harb', { ...T.harb, aux: auxTex('harb'), det, detN, hole: rect('near', .3) }), false);
  add(cart('mid', 1025, (x, z, k, sea) => { const sd = sdAt('mid', x, z); if (sd < -120) sea[k] = 1; let y = shape('mid', x, z, samp(H.mid, 1024, LV.mid, x, z), sd); const f = auxC('mid', x, z, 2); if (f > .2 && Math.max(Math.abs(x), Math.abs(z)) > 540) y += f * (4 + 6 * noise(x * .06, z * .06)); return y; }, {
    max: 1, dxz: true, skirt: 20, hole: rect('harb', 14), hole2: rect('near', 14), chunk: (x, z) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 3.999), chunks: 8, w: (x, z, e) => e / (.55 + Math.hypot(x, z) * .0012),
    post: (X, Y, Z, n) => shiftCliff(X, Y, Z, n, true, (x, z, nz, sl) => (x > 520 ? sm(.3, .55, sl) * sm(.2, .6, nz) * sm(260, 160, sdAt('mid', x, z)) : 0)),
  }), (() => { const m = groundMaterial('mid', { ...T.mid, aux: auxTex('mid'), det, detN, hole: rect('harb', .3) }), h2 = new THREE.Vector4(...rect('near', .3)), p = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { p(s, r); s.uniforms.uHole2 = { value: h2 }; s.fragmentShader = s.fragmentShader.replace('uniform vec4 uHole;', 'uniform vec4 uHole;uniform vec4 uHole2;').replace('{ vec3 N=normalize(vWn),col;', 'if(vWp.x>uHole2.x&&vWp.x<uHole2.z&&vWp.z>uHole2.y&&vWp.z<uHole2.w)discard;\n{ vec3 N=normalize(vWn),col;'); }; return m; })(), false);
  add(cart('east', 513, (x, z, k, sea) => { const h = samp(hEast, 512, LV.east, x, z); if (h < -12) sea[k] = 1; return h < -2 ? -8 : h; }, { max: 1, skirt: 0, hole: rect('mid', 30), w: (x, z, e) => e / (1 + Math.hypot(x, z) * .0009) }), groundMaterial('east', { photo: east, det, detN, hole: rect('mid', 1) }), false);
  // --- 極座標: 遠景
  const polar = (n, a0, a1, r0, r1, log, hf, o) => {
    const X = new Float32Array(n * n), Y = new Float32Array(n * n), Z = new Float32Array(n * n), RR = new Float32Array(n), sea = new Uint8Array(n * n);
    for (let j = 0, k = 0; j < n; j++) { const v = j / (n - 1), r = RR[j] = log ? r0 * (r1 / r0) ** v : r0 + (r1 - r0) * v; for (let i = 0; i < n; i++, k++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180, x = r * Math.sin(a), z = -r * Math.cos(a); X[k] = x; Z[k] = z; let h = hf(i / (n - 1), v); if (h < -5) { sea[k] = 1; h = -25; } Y[k] = h - curveDrop(x, z); } }
    return buildMesh({ n, X, Y, Z, flip: true, max: o.max, err: (i, j, k, e) => e / RR[j] * (o.w ? o.w(Y[k] + curveDrop(X[k], Z[k])) : 1), keep: (a, b, c) => !(sea[a] && sea[b] && sea[c]) && o.keep(X, Z, a, b, c), uv: (i, j) => [i / (n - 1), j / (n - 1)], chunk: o.chunk, chunks: o.chunks });
  };
  const rm = rect('mid', 60), re = rect('east', 100), fh = (X, Z, k) => { const a = (Math.atan2(X[k], -Z[k]) * 180 / Math.PI + 360) % 360, r = Math.hypot(X[k], Z[k]); return a > 250.2 && a < 266.8 && r > 140600 && r < 214000; };
  const hFar = (u, v) => { const a = ((200 + 230 * u) % 360) * 4, j = Math.min(v * 255, 254.999), i0 = a | 0, f = a - i0, j0 = j | 0, k = j - j0, g = (i, jj) => H.far[jj * 1440 + i % 1440]; return (g(i0, j0) * (1 - f) + g(i0 + 1, j0) * f) * (1 - k) + (g(i0, j0 + 1) * (1 - f) + g(i0 + 1, j0 + 1) * f) * k; };
  add(polar(1025, 200, 430, FAR.r0, FAR.r1, true, hFar, { max: .0003, keep: (X, Z, a, b, c) => !(inR(rm, X[a], Z[a]) && inR(rm, X[b], Z[b]) && inR(rm, X[c], Z[c])) && !(inR(re, X[a], Z[a]) && inR(re, X[b], Z[b]) && inR(re, X[c], Z[c])) && !(fh(X, Z, a) && fh(X, Z, b) && fh(X, Z, c)), chunk: (x, z) => { const a = (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360; return a < 200 ? 3 : a < 256 ? 0 : a < 290 ? 1 : a < 330 ? 2 : 3; }, chunks: 4 }), groundMaterial('far', { photo: far, det, detN, hole: rect('mid', 1) }), false);
  const hFu = (u, v) => { const a = Math.min(u * 1023, 1022.999), j = Math.min(v * 511, 510.999), i0 = a | 0, f = a - i0, j0 = j | 0, k = j - j0, p = j0 * 1024 + i0; return (hFuji[p] * (1 - f) + hFuji[p + 1] * f) * (1 - k) + (hFuji[p + 1024] * (1 - f) + hFuji[p + 1025] * f) * k; };
  add(polar(1025, FUJI.az0, FUJI.az1, FUJI.r0, FUJI.r1, false, hFu, { max: 1, w: h => h > 1900 ? 9000 : h > 900 ? 3000 : 1700, keep: () => true }), farSunlight(groundMaterial('fuji', { fuji, det, detN })), false);
  freeCoords();
  return { group, meshes, siteA, siteB };
}
