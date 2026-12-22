// 国土地理院DEM由来の高さデータ。原点=灯台基部、東=+X 南=+Z、Y=標高[m]
export const NEAR = { cx: 0, cz: 0, size: 1024, n: 512 };
export const MID = { cx: -2000, cz: -1000, size: 12288, n: 1024 };
// 極座標: az(北0°時計回り) i*360/na, r = r0*(r1/r0)^(j/(nr-1))
export const FAR = { na: 1440, nr: 256, r0: 3000, r1: 230000 };
export const FUJI = { na: 1024, nr: 192, az0: 250, az1: 267, r0: 140000, r1: 215000 };
/** 大気差込みの実効地球半径。遠方の頂点は必ず curveDrop を引く */
export const R_EFF = 7.4e6;
export const curveDrop = (x, z) => (x * x + z * z) / (2 * R_EFF);

export const H = { near: null, mid: null, far: null, fuji: null };
const load = async (f, s) => { const a = new Int16Array(await (await fetch(`./data/${f}`)).arrayBuffer()), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * s; return o; };
export async function loadHeights() {
  [H.near, H.mid, H.far, H.fuji] = await Promise.all([load('h_near.bin', .01), load('h_mid.bin', .01), load('h_far.bin', 1), load('h_fuji.bin', 1)]);
}
function bil(a, g, x, z) {
  let u = (x - g.cx + g.size / 2) / g.size * g.n - .5, v = (z - g.cz + g.size / 2) / g.size * g.n - .5;
  u = Math.min(Math.max(u, 0), g.n - 1.001); v = Math.min(Math.max(v, 0), g.n - 1.001);
  const i = u | 0, j = v | 0, f = u - i, k = v - j, n = g.n, p = j * n + i;
  return (a[p] * (1 - f) + a[p + 1] * f) * (1 - k) + (a[p + n] * (1 - f) + a[p + n + 1] * f) * k;
}
const sm = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
/** 展望館ローカル座標(原点=大屋根中心, +x'=大階段側(東北東), +z'=南側) */
export const PAV = { x: 9.9, z: -23, rot: 0.185 };
export const toPav = (x, z) => { const c = Math.cos(PAV.rot), s = Math.sin(PAV.rot), dx = x - PAV.x, dz = z - PAV.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const fromPav = (x, z) => { const c = Math.cos(PAV.rot), s = Math.sin(PAV.rot); return [PAV.x + x * c + z * s, PAV.z - x * s + z * c]; };
export const SITE_Y = { light: 65.1, pav: 65.0 };
/** 全モジュール共通の地表高。建物まわりは整地済み */
export function heightAt(x, z) {
  const inNear = Math.abs(x) < 511 && Math.abs(z) < 511;
  let h = inNear ? bil(H.near, NEAR, x, z) : bil(H.mid, MID, x, z);
  if (inNear) {
    const d = Math.hypot(x, z); h += (SITE_Y.light - h) * (1 - sm(4.5, 9, d));
    const [a, b] = toPav(x, z), q = Math.max(Math.abs(a - 3) - 17, Math.abs(b) - 10, 0);
    h += (SITE_Y.pav - h) * (1 - sm(0, 7, q));
  }
  return h;
}
