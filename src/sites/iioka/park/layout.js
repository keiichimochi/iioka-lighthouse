// 飯岡の公園の配置(座標[m]・向き)。部品は kit/ にあり、ここの値を渡して組む
import { D2R, lerp, clamp, distPoly, inPoly } from '../../../kit/util.js';
import { toPav } from '../pav.js';

/** 当たり判定の高さの基準[m] */
export const BASE_Y = 65;
/** 車の土ぼこりの基準にする駐車場の路面高[m] */
export const ROAD_Y = 64.75;
/** 煉瓦広場の中心 */
export const PLAZA = { x: 38, z: -27 };

// ---- 柵・園路・敷地
export const FENCE_S = [[-6, 9], [20, 8.5], [45, 7.5], [60, 9], [80, 10], [105, 9]], FENCE_W = [[-6, 9], [-8, -5], [-12, -31], [-16, -52], [-20, -70], [-20.2, -88]];
export const FENCE_N = [[-9.4, -36.5], [12, -41], [27.5, -46], [30, -48.4], [-5.6, -76.4], [-20.2, -88]];
/** 駐車場東縁〜南東の金属フェンス */
export const METAL_FENCE = [[84.5, -56], [98, -27.5], [103.5, -16], [105, -4], [105, 9]];
/** 煉瓦広場南縁の石柵の柱 [x,z,方位deg] */
export const STONE_POSTS = [];
for (let a = 128; a <= 214; a += 8.6) { if (a > 150 && a < 162) continue; const r = 13.1; STONE_POSTS.push([PLAZA.x + r * Math.sin(a * D2R), PLAZA.z - r * Math.cos(a * D2R), a]); }
export const PATH = [[3, -1], [20, -3.5], [48, -10], [58, -14]], PATH2 = [[60, -12], [68, -2], [74, 5], [80, 7], [87, 3], [89, -4], [87, -10]];
const SITE = [[-6, 9], [20, 8.5], [45, 7.5], [60, 9], [80, 10], [105, 9], [105, -4], [103.5, -16], [98, -27.5], [84.5, -56], [60, -62], [37, -46], [30.6, -49], [-4.9, -77], [-20.2, -89], [-20, -70], [-16, -52], [-12, -31], [-8, -5]];
export const PARKING = [[60, -56.5], [82.5, -59], [103, -17], [77, -5.5], [70, -9.5], [61, -26.5], [64, -42]];

// ---- 花壇
export const arc = (r, a0, a1, st = 3) => { const o = [], n = Math.ceil(Math.abs(a1 - a0) / st); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * D2R; o.push([PLAZA.x + r * Math.sin(a), PLAZA.z - r * Math.cos(a)]); } return o; };
/** 花壇(煉瓦広場中心からの極座標): 北〜北東の弧と東の弧 */
export const FBEDS = [{ r0: 15.2, r1: 19.4, a0: -10, a1: 65 }, { r0: 15.0, r1: 18.2, a0: 79, a1: 122 }].map(f => ({ cx: PLAZA.x, cz: PLAZA.z, ...f }));
/** 花壇の縁石の輪郭 */
export const BED_CURBS = FBEDS.map(f => [...arc(f.r0, f.a0, f.a1), ...arc(f.r1, f.a0, f.a1).reverse(), arc(f.r0, f.a0, f.a1)[0]]);

// ---- 案内板
const RY = Math.PI + .27;
export const GUIDE = { x: 42, z: 3, ry: RY }, EXPLAIN = { x: 46.2, z: 1.95, ry: RY }, STELE = { x: 50, z: 1.3, ry: RY }, PILLAR = { x: 48.35, z: 1.85, ry: RY };
export const MONUMENT = { x: 32, z: 1, ry: Math.PI + .2 }, WOOD_BOARD = { x: 4.4, z: 3.1, ry: Math.PI / 2 + .5 }, KOI_PANEL = { x: 7.6, z: 2.3, ry: Math.PI - .15 };
/** 柵の注意札 [x,z,ry]。西の柵(x<0)は +x へ、南の柵は -z へ寄せて内向きにする */
export const NOTICES = [[-6.45, 5.8], [27, 8.1], [63, 9.05], [-13.2, -38], [90, 9.45]].map(([x, z]) => [x + (x < 0 ? .16 : 0), z - (x < 0 ? 0 : .12), x < 0 ? Math.PI / 2 + .1 : Math.PI]);

// ---- 家具・設備
export const BENCH = [[40.6, -38.3, 200], [43.4, -36.8, 215], [45.9, -34.4, 232]];
export const BOX_BENCHES = [[11, 6.6, 0], [30, 5.9, .02], [38.5, 5.4, -.03], [10, -46.2, .2], [-9.5, -60, 1.7]];
export const LOG_TABLES = [[3, -64, .4], [12.5, -53.5, -.3]];
export const TRASH = [[47.9, -32.2, 1.2], [53.2, -9.2, .35]];
export const U_BOLLARDS = [[57.8, -16.6, .75], [59.4, -14.9, .75]];
export const STONE_BOLLARDS = [0, 1, 2].map(i => { const a = (68 + i * 4) * D2R; return [PLAZA.x + 15.4 * Math.sin(a), PLAZA.z - 15.4 * Math.cos(a)]; });
/** マンホール [x,z,ry]。向きは x をそのまま使ってばらつかせる */
export const MANHOLES = [[41.5, -10.9], [27, -7.7], [70.4, -5.2], [62.5, -33]].map(([x, z]) => [x, z, x]);
export const MIRROR = { x: 61.6, z: -19.2, ry: .9 }, BUS_STOP = { x: 52.3, z: -41.3, ry: .8 }, PARK_SIGN = { x: 62.5, z: -26, ry: -1.2 };

/** 街灯。t=tall:高い白色LED / low:黒い公園灯。real=実光源 */
export const LAMPS = [{ x: 40.5, z: -44.2, t: 'tall', real: 1 }, { x: 36.6, z: -4.7, t: 'low', real: 1 }, { x: 18.2, z: -5.3, t: 'low', real: 1 }, { x: 77.2, z: 3.6, t: 'low', real: 1 }, { x: 79.6, z: -30.8, t: 'tall', real: 1 }, { x: 24.5, z: -44.2, t: 'low' }, { x: -4.5, z: -52, t: 'low' }, { x: 61.6, z: -8.2, t: 'low' }, { x: 53.6, z: -21.3, t: 'low' }];

// ---- 駐車車両 [type, x, z, 前方の方位角rad, 色, ナンバー板の矩形名]
const D = Math.atan2(.915, .4), F = D + Math.PI, L = Math.atan2(.4, -.915), c = { w: [.72, .73, .72], s: [.42, .43, .44], k: [.012, .013, .016], r: [.22, .02, .018], b: [.03, .07, .17], p: [.55, .5, .4] }; // D: 東北東向き, L: 長辺(南南東)向き
export const CARS = [['van', 68.6, -18.2, F, c.w, 'p2'], ['kei', 73.6, -9.8, D, c.p, 'p4'], ['sedan', 74.6, -45.2, L, c.w, 'p1'], ['van', 71.3, -42.0, L, c.k, 'p2'], ['kei', 81.6, -48.4, L, c.w, 'p4'], ['sedan', 79.6, -24.6, F, c.k, 'p3'], ['kei', 85.6, -23.2, D, c.r, 'p4'], ['van', 94.8, -24.0, D, c.s, 'p2'], ['sedan', 83.6, -28.0, D, c.b, 'p1']];

/** 鐘・石碑・トイレなどの足元の接地影 [x,z,半幅,半奥行,ry,濃さ] (ベンチの分は BENCH から作る) */
export const SHADOWS = [[16, 4, 1.9, 1.4, Math.PI, .6], [32, 1.2, 3.3, 2.2, Math.PI + .2, .55], [58, -6.5, 4.4, 3.4, .35, .7], [50, 1.3, 1.4, .7, .27, .6]];

// ---- 植栽
/** クロマツ: [x,z,高さ,傾き,種] */
export const PINES = [[-4, -8, 3.7, .5, 1], [4, -7.6, 3.2, .55, 2], [1.0, -9.4, 2.5, .6, 12], [22.5, -48.5, 5.2, .5, 3], [8, -47.5, 4.2, .45, 4], [-7.5, -44, 4.6, .5, 5], [-3, -70.5, 5.6, .42, 6], [-11.5, -72, 5.0, .5, 7], [66.6, -13.6, 4.4, .4, 8], [95.5, -8.5, 5.0, .45, 9], [101, 4.5, 4.4, .6, 10], [17.5, -53, 4.0, .5, 11]];
/** 柵の外(南〜西)の低木の群落 */
export const SHRUB_BELTS = [{ line: FENCE_S, count: 40, side: '+z' }, { line: FENCE_W, count: 22, side: '-x' }];
/** 単独の低木 [x,z,半径,高さ,葉の種類] */
export const SHRUBS = [[-5.6, -3.8, 1.0, 1.1, 0], [6.9, -8.6, .9, .9, 1], [-6.2, -7.4, .9, 1.0, 0], [28.6, -39.6, 1.0, 1.0, 0], [30.2, -42.0, .9, .9, 1], [27.2, -43.2, 1.1, 1.2, 0], [31.4, -40.2, .8, .8, 0], [51.4, -5.0, .7, .75, 1], [62.8, -4.8, .6, .7, 0], [71.6, -7.2, .8, .8, 0], [93.4, -12.4, 1.2, 1.3, 0], [99.6, -8.2, 1.3, 1.5, 1], [102.2, 1.4, 1.4, 1.6, 0], [103, 6.4, 1.2, 1.3, 1], [90.4, -30, 1, 1.1, 0], [-13, -80, 1.3, 1.5, 0], [-14.6, -57, 1, 1.1, 1], [12, -62, 1.2, 1.3, 0]];
/** ススキの植え方(順番を変えると乱数がずれる) */
export const SUSUKI = [
  { kind: 'band', line: FENCE_S, count: 2500, far: 8.5 },
  { kind: 'band', line: FENCE_W.slice(0, 5), count: 1700, west: true, far: 8 },
  { kind: 'band', line: [[-14, 10], [-6, 10]], count: 160, far: 6 },
  { kind: 'fringe', line: FENCE_S, count: 900 },
  { kind: 'fringe', line: FENCE_W.slice(0, 5), count: 700, west: true },
  { kind: 'band', line: [[105, -14], [105.6, 9], [106, 14]], count: 320, far: 7 },
];
/** 芝を生やす範囲と高さの基準 */
export const GRASS_AREA = { x0: -44, z0: -100, w: 156, d: 132, nx: 312, nz: 264 }, GRASS_Y = 64;
const inBed = (x, z, m = 0) => { const dx = x - PLAZA.x, dz = z - PLAZA.z, r = Math.hypot(dx, dz), a = Math.atan2(dx, -dz) / D2R; return FBEDS.some(f => r > f.r0 - m && r < f.r1 + m && a > f.a0 - m * 3 && a < f.a1 + m * 3); };
/** 芝生密度: 0=舗装/建物 1=芝。縁は滑らか */
export function lawn(x, z) {
  if (!inPoly(x, z, SITE)) return 0; let k = 1; const cut = d => { k = Math.min(k, clamp(d / .35)); };
  cut(distPoly(x, z, PATH) - 1.72); cut(distPoly(x, z, PATH2) - 1.7); cut(Math.hypot(x - 38, z + 27) - (x > 44 || z < -36 ? 15 : 12.7)); if (inPoly(x, z, PARKING)) return 0; const [a, b] = toPav(x, z); cut(Math.max(Math.abs(a - 1.5) - 21.5, Math.abs(b) - 9.6)); cut(Math.max(Math.abs(x) - 4.1, Math.abs(z) - 3.2)); cut(Math.max(Math.abs(x - 32) - 2.9, Math.abs(z - .8) - 2.1)); { const c = Math.cos(.35), s = Math.sin(.35), u = x - 58, v = z + 6.5; cut(Math.max(Math.abs(u * c - v * s) - 4.75, Math.abs(u * s + v * c) - 3.75)); } cut(Math.max(Math.abs(x - 16) - 1.55, Math.abs(z - 4) - 1.1)); if (inBed(x, z, .1)) return 0;
  if (z < -36 && x > 28 || z < -14 && x > 50 && x < 64) k = 0; return k;
}
/** 敷地の外側で柵の近くは刈らない草むら(崖下は除く) */
export const roughGrass = (x, z, h) => !inPoly(x, z, SITE) && Math.min(distPoly(x, z, FENCE_S), distPoly(x, z, FENCE_W)) < 3.6 && h > 58;
