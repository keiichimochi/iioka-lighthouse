import * as THREE from 'three';
export const LV = { near: { cx: 0, cz: 0, size: 1024, st: .5 }, harb: { cx: -768, cz: 128, size: 2048, st: .5 }, mid: { cx: -2000, cz: -1000, size: 12288, st: 2 }, east: { cx: 10600, cz: -3500, size: 13312 } };
const url = f => `./data/${f}`;
const TL = new THREE.TextureLoader();
export const tex = (f, srgb = true, an = 8) => TL.loadAsync(url(f)).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = an; t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; });
export const bin = async (f, T = Int16Array) => new T(await (await fetch(url(f))).arrayBuffer());
export const json = async f => (await fetch(url(f))).json();
export async function pixels(f) {
  const b = await createImageBitmap(await (await fetch(url(f))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(b, 0, 0); return { w: b.width, h: b.height, d: g.getImageData(0, 0, b.width, b.height).data };
}
export async function arrayTex(f, srgb, n = 1024) {
  const p = await pixels(f), t = new THREE.DataArrayTexture(new Uint8Array(p.d.buffer), n, n, p.h / n);
  t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** 画素中心グリッドの双線形 (stride=要素間隔, c=成分) */
export function samp(a, n, L, x, z, s = 1, c = 0) {
  let u = (x - L.cx + L.size / 2) / L.size * n - .5, v = (z - L.cz + L.size / 2) / L.size * n - .5;
  u = Math.min(Math.max(u, 0), n - 1.001); v = Math.min(Math.max(v, 0), n - 1.001);
  const i = u | 0, j = v | 0, f = u - i, k = v - j, p = (j * n + i) * s + c, r = n * s;
  return (a[p] * (1 - f) + a[p + s] * f) * (1 - k) + (a[p + r] * (1 - f) + a[p + r + s] * f) * k;
}
export const sm = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
const hs = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, k = y - j; f = f * f * (3 - 2 * f); k = k * k * (3 - 2 * k); return (hs(i, j) * (1 - f) + hs(i + 1, j) * f) * (1 - k) + (hs(i, j + 1) * (1 - f) + hs(i + 1, j + 1) * f) * k; };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** 粗い自然物の斜入射鏡面反射は自己遮蔽で消える: 粗いほどF90を落とす */
export const dullSpec = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ float q=smoothstep(.75,.35,roughnessFactor);material.specularF90*=mix(.10,1.,q);material.specularColor*=mix(.35,1.,q);material.specularColorBlended*=mix(.35,1.,q); }'); };
