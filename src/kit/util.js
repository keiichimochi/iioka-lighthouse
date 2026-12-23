// 場所に依存しない共通の道具(乱数・数学・形状・材質ひな形・統合・インスタンス)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weather } from '../core/weathering.js';
import { heightAt } from '../core/height.js';
export { THREE, heightAt, weather };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const D2R = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 点と折れ線の距離 */
export const distPoly = (x, z, P) => { let d = 1e9; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [c, e] = P[i], u = c - a, v = e - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); d = Math.min(d, Math.hypot(x - a - u * t, z - b - v * t)); } return d; };

/** 材質ごとにジオメトリを集めて最後に1メッシュへ統合。頂点色を必ず持つ */
export class Batch {
  constructor() { this.m = new Map(); }
  add(mat, geo, mtx, col) {
    let g = geo.index ? geo.toNonIndexed() : geo === geo.src ? geo.clone() : geo.clone(); g.morphAttributes = {};
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (mtx) g.applyMatrix4(mtx);
    if (!g.attributes.color) { const c = new Float32Array(n * 3), k = col ? new THREE.Color().setRGB(...col) : { r: 1, g: 1, b: 1 }; for (let i = 0; i < n; i++) { c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this;
  }
  build(group) { for (const [mat, a] of this.m) { const me = new THREE.Mesh(mergeGeometries(a), mat); me.name = 'park:' + mat.name; me.castShadow = !mat.transparent && !mat.userData.noCast; me.receiveShadow = true; me.renderOrder = mat.userData.order || 0; group.add(me); a.forEach(g => g.dispose()); } }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const M = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), V(sx, sy, sz));

/** 面取り箱。uvは実寸[m]、長辺方向=v */
export function rbox(w, h, d, r = .01, seg = 1) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); const g = new THREE.BoxGeometry(w, h, d, 1 + 2 * seg, 1 + 2 * seg, 1 + 2 * seg), p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, H = [w / 2, h / 2, d / 2], long = d >= w && d >= h ? 2 : w >= h ? 0 : 1, c = [0, 0, 0], q = [0, 0, 0];
  const snap = (t, L) => { const a = Math.abs(t / L), k = 1 / (1 + 2 * seg); const i = Math.round((t / L + 1) / 2 / k); const n = 1 + 2 * seg; return i <= seg ? -L + r * (i / seg) : i >= n - seg ? L - r * ((n - i) / seg) : t; };
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)]; let l = 0; const N = [nn.getX(i), nn.getY(i), nn.getZ(i)], ax = N.findIndex(v => Math.abs(v) > .5);
    for (let k = 0; k < 3; k++) { a[k] = snap(a[k], H[k]); c[k] = clamp(a[k], -H[k] + r, H[k] - r); q[k] = a[k] - c[k]; l += q[k] * q[k]; } l = Math.sqrt(l) || 1;
    const o = [0, 1, 2].map(k => c[k] + q[k] / l * r); p.setXYZ(i, ...o); nn.setXYZ(i, q[0] / l, q[1] / l, q[2] / l);
    const other = [0, 1, 2].filter(k => k !== ax && k !== long); ax === long ? uv.setXY(i, a[(ax + 1) % 3], a[(ax + 2) % 3]) : uv.setXY(i, a[other[0]] + ax * .37, a[long]);
  } return g;
}
/** 煉瓦・タイル用に uv=(水平, 高さ) へ張り替え */
export function uvY(g) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > .7 ? u.setXY(i, p.getX(i), p.getZ(i)) : u.setXY(i, Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? p.getZ(i) : p.getX(i), p.getY(i)); return g; }
/** 円柱: uv=(周長[m], 軸長[m]) */
export function cyl(r0, r1, h, n = 14, open = false, hs = 1) { const g = new THREE.CylinderGeometry(r1, r0, h, n, hs, open), uv = g.attributes.uv, R = Math.max(r0, r1) * 6.283; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * R, uv.getY(i) * h); return g; }
/** 折れ線に沿うパイプ */
export function pipe(pts, r, n = 8, closed = false, div = 6, tension) { const c = new THREE.CatmullRomCurve3(pts, closed, tension === undefined ? 'centripetal' : 'catmullrom', tension); const L = c.getLength(), g = new THREE.TubeGeometry(c, Math.max(2, (pts.length - 1) * div), r, n, closed), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 6.283 * r, uv.getX(i) * L); return g; }
/** 2点間の直管 */
export function rod(a, b, r, n = 8, r1 = r) { const d = b.clone().sub(a), l = d.length(), g = cyl(r, r1, l, n); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); return g; }
export const lathe = (p, n = 40) => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), n);
/** アトラスの一部を貼った板 (正面+z) */
export function plate(w, h, r) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, lerp(r[0], r[2], uv.getX(i)), lerp(1 - r[3], 1 - r[1], uv.getY(i))); return g; }

/**
 * 手続き質感つきPBR材質。body内で参照可: P(ワールドm) vPu(uv[m]) col(vec3) pR(粗さ) pM(金属) pH(高さ[m]→法線) pE(自発光) px(画素の実寸m) aa(周期[m])=画素より細かい周期の減衰
 */
export function proc(name, base, body, wx = {}, o = {}) {
  const m = new (o.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: 0xffffff, roughness: .8, vertexColors: true, ...base }); m.name = name;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPu;varying vec3 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPu=uv;vPl=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPu;varying vec3 vPl;' + (o.pars || ''))
      .replace('#include <color_fragment>', `vec3 col=diffuseColor.rgb${o.raw ? '' : '*vColor.rgb'};vec3 P=vWp;float pR=roughness,pM=metalness,pH=0.,pAO=1.,px=max(length(dFdx(vWp)),length(dFdy(vWp)))+1e-5;vec3 pE=vec3(0.);
#define aa(f) clamp(1.6-3.*px/(f),0.,1.)
{${body}} diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', '#define roughness pR\n#include <roughnessmap_fragment>')
      .replace('#include <metalnessmap_fragment>', '#undef roughness\n#include <metalnessmap_fragment>\nmetalnessFactor=pM;totalEmissiveRadiance+=pE;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { vec3 dX=dFdx(-vViewPosition),dY=dFdy(-vViewPosition); float hs=1.-wxWet*.93; vec3 r1=cross(dY,normal),r2=cross(normal,dX); float dt=dot(dX,r1)*faceDirection; vec2 dh=clamp(vec2(dFdx(pH),dFdy(pH))*hs,-2.*px,2.*px); normal=normalize(abs(dt)*normal-sign(dt)*(dh.x*r1+dh.y*r2)); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=pAO;reflectedLight.indirectSpecular*=pAO;');
  };
  m.customProgramCacheKey = () => 'park-' + name; return weather(m, wx);
}

/** 葉カード材質: 法線は表裏反転なし, ラップ拡散+背光透過, 風揺れ */
export function foliage(name, map, o = {}) {
  const k = { trans: .6, tint: [1.25, 1.2, .55], wind: .03, rough: .7, test: .42, spec: .35, ...o }, m = new THREE.MeshPhysicalMaterial({ map, alphaTest: k.test, side: THREE.DoubleSide, roughness: k.rough, specularIntensity: k.spec }); m.name = name;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: k.uTime, uTr: { value: new THREE.Vector4(...k.tint, k.trans) }, uWd: { value: k.wind }, ...(k.uniforms || {}) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime,uWd;varying vec3 vFw;${k.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${k.vbody || ''}
      { vec3 o=vec3(0.); 
      #ifdef USE_INSTANCING
        o=instanceMatrix[3].xyz; float isc=1./max(length(instanceMatrix[1].xyz),.01);
      #else
        float isc=1.; o=position*.3;
      #endif
        float b=${k.bend || '1.'}; float g=sin(uTime*.7+o.x*.13-o.z*.21)*.5+.5; g=.35+g*g*.9;
        vec3 w=vec3(sin(uTime*1.9+o.x*.9+o.z*.7)+.4*sin(uTime*4.7+o.x*3.1),0.,cos(uTime*1.6+o.z*1.1)+.4*sin(uTime*5.3+o.z*2.7)-.7)*uWd*g*b*isc;
      #ifdef USE_INSTANCING
        w=w*mat3(instanceMatrix)*isc;
      #endif
        transformed+=w; }`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFw=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uTr;varying vec3 vFw;')
      .replace('#include <alphatest_fragment>', `{ vec2 tz=vec2(textureSize(map,0)); vec2 a=dFdx(vMapUv)*tz,b=dFdy(vMapUv)*tz; float lod=max(0.,.5*log2(max(dot(a,a),dot(b,b)))); diffuseColor.a*=1.+lod*${(k.lod ?? .2).toFixed(2)}; }\n#include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void RE_Fol(const in IncidentLight L,const in vec3 gp,const in vec3 n,const in vec3 v,const in vec3 cn,const in PhysicalMaterial m,inout ReflectedLight r){
 float d=dot(n,L.direction); RE_Direct_Physical(L,gp,n,v,cn,m,r);
 float w=clamp((d+.55)/1.55,0.,1.)-clamp(d,0.,1.); float bs=clamp(-d*.6+.4,0.,1.)*.45+1.5*pow(clamp(dot(-v,L.direction),0.,1.),7.);
 r.directDiffuse+=L.color*m.diffuseColor*RECIPROCAL_PI*(w*.6+bs*uTr.w*uTr.rgb); }
#undef RE_Direct
#define RE_Direct RE_Fol`);
  };
  m.customProgramCacheKey = () => 'park-f-' + name; return m;
}
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: !!o.bleed }); draw(g, w, h); let t;
  if (o.bleed) { // 葉カード: 透明画素を葉色で埋め縁の黒ずみを防ぐ
    const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 3] < 24) { const b = o.bleed[0].length ? o.bleed[Math.floor((i / 4 % w) / w * o.bleed.length)] : o.bleed; a[i] = b[0]; a[i + 1] = b[1]; a[i + 2] = b[2]; }
    t = new THREE.DataTexture(new Uint8Array(a.buffer), w, h, THREE.RGBAFormat); t.flipY = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  } else t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** 行列配列→InstancedMesh */
export function inst(geo, mat, list, col, o = {}) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => { im.setMatrixAt(i, m); if (col) im.setColorAt(i, col[i]); }); im.castShadow = o.cast ?? true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'park:' + mat.name; return im; }

/** GLSL に埋め込む実数リテラル(整数には小数点を付ける) */
export const fl = v => Number.isInteger(v) ? v + '.' : String(v);
/** 値ノイズ 0..1 (格子1.0) */
export const n2 = (x, z) => { const f = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return lerp(lerp(f(i, j), f(i + 1, j), s), lerp(f(i, j + 1), f(i + 1, j + 1), s), t); };
/** 点が多角形 [[x,z],..] の内側か */
export const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
/** 局所座標で部品を積む */
export class At { constructor(b, x, z, ry = 0, y) { this.b = b; this.y = y ?? heightAt(x, z); this.p = M(x, this.y, z, ry); } add(mat, geo, m, c) { this.b.add(mat, geo, m ? this.p.clone().multiply(m) : this.p, c); return this; } }
