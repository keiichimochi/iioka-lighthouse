// 公園の設備部品(場所に依存しない)。配置はすべて引数。使い方は kit/README.md
import { THREE, At, M, V, rbox, uvY, cyl, pipe, rod, lathe, plate, heightAt, rng, lerp, D2R } from './util.js';
import { U } from '../core/shared.js';
const tone = (c, k) => c.map(v => v * k);
const LOGC = [.062, .045, .034], BLK = [.018, .018, .019];
/** 焦茶塗装の色 (paint 材質の頂点色) */
export const BRN = [.05, .032, .022];
const disc = (r, q) => { const g = new THREE.CircleGeometry(r, 36), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, lerp(q[0], q[2], u.getX(i)), lerp(1 - q[3], 1 - q[1], u.getY(i))); return g; };
/** 当たり判定の高さの基準[m]。省略時は置く場所の地表高 */
const yb = (base, x, z) => base ?? heightAt(x, z);

function logPost(r, h, rn) { // 切り口の面取り + わずかな凹凸
  const g = cyl(r * 1.03, r * .97, h, 14, false, 3), p = g.attributes.position, a = rn() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.atan2(z, x), top = y > h / 2 - .001, k = 1 + .035 * Math.sin(t * 3 + a + y * 2) + .02 * Math.sin(t * 5 - y * 5 + a); p.setXYZ(i, x * k, top && Math.hypot(x, z) > r * .5 ? y - .012 : y, z * k); } g.computeVertexNormals(); return g;
}
/** 擬木の柵。lines=[[[x,z],..],..]。乱数は lines 全体で1本なので、順番を変えると見た目が変わる */
export function logFences(b, mat, bl, lines, { seed = 11, ...o } = {}) {
  const rn = rng(seed), run = P => {
    const pts = []; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], [d, e] = P[i], L = Math.hypot(d - a, e - c), n = Math.max(1, Math.round(L / 1.95)); for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push([lerp(a, d, k / n), lerp(c, e, k / n)]); bl.push({ type: 'seg', x1: a, z1: c, x2: d, z2: e, r: .16, y0: heightAt(a, c) - 1, y1: heightAt(a, c) + 1.6 }); }
    const H = o.h || 1.12, top = pts.map(([x, z]) => { const y = heightAt(x, z), j = .02; b.add(mat, logPost(.082, H + .35, rn), M(x, y + H / 2 - .175, z, rn() * 6, (rn() - .5) * j, (rn() - .5) * j), tone(LOGC, .85 + rn() * .35)); return V(x, y, z); });
    for (let i = 1; i < top.length; i++) for (const h of o.rails || [.98, .64, .3]) { const a = top[i - 1].clone(), c = top[i].clone(), s = (rn() - .5) * .02; a.y += h + s; c.y += h + s; b.add(mat, rod(a, c, .05 + rn() * .006, 8), null, tone(LOGC, .8 + rn() * .5)); }
  };
  for (const P of lines) run(P);
}
/** 縦格子の金属フェンス(塩害)。pts=[[x,z],..] */
export function metalFence(b, mat, bl, pts) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [cx, cz] = pts[i], L = Math.hypot(cx - ax, cz - az), n = Math.round(L / 2), at = k => { const x = lerp(ax, cx, k), z = lerp(az, cz, k); return V(x, heightAt(x, z), z); }; bl.push({ type: 'seg', x1: ax, z1: az, x2: cx, z2: cz, r: .1, y0: heightAt(ax, az) - 1, y1: heightAt(ax, az) + 1.6 });
    for (let k = 0; k <= n; k++) { const p = at(k / n); b.add(mat, new THREE.BoxGeometry(.06, 1.25, .06), M(p.x, p.y + .5, p.z, Math.atan2(cx - ax, cz - az)), [.55, .56, .54]); if (k === n) break; const q = at((k + 1) / n); for (const h of [1.08, .16]) b.add(mat, rod(p.clone().setY(p.y + h), q.clone().setY(q.y + h), .021, 5), null, [.55, .56, .54]); for (let j = 1; j < 14; j++) { const s = p.clone().lerp(q, j / 14); b.add(mat, new THREE.CylinderGeometry(.007, .007, .92, 4, 1, true), M(s.x, s.y + .62, s.z), [.55, .56, .54]); } }
  }
}
/** 石柵: 角柱+2段の石の貫。posts=[[x,z,a],..] a=柱の向き[deg] (rotation.y = -a*D2R+π)。隣との a の差が maxGap 未満なら貫を渡す */
export function stoneFence(b, mat, bl, posts, { maxGap = 12 } = {}) {
  posts.forEach(([x, z, a], i) => { const y = heightAt(x, z), o = new At(b, x, z, -a * D2R + Math.PI); o.add(mat, rbox(.2, .92, .2, .018), M(0, .36, 0), [.36, .35, .33]).add(mat, new THREE.ConeGeometry(.135, .06, 4).rotateY(Math.PI / 4), M(0, .85, 0), [.36, .35, .33]); const n = posts[i + 1]; if (n && n[2] - a < maxGap) { for (const h of [.6, .28]) { const p = V(x, y + h, z), q = V(n[0], heightAt(n[0], n[1]) + h, n[1]), L = p.distanceTo(q), c = p.clone().add(q).multiplyScalar(.5); b.add(mat, rbox(L - .12, .11, .1, .012), M(c.x, c.y, c.z, -Math.atan2(q.z - p.z, q.x - p.x)), [.34, .33, .31]); } bl.push({ type: 'seg', x1: x, z1: z, x2: n[0], z2: n[1], r: .15, y0: y - 1, y1: y + 1.3 }); } });
}
/** 大型案内板: 黒い角柱2本+枠。盤面 2.3×1.95m。art=アトラス矩形 */
export function guideBoard(b, m, bl, { x, z, ry, art, base }) {
    const o = new At(b, x, z, ry), Y = yb(base, x, z); for (const s of [-1, 1]) o.add(m.paint, rbox(.15, 3.1, .15, .012), M(s * 1.26, 1.45, 0), BLK).add(m.paint, rbox(.17, .03, .17, .008), M(s * 1.26, 3.01, 0), BLK); o.add(m.paint, rbox(2.4, .09, .1, .008), M(0, 2.77, 0), BLK).add(m.paint, rbox(2.4, .09, .1, .008), M(0, .73, 0), BLK).add(m.steel, rbox(2.36, 2.0, .04, .004), M(0, 1.75, -.01), [.42, .42, .42]).add(m.sign, plate(2.3, 1.95, art), M(0, 1.75, .0125)); bl.push({ type: 'obb', x, z, hx: 1.4, hz: .15, rot: ry, y0: Y - 5, y1: Y + 3.5 });
}
/** 説明板: 焦茶の木調枠。盤面 1.32×0.88m */
export function explainBoard(b, m, bl, { x, z, ry, art, base }) {
    const o = new At(b, x, z, ry), Y = yb(base, x, z); for (const s of [-1, 1]) o.add(m.log, rbox(.13, 1.75, .13, .012), M(s * .86, .75, 0), [.085, .052, .034]); for (const h of [1.47, .5]) o.add(m.log, rbox(1.62, .08, .09, .008), M(0, h, 0), [.085, .052, .034]); o.add(m.steel, rbox(1.6, .9, .03, .003), M(0, .985, -.01), [.4, .4, .4]).add(m.sign, plate(1.32, .88, art), M(0, .985, .0075)); o.add(m.log, rbox(.14, .89, .034, .003), M(.73, .985, -.007), [.1, .07, .05]).add(m.log, rbox(.14, .89, .034, .003), M(-.73, .985, -.007), [.1, .07, .05]); bl.push({ type: 'obb', x, z, hx: .95, hz: .12, rot: ry, y0: Y - 5, y1: Y + 2 });
}
/** 低い黒御影の石碑(台座つき)。盤面 1.4×0.68m */
export function stele(b, m, bl, { x, z, ry, art, base }) {
    const o = new At(b, x, z, ry), Y = yb(base, x, z); o.add(m.concrete, rbox(2.1, .14, .7, .015), M(0, .02, 0), [.36, .35, .33]).add(m.black, rbox(1.9, .82, .26, .012), M(0, .5, 0), [.045, .045, .046]).add(m.signStone, plate(1.4, .68, art), M(-.05, .52, .1312)); bl.push({ type: 'obb', x, z, hx: 1, hz: .3, rot: ry, y0: Y - 5, y1: Y + 1.4 });
}
/** 天面を傾けた小石柱。盤面 0.24×0.17m。当たり判定なし */
export function stonePillar(b, m, { x, z, ry, art }) {
    const q = new At(b, x, z, ry); q.add(m.black, rbox(.3, .5, .3, .012), M(0, .2, 0), [.06, .06, .06]).add(m.steel, rbox(.3, .02, .3, .004), M(0, .47, .0, 0, .35), [.55, .55, .54]).add(m.sign, plate(.24, .17, art), M(0, .483, .0, 0, -Math.PI / 2 + .35));
}
/** 黒御影の地図モニュメント: 5.6×3.3m の基壇+碑+方位盤。盤面 2.6×1.3m。walk に基壇の歩行面を足す。
 *  正面は局所+z。(x,z) は基壇の中心から後ろへ 0.25m の点 */
export function mapMonument(b, m, bl, walk, { x, z, ry, art, base }) {
    const o = new At(b, x, z, ry), Y = yb(base, x, z), G = [.43, .43, .42]; o.add(m.concrete, rbox(5.6, .3, 3.3, .02), M(0, .04, .25), [.43, .38, .33]); // 基壇(天端 +.19)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) o.add(m.concrete, rbox(1.1, .02, 1.08, .004), M(-2.24 + i * 1.12, .195, -.85 + j * 1.1), [.44, .37, .31].map(v => v * (.93 + ((i * 7 + j * 5) % 5) * .035)));
    o.add(m.granite, rbox(3.5, .3, .95, .015), M(0, .35, -.35), G).add(m.granite, rbox(3.1, 1.75, .36, .015), M(0, 1.37, -.4), G).add(m.black, rbox(2.66, 1.36, .05, .004), M(0, 1.38, -.205), [.017, .017, .018]).add(m.signStone, plate(2.6, 1.3, art), M(0, 1.38, -.1785));
    const c = M(-2.15, .2, .55); const cy = (r0, r1, h, y, mt, cl) => o.add(mt, cyl(r0, r1, h, 28), c.clone().multiply(M(0, y, 0)), cl); cy(.26, .24, .5, .25, m.granite, G); cy(.31, .31, .08, .54, m.granite, G); cy(.27, .27, .012, .587, m.steel, [.6, .6, .58]); // 方位盤
    bl.push({ type: 'obb', x: x - Math.sin(ry) * .4, z: z - Math.cos(ry) * .4, hx: 1.75, hz: .5, rot: ry, y0: Y - 5, y1: Y + 2.5 }); const cp = V(-2.15, 0, .55).applyMatrix4(o.p); bl.push({ type: 'circle', x: cp.x, z: cp.z, r: .33, y0: Y - 5, y1: Y + 1 });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); w.applyMatrix4(o.p.clone().multiply(M(0, .205, .25))); walk.push(w);
}
/** 木製の説明板。盤面 1.06×1.0m */
export function woodBoard(b, m, bl, { x, z, ry, art, base }) {
    const o = new At(b, x, z, ry), Y = yb(base, x, z), W = [.3, .2, .11]; for (const s of [-1, 1]) o.add(m.wood, rbox(.09, 1.5, .09, .008), M(s * .36, .65, -.05), W); o.add(m.wood, rbox(1.12, 1.06, .05, .006), M(0, 1.22, 0), [.33, .23, .13]); for (const s of [-1, 1]) o.add(m.wood, rbox(.06, 1.12, .08, .006), M(s * .56, 1.22, .005), W).add(m.wood, rbox(1.18, .06, .08, .006), M(0, 1.22 + s * .54, .005), W); o.add(m.sign, plate(1.06, 1.0, art), M(0, 1.22, .0265)); bl.push({ type: 'obb', x, z, hx: .6, hz: .1, rot: ry, y0: Y - 5, y1: Y + 2 });
}
/** 鋼管2本脚の縦長パネル。盤面 0.76×1.02m */
export function postPanel(b, m, bl, { x, z, ry, art, base }) {
    const o = new At(b, x, z, ry), Y = yb(base, x, z); for (const s of [-1, 1]) o.add(m.steel, cyl(.03, .03, 1.75, 14), M(s * .42, .8, -.045), [.62, .62, .6]); o.add(m.white, rbox(.8, 1.08, .035, .006), M(0, 1.16, 0), [.72, .7, .66]).add(m.sign, plate(.76, 1.02, art), M(0, 1.16, .0195)); bl.push({ type: 'obb', x, z, hx: .47, hz: .1, rot: ry, y0: Y - 5, y1: Y + 2 });
}
/** 柵に付ける注意札(0.6×0.4m, 高さ0.84m)。list=[[x,z,ry],..] */
export function noticePlates(b, m, list, art) {
  for (const [x, z, a] of list) { const o = new At(b, x, z, a); o.add(m.white, rbox(.62, .42, .01, .003), M(0, .84, 0), [.7, .7, .66]).add(m.sign, plate(.6, .4, art), M(0, .84, .0065)); }
}
/** 背付き木製ベンチ(鋳鉄脚, 幅1.65m)。list=[[x,z,a],..] a=向き[deg] */
export function parkBenches(b, m, bl, list, { base } = {}) {
  const SL = [.36, .19, .085];
  for (const [x, z, a] of list) { // 背付き木製ベンチ(鋳鉄脚)
    const ry = -a * D2R + Math.PI, o = new At(b, x, z, ry), Y = yb(base, x, z); for (const s of [-1, 1]) { o.add(m.paint, pipe([V(s * .72, 0, .22), V(s * .72, .2, .2), V(s * .72, .4, .22), V(s * .72, .42, .0), V(s * .72, .42, -.17), V(s * .72, .62, -.24), V(s * .72, .86, -.3)], .02, 8, false, 5, .3), null, BLK).add(m.paint, pipe([V(s * .72, 0, -.26), V(s * .72, .2, -.2), V(s * .72, .41, -.14)], .02, 8), null, BLK).add(m.paint, pipe([V(s * .72, .42, .2), V(s * .72, .62, .24), V(s * .72, .64, .05), V(s * .72, .62, -.23)], .016, 8), null, BLK); }
    for (let i = 0; i < 5; i++) o.add(m.wood, rbox(1.65, .035, .075, .008), M(0, .455, .2 - i * .086), SL.map(v => v * (.85 + (i * 3 % 4) * .1))); for (let i = 0; i < 4; i++) o.add(m.wood, rbox(1.65, .075, .03, .008), M(0, .56 + i * .09, -.205 - i * .03, 0, -.3), SL.map(v => v * (.8 + (i * 5 % 4) * .12))); bl.push({ type: 'obb', x, z, hx: .85, hz: .32, rot: ry, y0: Y - 5, y1: Y + 1 });
  }
}
/** タイル台の箱型ベンチ(長さ1.5m)。list=[[x,z,ry],..] */
export function boxBenches(b, m, bl, list, { base } = {}) {
  for (const [x, z, ry] of list) { // 箱型ベンチ(s04)
    const o = new At(b, x, z, ry); o.add(m.tile, uvY(rbox(1.35, .38, .4, .012)), M(0, .17, 0), [.2, .085, .055]); for (let i = 0; i < 6; i++) o.add(m.wood, rbox(1.5, .035, .068, .007), M(0, .4, -.205 + i * .082), [.36, .34, .29]); bl.push({ type: 'obb', x, z, hx: .78, hz: .26, rot: ry, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 1 });
  }
}
/** 擬木のテーブル+長椅子2脚。list=[[x,z,ry],..] */
export function logTables(b, m, bl, list, { base } = {}) {
  for (const [x, z, ry] of list) { // 擬木テーブルセット
    const o = new At(b, x, z, ry), L = [.1, .068, .045], hf = r => new THREE.CylinderGeometry(r, r, 1.7, 14, 1, false, 0, Math.PI); for (const s of [-1, 0, 1]) { const y = s ? .4 : .72, w = s ? 1 : 2; for (let i = 0; i < w * 2 + (s ? 0 : 0); i++) o.add(m.log, rod(V(-.85, y, s * .72 + (i - w + .5) * .17), V(.85, y, s * .72 + (i - w + .5) * .17), .085, 12), null, L); for (const u of [-1, 1]) o.add(m.log, cyl(s ? .09 : .12, s ? .09 : .12, y + .1, 12), M(u * .55, y / 2 - .08, s * .72), L); } bl.push({ type: 'obb', x, z, hx: .95, hz: .95, rot: ry, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 1.5 });
  }
}
/** 鋼製格子の屑入れ。list=[[x,z,ry],..], art=表示札の矩形 */
export function trashBins(b, m, bl, list, { art, base } = {}) {
  for (const [x, z, ry] of list) { // 屑入れ
    const o = new At(b, x, z, ry); o.add(m.paint, rbox(.52, .05, .42, .008), M(0, .06, 0), BRN); for (const u of [-1, 1]) for (const w of [-1, 1]) o.add(m.paint, rbox(.04, .9, .04, .006), M(u * .24, .45, w * .19), BRN); for (let i = 0; i < 9; i++) for (const w of [-1, 1]) o.add(m.paint, cyl(.007, .007, .7, 6, true), M(-.2 + i * .05, .43, w * .195), BRN); for (let i = 0; i < 7; i++) for (const w of [-1, 1]) o.add(m.paint, cyl(.007, .007, .7, 6, true), M(w * .245, .43, -.15 + i * .05), BRN); o.add(m.dark, rbox(.42, .66, .32, .02), M(0, .42, 0), [.05, .06, .055]).add(m.paint, rbox(.58, .035, .48, .014), M(0, .92, 0), BRN).add(m.sign, plate(.26, .26, art), M(0, .55, .206)); bl.push({ type: 'obb', x, z, hx: .3, hz: .25, rot: ry, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 1 });
  }
}
/** 車止め: ステンレスのU字(幅0.7m)。list=[[x,z,ry],..] */
export function uBollards(b, m, bl, list, { base } = {}) {
  for (const [x, z, ry] of list) { const o = new At(b, x, z, ry); o.add(m.steel, pipe([V(-.35, -.1, 0), V(-.35, .55, 0), V(-.28, .72, 0), V(.28, .72, 0), V(.35, .55, 0), V(.35, -.1, 0)], .038, 12, false, 6, .35), null, [.62, .62, .6]); bl.push({ type: 'obb', x, z, hx: .4, hz: .06, rot: ry, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 1 }); }
}
/** 石の丸柱の車止め。list=[[x,z],..] */
export function stoneBollards(b, mat, bl, list, { base } = {}) {
  for (const [x, z] of list) { new At(b, x, z).add(mat, cyl(.13, .12, .7, 20), M(0, .27, 0), [.45, .44, .42]).add(mat, new THREE.SphereGeometry(.12, 20, 8, 0, 7, 0, Math.PI / 2), M(0, .62, 0, 0, 0, 0, 1, .4, 1), [.45, .44, .42]); bl.push({ type: 'circle', x, z, r: .15, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 1 }); }
}
/** 縁石。折れ線 P=[[x,z],..] を約0.6mの石に割り、地表の勾配に沿わせる */
export function curb(b, mat, P, { w = .12, h = .14, c = [.4, .39, .37] } = {}) { let e = 0; for (let i = 1; i < P.length; i++) { const [a, c0] = P[i - 1], [d, f] = P[i], L = Math.hypot(d - a, f - c0), n = Math.max(1, Math.round(L / .6)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(a, d, t), z = lerp(c0, f, t); e++; const s = .9 + (e * 37 % 11) * .02; b.add(mat, rbox(L / n - .008, h, w, .012), M(x, heightAt(x, z) + h * .28, z, -Math.atan2(f - c0, d - a), 0, Math.atan2(heightAt(lerp(a, d, t + .5 / n), lerp(c0, f, t + .5 / n)) - heightAt(lerp(a, d, t - .5 / n), lerp(c0, f, t - .5 / n)), L / n)), c.map(v => v * s)); } } }
/** マンホール蓋(直径0.84m)。list=[[x,z,ry],..] */
export function manholes(b, m, list) {
  for (const [x, z, ry] of list) { const o = new At(b, x, z, ry); o.add(m.concrete, cyl(.42, .42, .05, 32), M(0, .004, 0), [.33, .32, .3]).add(m.paint, lathe([[.31, 0], [.31, .034], [.29, .036], [.285, .03], [.27, .03], [.265, .036], [.2, .036], [.195, .03], [.13, .03], [.125, .036], [0, .036]].reverse(), 40), null, [.09, .08, .075]); for (let i = 0; i < 24; i++) o.add(m.paint, rbox(.05, .008, .012, .002), M(.232 * Math.cos(i * .2618), .036, .232 * Math.sin(i * .2618), -i * .2618), [.1, .09, .08]); }
}
/** カーブミラー。ry=鏡面の向き */
export function curveMirror(b, m, bl, { x, z, ry, base }) {
    const o = new At(b, x, z, ry), O = [.62, .2, .045]; o.add(m.white, cyl(.045, .045, 3, 14), M(0, 1.4, 0), O).add(m.white, lathe([[0, .0], [.2, .0], [.34, .03], [.42, .07], [.43, .1], [.415, .1]], 40), M(0, 2.6, -.02, 0, Math.PI / 2 + .12), O).add(m.chrome, new THREE.SphereGeometry(1.15, 40, 12, 0, 6.284, 0, .366), M(0, 2.6 + .13, -.99, 0, Math.PI / 2 + .12), [.85, .87, .88]).add(m.white, pipe([V(-.42, 2.62, .1), V(-.3, 2.98, .22), V(0, 3.07, .26), V(.3, 2.98, .22), V(.42, 2.62, .1)], .02, 8), null, O); bl.push({ type: 'circle', x, z, r: .1, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 3 });
}
/** バス停の標柱。round=丸看板の矩形, timetable=時刻表の矩形 */
export function busStop(b, m, bl, { x, z, ry, round, timetable, base }) {
    const o = new At(b, x, z, ry); o.add(m.concrete, cyl(.27, .22, .16, 24), M(0, .07, 0), [.38, .37, .35]).add(m.white, cyl(.03, .03, 2.45, 12), M(0, 1.25, 0), [.5, .52, .5]); for (const s of [0, Math.PI]) { const q = M(0, 0, 0, s); o.add(m.sign, disc(.29, round), q.clone().multiply(M(0, 2.32, .012))); o.add(m.sign, plate(.38, .66, timetable), q.clone().multiply(M(0, 1.45, .036))); } o.add(m.white, cyl(.305, .305, .02, 36), M(0, 2.32, 0, 0, Math.PI / 2), [.7, .7, .66]).add(m.white, rbox(.42, .7, .02, .004), M(0, 1.45, .022), [.5, .52, .5]).add(m.white, rbox(.42, .7, .02, .004), M(0, 1.45, -.022), [.5, .52, .5]); bl.push({ type: 'circle', x, z, r: .28, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 3 });
}
/** 駐車場の標識。盤面 0.62×0.62m */
export function parkingSign(b, m, bl, { x, z, ry, art, base }) {
  const o = new At(b, x, z, ry); o.add(m.steel, cyl(.03, .03, 2.7, 12), M(0, 1.25, 0), [.6, .6, .58]).add(m.white, rbox(.64, .64, .015, .004), M(0, 2.3, .035), [.6, .6, .6]).add(m.sign, plate(.62, .62, art), M(0, 2.3, .044)); bl.push({ type: 'circle', x, z, r: .08, y0: yb(base, x, z) - 5, y1: yb(base, x, z) + 3 });
}
/** 街灯。list=[{x,z,t:'tall'|'low',real}]。t=tall:高い白色LED / low:黒い公園灯。real=実光源を置く。返り値は PointLight[] (userData.I=全点灯時の強さ) */
export function lamps(b, m, bl, group, list, { base } = {}) {
  const pools = [];
  for (const l of list) {
    const o = new At(b, l.x, l.z, .3), y = o.y; bl.push({ type: 'circle', x: l.x, z: l.z, r: .12, y0: yb(base, l.x, l.z) - 5, y1: yb(base, l.x, l.z) + 9 }); let h, I, col = 0xf6f3ff;
    if (l.t === 'tall') { h = 6.3; I = 1.5; o.add(m.concrete, cyl(.24, .24, .12, 24), M(0, .03, 0), [.4, .39, .37]).add(m.paint, cyl(.085, .075, 1.1, 18), M(0, .55, 0), BLK).add(m.paint, cyl(.062, .045, h - 1.1, 16), M(0, 1.1 + (h - 1.1) / 2, 0), BLK).add(m.paint, cyl(.09, .09, .03, 18), M(0, .1, 0), BLK).add(m.paint, rbox(.07, .28, .012, .003), M(0, .55, .082), BLK); // 球形グローブの白色灯
      o.add(m.paint, cyl(.06, .13, .1, 24), M(0, h + .02, 0), BLK).add(m.lens, new THREE.SphereGeometry(.24, 28, 20), M(0, h + .27, 0), [30, 32, 34]).add(m.paint, new THREE.SphereGeometry(.246, 28, 6, 0, 6.284, 0, .75), M(0, h + .272, 0), BLK); h += .27; }
    else { h = 4.15; I = .42; o.add(m.concrete, cyl(.2, .2, .1, 24), M(0, .02, 0), [.4, .39, .37]).add(m.paint, cyl(.055, .055, .95, 16), M(0, .5, 0), BLK).add(m.paint, cyl(.038, .034, h - .95, 14), M(0, .95 + (h - .95) / 2, 0), BLK).add(m.paint, cyl(.075, .075, .02, 16), M(0, .08, 0), BLK); // 逆六角錐の灯具(t02)
      const P = i => i * Math.PI / 3, r1 = .24, r0 = .06, yb = h, yt = h + .25; o.add(m.paint, cyl(.045, .07, .05, 12), M(0, yb, 0), BLK).add(m.paint, new THREE.ConeGeometry(.27, .085, 6).rotateY(Math.PI / 6), M(0, yt + .06, 0), BLK).add(m.paint, new THREE.CylinderGeometry(.262, .262, .025, 6).rotateY(Math.PI / 6), M(0, yt + .008, 0), BLK).add(m.paint, new THREE.SphereGeometry(.022, 10, 8), M(0, yt + .115, 0), BLK);
      for (let i = 0; i < 6; i++) o.add(m.paint, rod(V(r0 * Math.cos(P(i)), yb + .02, r0 * Math.sin(P(i))), V(r1 * Math.cos(P(i)), yt, r1 * Math.sin(P(i))), .009, 6), null, BLK); o.add(m.lens, new THREE.CylinderGeometry(r1 * .93, r0 * .9, .225, 6, 1, true).rotateY(Math.PI / 6), M(0, h + .135, 0), [7, 7.2, 7.4]).add(m.lens, cyl(.04, .04, .15, 12), M(0, h + .14, 0), [26, 27, 28]); h += .12; }
    if (l.real) { const p = new THREE.PointLight(col, 0, l.t === 'tall' ? 48 : 26, 2); p.position.set(l.x, y + h - .32, l.z); p.userData.I = I; group.add(p); pools.push(p); }
  } return pools;
}
/** 地面に沿うデカール: 物の下の接地影(乗算) と 実光源を置かない灯の光溜まり(加算) */
export function decal(list, seg = 6) { const p = [], uv = [], ix = [], c = []; for (const [x, z, hx, hz, ry, k] of list) { const b = p.length / 3, C = Math.cos(ry), S = Math.sin(ry); for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const u = i / seg * 2 - 1, v = j / seg * 2 - 1, X = x + u * hx * C + v * hz * S, Z = z - u * hx * S + v * hz * C; p.push(X, heightAt(X, Z) + .028, Z); uv.push(u, v); c.push(k, hx, hz); } for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i; ix.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('kk', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; }
/** 接地影(乗算)。list=[[x,z,半幅hx,半奥行hz,ry,濃さk],..]。返り値の Mesh を group に足す */
export function contactShadow(list) {
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.MultiplyBlending, premultipliedAlpha: true, vertexShader: 'attribute vec3 kk;varying vec2 u;varying vec3 k;void main(){u=uv;k=kk;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 k;void main(){vec2 e=(1.-abs(u))*k.yz;float a=smoothstep(0.,.75,e.x)*smoothstep(0.,.75,e.y);gl_FragColor=vec4(vec3(1.-.5*k.x*a*a),1.);}' });
  const sd = new THREE.Mesh(decal(list), sm); sd.renderOrder = 1; sd.name = 'park:contact'; sd.userData.noGI = true; return sd;
}
/** 実光源を置かない街灯の光溜まり(加算, 半径11m・灯高4.1m相当)。list=[[x,z],..]。update で mesh.visible = uNight > .01 にする */
export function lightPool(list) {
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight }, vertexShader: 'attribute vec3 kk;varying vec2 u;varying vec3 k;void main(){u=uv;k=kk;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 k;uniform float uNight;void main(){float r=length(u)*k.y;float c=4.1/sqrt(r*r+16.8);float L=.3/(r*r+16.8)*c*.3183;gl_FragColor=vec4(vec3(.17,.155,.12)*vec3(.86,.94,1.)*L*uNight*smoothstep(1.,.45,length(u)),1.);}' });
  const gp = new THREE.Mesh(decal(list.map(([x, z]) => [x, z, 11, 11, 0, 1]), 14), gm); gp.renderOrder = 2; gp.name = 'park:pool'; gp.userData.noGI = true; return gp;
}
