// プロシージャルテクスチャ(色・法線・粗さ)。すべてタイル可能
import * as THREE from 'three';
const RN = new Float32Array(65536); { let s = 1234567; for (let i = 0; i < 65536; i++) { s = (s * 1664525 + 1013904223) >>> 0; RN[i] = s / 4294967296; } }
export const rnd = (i, j, k = 0) => RN[((i * 73 + j * 9241 + k * 3371) & 65535)];
/** 周期perの値ノイズ */
export function pn(x, y, per, k = 0) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const w = v => ((v % per) + per) % per, a = w(i), b = w(i + 1), c = w(j), d = w(j + 1); return (rnd(a, c, k) * (1 - f) + rnd(b, c, k) * f) * (1 - g) + (rnd(a, d, k) * (1 - f) + rnd(b, d, k) * f) * g; }
export const pf = (u, v, per, k = 0) => pn(u * per, v * per, per, k) * .5 + pn(u * per * 2, v * per * 2, per * 2, k + 1) * .3 + pn(u * per * 4, v * per * 4, per * 4, k + 2) * .2;
const cl = v => v < 0 ? 0 : v > 1 ? 255 : v * 255;
/** n: 解像度, m: 1枚の実寸[m]。f(u,v,o) が o.r,g,b(sRGB) o.h(m) o.q(粗さ) を書く */
export function bake(n, m, f) {
  const C = new Uint8Array(n * n * 4), N = new Uint8Array(n * n * 4), Q = new Uint8Array(n * n * 4), H = new Float32Array(n * n), o = { r: .5, g: .5, b: .5, h: 0, q: .6 };
  for (let y = 0, p = 0; y < n; y++) for (let x = 0; x < n; x++, p++) { f((x + .5) / n, (y + .5) / n, o); const i = p * 4; C[i] = cl(o.r); C[i + 1] = cl(o.g); C[i + 2] = cl(o.b); C[i + 3] = 255; H[p] = o.h; Q[i] = 255; Q[i + 1] = cl(o.q); Q[i + 2] = 255; Q[i + 3] = 255; }
  const s = n / m / 2;
  for (let y = 0, p = 0; y < n; y++) for (let x = 0; x < n; x++, p++) { const i = p * 4, dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * s, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * s, l = 1 / Math.sqrt(1 + dx * dx + dy * dy); N[i] = (-dx * l * .5 + .5) * 255; N[i + 1] = (-dy * l * .5 + .5) * 255; N[i + 2] = (l * .5 + .5) * 255; N[i + 3] = 255; }
  const T = (a, srgb) => { const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.setScalar(1 / m); t.needsUpdate = true; return t; };
  return { map: T(C, true), normalMap: T(N), roughnessMap: T(Q) };
}
/** 矩形タイル。nx×ny枚、目地g[m]、pal(i,j,o)=基調色 */
export function tiles(n, m, nx, ny, { grout = .006, gc = [.45, .43, .4], depth = .0025, tilt = .0012, q = .35, gq = .9, pal, mott = .04, shift = 0, mk = 24 }) {
  const cw = m / nx, ch = m / ny, o2 = {};
  return bake(n, m, (u, v, o) => {
    const y = v * ny, j = Math.floor(y), sx = u * nx + (j % 2 ? shift : 0), i = Math.floor(sx) % nx, fx = sx - Math.floor(sx), fy = y - j;
    const e = Math.min(Math.min(fx, 1 - fx) * cw, Math.min(fy, 1 - fy) * ch) - grout / 2, k = Math.min(Math.max(e / .0022, 0), 1), w = pf(u, v, mk, 3) - .5, s = k * k * (3 - 2 * k);
    pal(i, j, o2, u, v); const z = w * mott * 2, dirt = 1 - .16 * (1 - Math.min(Math.max(e / .012, 0), 1)) * (.4 + pn(u * 9, v * 9, 9, 8));
    const gz = .82 + .36 * pn(u * 12, v * 12, 12, 5);
    o.r = gc[0] * gz * (1 - s) + (o2.r + z) * dirt * s; o.g = gc[1] * gz * (1 - s) + (o2.g + z) * dirt * s; o.b = gc[2] * gz * (1 - s) + (o2.b + z) * dirt * s;
    o.h = s * (depth + (fx - .5) * tilt * (rnd(i, j, 11) - .5) * 2 + (fy - .5) * tilt * (rnd(i, j, 12) - .5) * 2) + w * .0002;
    o.q = gq * (1 - s) + s * (q + (rnd(i, j, 13) - .5) * .12 + w * .16);
  });
}
/** Canvas → sRGBテクスチャ */
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
