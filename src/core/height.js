// 国土地理院DEM由来の高さデータ。原点=site.jsonのorigin、東=+X 南=+Z、Y=標高[m]
import { SITE, dataUrl } from './site.js';
// FAR/FUJIは極座標: az(北0°時計回り) i*360/na, r = r0*(r1/r0)^(j/(nr-1))
export const { near: NEAR, mid: MID, far: FAR, fuji: FUJI } = SITE.height;
/** 大気差込みの実効地球半径。遠方の頂点は必ず curveDrop を引く */
export const R_EFF = 7.4e6;
export const curveDrop = (x, z) => (x * x + z * z) / (2 * R_EFF);

export const H = { near: null, mid: null, far: null, fuji: null };
const load = async (f, s) => { const a = new Int16Array(await (await fetch(dataUrl(f))).arrayBuffer()), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * s; return o; };
export async function loadHeights() {
  [H.near, H.mid, H.far, H.fuji] = await Promise.all([load('h_near.bin', .01), load('h_mid.bin', .01), FAR && load('h_far.bin', 1), FUJI && load('h_fuji.bin', 1)]);
}
function bil(a, g, x, z) {
  let u = (x - g.cx + g.size / 2) / g.size * g.n - .5, v = (z - g.cz + g.size / 2) / g.size * g.n - .5;
  u = Math.min(Math.max(u, 0), g.n - 1.001); v = Math.min(Math.max(v, 0), g.n - 1.001);
  const i = u | 0, j = v | 0, f = u - i, k = v - j, n = g.n, p = j * n + i;
  return (a[p] * (1 - f) + a[p + 1] * f) * (1 - k) + (a[p + n] * (1 - f) + a[p + n + 1] * f) * k;
}
const sm = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
// 整地: 建物の下を高さyで平らにし、縁からblend[m]で元の地形へなじませる
const PADS = SITE.pads || [];
function padDist(p, x, z) {
  const dx = x - p.x, dz = z - p.z; if (p.shape === 'circle') return Math.max(Math.hypot(dx, dz) - p.r, 0);
  const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0); return Math.max(Math.abs(dx * c - dz * s - (p.ox || 0)) - p.hx, Math.abs(dx * s + dz * c - (p.oz || 0)) - p.hz, 0);
}
/** 全モジュール共通の地表高。建物まわりは整地済み */
export function heightAt(x, z) {
  const near = Math.max(Math.abs(x - NEAR.cx), Math.abs(z - NEAR.cz)) < NEAR.size / 2 - 1;
  let h = near ? bil(H.near, NEAR, x, z) : bil(H.mid, MID, x, z);
  for (const p of PADS) { const d = padDist(p, x, z); if (d < p.blend) h += (p.y - h) * (1 - sm(0, p.blend, d)); }
  return h;
}
