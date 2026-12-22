import { THREE, M, V, rbox, uvY, cyl, pipe, rod, lathe, plate, heightAt, rng, lerp, smooth, D2R, clamp, distPoly } from './util.js';
export const FENCE_S = [[-6, 9], [20, 8.5], [45, 7.5], [60, 9], [80, 10], [105, 9]], FENCE_W = [[-6, 9], [-8, -5], [-12, -31], [-16, -52], [-20, -70], [-20.2, -88]];
export const PATH = [[3, -1], [20, -3.5], [48, -10], [58, -14]], PATH2 = [[60, -12], [68, -2], [74, 5], [80, 7], [87, 3], [89, -4], [87, -10]];
const tone = (c, k) => c.map(v => v * k);
const LOGC = [.062, .045, .034], BLK = [.018, .018, .019], BRN = [.05, .032, .022];
const disc = (r, q) => { const g = new THREE.CircleGeometry(r, 36), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, lerp(q[0], q[2], u.getX(i)), lerp(1 - q[3], 1 - q[1], u.getY(i))); return g; };
/** 局所座標で部品を積む */
export class At { constructor(b, x, z, ry = 0, y) { this.b = b; this.y = y ?? heightAt(x, z); this.p = M(x, this.y, z, ry); } add(mat, geo, m, c) { this.b.add(mat, geo, m ? this.p.clone().multiply(m) : this.p, c); return this; } }

function logPost(r, h, rn) { // 切り口の面取り + わずかな凹凸
  const g = cyl(r * 1.03, r * .97, h, 14, false, 3), p = g.attributes.position, a = rn() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.atan2(z, x), top = y > h / 2 - .001, k = 1 + .035 * Math.sin(t * 3 + a + y * 2) + .02 * Math.sin(t * 5 - y * 5 + a); p.setXYZ(i, x * k, top && Math.hypot(x, z) > r * .5 ? y - .012 : y, z * k); } g.computeVertexNormals(); return g;
}
export function fences(b, m, bl) {
  const rn = rng(11), run = (P, o = {}) => {
    const pts = []; for (let i = 1; i < P.length; i++) { const [a, c] = P[i - 1], [d, e] = P[i], L = Math.hypot(d - a, e - c), n = Math.max(1, Math.round(L / 1.95)); for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push([lerp(a, d, k / n), lerp(c, e, k / n)]); bl.push({ type: 'seg', x1: a, z1: c, x2: d, z2: e, r: .16, y0: heightAt(a, c) - 1, y1: heightAt(a, c) + 1.6 }); }
    const H = o.h || 1.12, top = pts.map(([x, z]) => { const y = heightAt(x, z), j = .02; b.add(m.log, logPost(.082, H + .35, rn), M(x, y + H / 2 - .175, z, rn() * 6, (rn() - .5) * j, (rn() - .5) * j), tone(LOGC, .85 + rn() * .35)); return V(x, y, z); });
    for (let i = 1; i < top.length; i++) for (const h of o.rails || [.98, .64, .3]) { const a = top[i - 1].clone(), c = top[i].clone(), s = (rn() - .5) * .02; a.y += h + s; c.y += h + s; b.add(m.log, rod(a, c, .05 + rn() * .006, 8), null, tone(LOGC, .8 + rn() * .5)); }
  };
  run(FENCE_S); run(FENCE_W); run([[-9.4, -36.5], [12, -41], [27.5, -46], [30, -48.4], [-5.6, -76.4], [-20.2, -88]]);
  // 駐車場東縁〜南東の金属フェンス(縦格子、塩害)
  const mf = [[84.5, -56], [98, -27.5], [103.5, -16], [105, -4], [105, 9]];
  for (let i = 1; i < mf.length; i++) {
    const [ax, az] = mf[i - 1], [cx, cz] = mf[i], L = Math.hypot(cx - ax, cz - az), n = Math.round(L / 2), at = k => { const x = lerp(ax, cx, k), z = lerp(az, cz, k); return V(x, heightAt(x, z), z); }; bl.push({ type: 'seg', x1: ax, z1: az, x2: cx, z2: cz, r: .1, y0: heightAt(ax, az) - 1, y1: heightAt(ax, az) + 1.6 });
    for (let k = 0; k <= n; k++) { const p = at(k / n); b.add(m.white, new THREE.BoxGeometry(.06, 1.25, .06), M(p.x, p.y + .5, p.z, Math.atan2(cx - ax, cz - az)), [.55, .56, .54]); if (k === n) break; const q = at((k + 1) / n); for (const h of [1.08, .16]) b.add(m.white, rod(p.clone().setY(p.y + h), q.clone().setY(q.y + h), .021, 5), null, [.55, .56, .54]); for (let j = 1; j < 14; j++) { const s = p.clone().lerp(q, j / 14); b.add(m.white, new THREE.CylinderGeometry(.007, .007, .92, 4, 1, true), M(s.x, s.y + .62, s.z), [.55, .56, .54]); } }
  }
  // 煉瓦広場南縁の石柵: 角柱(頂部を四角錐に)+石の貫
  const sp = []; for (let a = 128; a <= 214; a += 8.6) { if (a > 150 && a < 162) continue; const r = 13.1, x = 38 + r * Math.sin(a * D2R), z = -27 - r * Math.cos(a * D2R); sp.push([x, z, a]); }
  sp.forEach(([x, z, a], i) => { const y = heightAt(x, z), o = new At(b, x, z, -a * D2R + Math.PI); o.add(m.granite, rbox(.2, .92, .2, .018), M(0, .36, 0), [.36, .35, .33]).add(m.granite, new THREE.ConeGeometry(.135, .06, 4).rotateY(Math.PI / 4), M(0, .85, 0), [.36, .35, .33]); const n = sp[i + 1]; if (n && n[2] - a < 12) { for (const h of [.6, .28]) { const p = V(x, y + h, z), q = V(n[0], heightAt(n[0], n[1]) + h, n[1]), L = p.distanceTo(q), c = p.clone().add(q).multiplyScalar(.5); b.add(m.granite, rbox(L - .12, .11, .1, .012), M(c.x, c.y, c.z, -Math.atan2(q.z - p.z, q.x - p.x)), [.34, .33, .31]); } bl.push({ type: 'seg', x1: x, z1: z, x2: n[0], z2: n[1], r: .15, y0: y - 1, y1: y + 1.3 }); } });
}
export function bell(b, m, R, bl) {
  const x = 16, z = 4, o = new At(b, x, z, Math.PI + .1), W = [.72, .73, .72];
  o.add(m.clad, rbox(3.0, .3, 2.0, .03), M(0, .06, 0), [.42, .37, .31]).add(m.granite, rbox(2.5, .16, 1.5, .02), M(0, .28, 0), [.46, .45, .43]);
  // アーチ: 二重の丸鋼管 + つなぎ材
  for (const s of [-1, 1]) for (const [r, zz, t] of [[1.02, .11, .045], [1.02, -.11, .045], [.86, 0, .026]]) if (s > 0) { const p = [V(-r, .36, zz), V(-r, 1.3, zz), V(-r, 2.05, zz)]; for (let a = 165; a > 10; a -= 15) p.push(V(r * Math.cos(a * D2R), 2.15 + r * .98 * Math.sin(a * D2R), zz)); p.push(V(r, 2.05, zz), V(r, 1.3, zz), V(r, .36, zz)); o.add(m.white, pipe(p, t, 10, false, 2), null, W); }
  for (const s of [-1, 1]) { for (const h of [.75, 1.2, 1.65, 2.1]) o.add(m.white, rod(V(s * 1.02, h, -.11), V(s * 1.02, h, .11), .018, 8), null, W).add(m.white, rod(V(s * 1.02, h, 0), V(s * .86, h, 0), .014, 8), null, W); o.add(m.steel, cyl(.13, .13, .02, 24), M(s * 1.02, .37, 0, 0, 0, 0, 1, 1, 1.7), [.6, .6, .59]); for (const q of [-1, 1]) for (const u of [-1, 1]) o.add(m.steel, cyl(.012, .012, .03, 6), M(s * 1.02 + u * .09, .39, q * .17), [.5, .5, .5]); }
  for (let a = 20; a <= 160; a += 20) { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); o.add(m.white, rod(V(1.02 * c, 2.15 + s, -.11), V(1.02 * c, 2.15 + s, .11), .016, 8), null, W).add(m.white, rod(V(1.02 * c, 2.15 + s, 0), V(.86 * c, 2.15 + .845 * s, 0), .012, 6), null, W); }
  // 頂部の小さな星形飾りと吊り金具
  o.add(m.steel, rod(V(0, 2.99, 0), V(0, 2.74, 0), .017, 10), null, [.6, .6, .58]).add(m.steel, new THREE.TorusGeometry(.045, .012, 8, 20), M(0, 2.72, 0), [.6, .6, .58]).add(m.steel, rod(V(-.86 * .5, 2.15 + .845 * .866, 0), V(.43, 2.15 + .845 * .866, 0), .026, 10), null, [.62, .62, .6]).add(m.white, rod(V(0, 3.14, 0), V(0, 3.46, 0), .018, 8, .006), null, W).add(m.white, new THREE.SphereGeometry(.05, 16, 12), M(0, 3.24, 0), W);
  // 鐘: 竜頭・肩・胴のくびれ・裾の駒爪・帯
  const s = 1.22, pf = [[.0, .485], [.03, .485], [.05, .475], [.052, .45], [.09, .44], [.125, .42], [.143, .392], [.15, .355], [.153, .345], [.158, .345], [.159, .333], [.154, .33], [.158, .28], [.166, .22], [.177, .165], [.181, .16], [.186, .16], [.188, .147], [.184, .143], [.2, .1], [.222, .052], [.241, .02], [.247, .006], [.243, 0], [.232, .002], [.215, .04], [.19, .1], [.165, .18], [.148, .3], [.135, .37], [.09, .415], [0, .425]].map(p => [p[0] * s, p[1] * s]).reverse();
  o.add(m.bronze, lathe(pf, 56), M(0, 2.09, 0)); o.add(m.bronze, new THREE.TorusGeometry(.04, .015, 8, 18), M(0, 2.705, 0, Math.PI / 2));
  o.add(m.steel, rod(V(0, 2.6, 0), V(.012, 2.13, .01), .012, 8), null, [.3, .28, .25]).add(m.bronze, new THREE.SphereGeometry(.052, 18, 14), M(.012, 2.1, .01)).add(m.rope, pipe([V(.012, 2.06, .01), V(.02, 1.8, .015), V(.005, 1.5, .02), V(.02, 1.22, .01)], .013, 8, false, 14), null, [.42, .33, .2]).add(m.rope, new THREE.SphereGeometry(.027, 12, 10), M(.02, 1.21, .01, 0, 0, 0, 1, 1.4, 1), [.4, .3, .18]).add(m.rope, cyl(.012, .026, .11, 10), M(.02, 1.13, .01, 0, Math.PI), [.4, .3, .18]);
  // 斜面銘板の石
  const st = new THREE.Shape(); st.moveTo(-.2, 0); st.lineTo(.2, 0); st.lineTo(.2, .5); st.lineTo(-.2, .78); const eg = new THREE.ExtrudeGeometry(st, { depth: .62, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }).translate(0, 0, -.31).rotateY(-Math.PI / 2);
  o.add(m.granite, eg, M(1.95, -.05, .35), [.45, .44, .43]); o.add(m.sign, plate(.52, .37, R.nami), M(1.95, .612, .345, 0, -55 * D2R, 0));
  bl.push({ type: 'obb', x, z, hx: 1.5, hz: 1, rot: Math.PI + .1, y0: 60, y1: 69 });
}
export function statuePed(b, m, R, bl, x, z, ry, seed) { // 割肌の側面 + 磨いた天端
  const o = new At(b, x, z, ry), h = .98, w = 1.0, d = .86; const g = new THREE.BoxGeometry(w, h, d, 16, 16, 14), p = g.attributes.position, rn = rng(seed); const f = (a, b, c) => Math.sin(a * 7.1 + seed) * Math.sin(b * 6.3 + 1) * .012 + Math.sin(a * 23 + b * 17 + seed) * .004 + Math.sin(c * 19 - b * 29) * .004;
  for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const t = (Y / h + .5), top = Y > h / 2 - .02 ? .0 : 1; const n = f(X + Z, Y, X - Z) * top; if (Math.abs(X) > w / 2 - .001) X += Math.sign(X) * (n - .012 * (1 - top)); if (Math.abs(Z) > d / 2 - .001) Z += Math.sign(Z) * (n * .6 - .012 * (1 - top)); p.setXYZ(i, X * lerp(1.05, 1, t), Y, Z * lerp(1.04, 1, t)); } g.computeVertexNormals();
  o.add(m.granite, g, M(0, h / 2 - .06, 0), [.5, .5, .48]); o.add(m.black, rbox(.31, .48, .02, .004), M(.02, .5, d / 2 + .016), [.02, .02, .021]); o.add(m.signStone, plate(.29, .455, R.plaque), M(.02, .5, d / 2 + .0275)); bl.push({ type: 'obb', x, z, hx: .55, hz: .47, rot: ry, y0: 60, y1: 67.5 }); return o.p.clone().multiply(M(0, h - .062, 0));
}
export function signs(b, m, R, bl, walk) {
  const RY = Math.PI + .27;
  { // 大型観光案内板: 黒い角柱2本+枠
    const x = 42, z = 3, o = new At(b, x, z, RY); for (const s of [-1, 1]) o.add(m.paint, rbox(.15, 3.1, .15, .012), M(s * 1.26, 1.45, 0), BLK).add(m.paint, rbox(.17, .03, .17, .008), M(s * 1.26, 3.01, 0), BLK); o.add(m.paint, rbox(2.4, .09, .1, .008), M(0, 2.77, 0), BLK).add(m.paint, rbox(2.4, .09, .1, .008), M(0, .73, 0), BLK).add(m.steel, rbox(2.36, 2.0, .04, .004), M(0, 1.75, -.01), [.42, .42, .42]).add(m.sign, plate(2.3, 1.95, R.kanko), M(0, 1.75, .0125)); bl.push({ type: 'obb', x, z, hx: 1.4, hz: .15, rot: RY, y0: 60, y1: 68.5 });
  }
  { // 刑部岬 説明板: 焦茶の木調枠
    const x = 46.2, z = 1.95, o = new At(b, x, z, RY); for (const s of [-1, 1]) o.add(m.log, rbox(.13, 1.75, .13, .012), M(s * .86, .75, 0), [.085, .052, .034]); for (const h of [1.47, .5]) o.add(m.log, rbox(1.62, .08, .09, .008), M(0, h, 0), [.085, .052, .034]); o.add(m.steel, rbox(1.6, .9, .03, .003), M(0, .985, -.01), [.4, .4, .4]).add(m.sign, plate(1.32, .88, R.gyobu), M(0, .985, .0075)); o.add(m.log, rbox(.14, .89, .034, .003), M(.73, .985, -.007), [.1, .07, .05]).add(m.log, rbox(.14, .89, .034, .003), M(-.73, .985, -.007), [.1, .07, .05]); bl.push({ type: 'obb', x, z, hx: .95, hz: .12, rot: RY, y0: 60, y1: 67 });
  }
  { // 低い石碑 + 小石柱
    const o = new At(b, 50, 1.3, RY); o.add(m.concrete, rbox(2.1, .14, .7, .015), M(0, .02, 0), [.36, .35, .33]).add(m.black, rbox(1.9, .82, .26, .012), M(0, .5, 0), [.045, .045, .046]).add(m.signStone, plate(1.4, .68, R.stone), M(-.05, .52, .1312)); bl.push({ type: 'obb', x: 50, z: 1.3, hx: 1, hz: .3, rot: RY, y0: 60, y1: 66.4 });
    const q = new At(b, 48.35, 1.85, RY); q.add(m.black, rbox(.3, .5, .3, .012), M(0, .2, 0), [.06, .06, .06]).add(m.steel, rbox(.3, .02, .3, .004), M(0, .47, .0, 0, .35), [.55, .55, .54]).add(m.sign, plate(.24, .17, R.nami), M(0, .483, .0, 0, -Math.PI / 2 + .35));
  }
  { // 黒御影の地図モニュメント
    const x = 32, z = 1, ry = Math.PI + .2, o = new At(b, x, z, ry), G = [.43, .43, .42]; o.add(m.concrete, rbox(5.6, .3, 3.3, .02), M(0, .04, .25), [.43, .38, .33]); // 基壇(天端 +.19)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) o.add(m.concrete, rbox(1.1, .02, 1.08, .004), M(-2.24 + i * 1.12, .195, -.85 + j * 1.1), [.44, .37, .31].map(v => v * (.93 + ((i * 7 + j * 5) % 5) * .035)));
    o.add(m.granite, rbox(3.5, .3, .95, .015), M(0, .35, -.35), G).add(m.granite, rbox(3.1, 1.75, .36, .015), M(0, 1.37, -.4), G).add(m.black, rbox(2.66, 1.36, .05, .004), M(0, 1.38, -.205), [.017, .017, .018]).add(m.signStone, plate(2.6, 1.3, R.monu), M(0, 1.38, -.1785));
    const c = M(-2.15, .2, .55); const cy = (r0, r1, h, y, mt, cl) => o.add(mt, cyl(r0, r1, h, 28), c.clone().multiply(M(0, y, 0)), cl); cy(.26, .24, .5, .25, m.granite, G); cy(.31, .31, .08, .54, m.granite, G); cy(.27, .27, .012, .587, m.steel, [.6, .6, .58]); // 方位盤
    bl.push({ type: 'obb', x: x - Math.sin(ry) * .4, z: z - Math.cos(ry) * .4, hx: 1.75, hz: .5, rot: ry, y0: 60, y1: 67.5 }); const cp = V(-2.15, 0, .55).applyMatrix4(o.p); bl.push({ type: 'circle', x: cp.x, z: cp.z, r: .33, y0: 60, y1: 66 });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); w.applyMatrix4(o.p.clone().multiply(M(0, .205, .25))); walk.push(w);
  }
  { // 灯台の木製説明板(c2)
    const x = 4.4, z = 3.1, ry = Math.PI / 2 + .5, o = new At(b, x, z, ry), W = [.3, .2, .11]; for (const s of [-1, 1]) o.add(m.wood, rbox(.09, 1.5, .09, .008), M(s * .36, .65, -.05), W); o.add(m.wood, rbox(1.12, 1.06, .05, .006), M(0, 1.22, 0), [.33, .23, .13]); for (const s of [-1, 1]) o.add(m.wood, rbox(.06, 1.12, .08, .006), M(s * .56, 1.22, .005), W).add(m.wood, rbox(1.18, .06, .08, .006), M(0, 1.22 + s * .54, .005), W); o.add(m.sign, plate(1.06, 1.0, R.toudai), M(0, 1.22, .0265)); bl.push({ type: 'obb', x, z, hx: .6, hz: .1, rot: ry, y0: 60, y1: 67 });
  }
  { // 恋する灯台
    const x = 7.6, z = 2.3, ry = Math.PI - .15, o = new At(b, x, z, ry); for (const s of [-1, 1]) o.add(m.steel, cyl(.03, .03, 1.75, 14), M(s * .42, .8, -.045), [.62, .62, .6]); o.add(m.white, rbox(.8, 1.08, .035, .006), M(0, 1.16, 0), [.72, .7, .66]).add(m.sign, plate(.76, 1.02, R.koi), M(0, 1.16, .0195)); bl.push({ type: 'obb', x, z, hx: .47, hz: .1, rot: ry, y0: 60, y1: 67 });
  }
  // 柵の注意札
  for (const [x, z, ry] of [[-6.45, 5.8, 0], [27, 8.1, 0], [63, 9.05, 0], [-13.2, -38, 0], [90, 9.45, 0]]) { const a = x < 0 ? Math.PI / 2 + .1 : Math.PI, o = new At(b, x + (x < 0 ? .16 : 0), z - (x < 0 ? 0 : .12), a); o.add(m.white, rbox(.62, .42, .01, .003), M(0, .84, 0), [.7, .7, .66]).add(m.sign, plate(.6, .4, R.danger), M(0, .84, .0065)); }
}
export const BENCH = [[40.6, -38.3, 200], [43.4, -36.8, 215], [45.9, -34.4, 232]];
export function furniture(b, m, R, bl) {
  const SL = [.36, .19, .085];
  for (const [x, z, a] of BENCH) { // 背付き木製ベンチ(鋳鉄脚)
    const ry = -a * D2R + Math.PI, o = new At(b, x, z, ry); for (const s of [-1, 1]) { o.add(m.paint, pipe([V(s * .72, 0, .22), V(s * .72, .2, .2), V(s * .72, .4, .22), V(s * .72, .42, .0), V(s * .72, .42, -.17), V(s * .72, .62, -.24), V(s * .72, .86, -.3)], .02, 8, false, 5, .3), null, BLK).add(m.paint, pipe([V(s * .72, 0, -.26), V(s * .72, .2, -.2), V(s * .72, .41, -.14)], .02, 8), null, BLK).add(m.paint, pipe([V(s * .72, .42, .2), V(s * .72, .62, .24), V(s * .72, .64, .05), V(s * .72, .62, -.23)], .016, 8), null, BLK); }
    for (let i = 0; i < 5; i++) o.add(m.wood, rbox(1.65, .035, .075, .008), M(0, .455, .2 - i * .086), SL.map(v => v * (.85 + (i * 3 % 4) * .1))); for (let i = 0; i < 4; i++) o.add(m.wood, rbox(1.65, .075, .03, .008), M(0, .56 + i * .09, -.205 - i * .03, 0, -.3), SL.map(v => v * (.8 + (i * 5 % 4) * .12))); bl.push({ type: 'obb', x, z, hx: .85, hz: .32, rot: ry, y0: 60, y1: 66 });
  }
  for (const [x, z, ry] of [[11, 6.6, 0], [30, 5.9, .02], [38.5, 5.4, -.03], [10, -46.2, .2], [-9.5, -60, 1.7]]) { // 箱型ベンチ(s04)
    const o = new At(b, x, z, ry); o.add(m.tile, uvY(rbox(1.35, .38, .4, .012)), M(0, .17, 0), [.2, .085, .055]); for (let i = 0; i < 6; i++) o.add(m.wood, rbox(1.5, .035, .068, .007), M(0, .4, -.205 + i * .082), [.36, .34, .29]); bl.push({ type: 'obb', x, z, hx: .78, hz: .26, rot: ry, y0: 60, y1: 66 });
  }
  for (const [x, z, ry] of [[3, -64, .4], [12.5, -53.5, -.3]]) { // 擬木テーブルセット
    const o = new At(b, x, z, ry), L = [.1, .068, .045], hf = r => new THREE.CylinderGeometry(r, r, 1.7, 14, 1, false, 0, Math.PI); for (const s of [-1, 0, 1]) { const y = s ? .4 : .72, w = s ? 1 : 2; for (let i = 0; i < w * 2 + (s ? 0 : 0); i++) o.add(m.log, rod(V(-.85, y, s * .72 + (i - w + .5) * .17), V(.85, y, s * .72 + (i - w + .5) * .17), .085, 12), null, L); for (const u of [-1, 1]) o.add(m.log, cyl(s ? .09 : .12, s ? .09 : .12, y + .1, 12), M(u * .55, y / 2 - .08, s * .72), L); } bl.push({ type: 'obb', x, z, hx: .95, hz: .95, rot: ry, y0: 60, y1: 66.5 });
  }
  for (const [x, z, ry] of [[47.9, -32.2, 1.2], [53.2, -9.2, .35]]) { // 屑入れ
    const o = new At(b, x, z, ry); o.add(m.paint, rbox(.52, .05, .42, .008), M(0, .06, 0), BRN); for (const u of [-1, 1]) for (const w of [-1, 1]) o.add(m.paint, rbox(.04, .9, .04, .006), M(u * .24, .45, w * .19), BRN); for (let i = 0; i < 9; i++) for (const w of [-1, 1]) o.add(m.paint, cyl(.007, .007, .7, 6, true), M(-.2 + i * .05, .43, w * .195), BRN); for (let i = 0; i < 7; i++) for (const w of [-1, 1]) o.add(m.paint, cyl(.007, .007, .7, 6, true), M(w * .245, .43, -.15 + i * .05), BRN); o.add(m.dark, rbox(.42, .66, .32, .02), M(0, .42, 0), [.05, .06, .055]).add(m.paint, rbox(.58, .035, .48, .014), M(0, .92, 0), BRN).add(m.sign, plate(.26, .26, R.trash), M(0, .55, .206)); bl.push({ type: 'obb', x, z, hx: .3, hz: .25, rot: ry, y0: 60, y1: 66 });
  }
  // 車止め(園路入口): ステンレスのU字と石の円柱
  for (const [x, z, ry] of [[57.8, -16.6, .75], [59.4, -14.9, .75]]) { const o = new At(b, x, z, ry); o.add(m.steel, pipe([V(-.35, -.1, 0), V(-.35, .55, 0), V(-.28, .72, 0), V(.28, .72, 0), V(.35, .55, 0), V(.35, -.1, 0)], .038, 12, false, 6, .35), null, [.62, .62, .6]); bl.push({ type: 'obb', x, z, hx: .4, hz: .06, rot: ry, y0: 60, y1: 66 }); }
  for (let i = 0; i < 3; i++) { const a = (68 + i * 4) * D2R, x = 38 + 15.4 * Math.sin(a), z = -27 - 15.4 * Math.cos(a); new At(b, x, z).add(m.granite, cyl(.13, .12, .7, 20), M(0, .27, 0), [.45, .44, .42]).add(m.granite, new THREE.SphereGeometry(.12, 20, 8, 0, 7, 0, Math.PI / 2), M(0, .62, 0, 0, 0, 0, 1, .4, 1), [.45, .44, .42]); bl.push({ type: 'circle', x, z, r: .15, y0: 60, y1: 66 }); }
  // 花壇・園路の縁石
  const curb = (P, w = .12, h = .14, c = [.4, .39, .37]) => { let e = 0; for (let i = 1; i < P.length; i++) { const [a, c0] = P[i - 1], [d, f] = P[i], L = Math.hypot(d - a, f - c0), n = Math.max(1, Math.round(L / .6)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(a, d, t), z = lerp(c0, f, t); e++; const s = .9 + (e * 37 % 11) * .02; b.add(m.concrete, rbox(L / n - .008, h, w, .012), M(x, heightAt(x, z) + h * .28, z, -Math.atan2(f - c0, d - a), 0, Math.atan2(heightAt(lerp(a, d, t + .5 / n), lerp(c0, f, t + .5 / n)) - heightAt(lerp(a, d, t - .5 / n), lerp(c0, f, t - .5 / n)), L / n)), c.map(v => v * s)); } } };
  for (const f of FBEDS) curb([...arc(f.r0, f.a0, f.a1), ...arc(f.r1, f.a0, f.a1).reverse(), arc(f.r0, f.a0, f.a1)[0]]);
  // マンホール
  for (const [x, z] of [[41.5, -10.9], [27, -7.7], [70.4, -5.2], [62.5, -33]]) { const o = new At(b, x, z, x); o.add(m.concrete, cyl(.42, .42, .05, 32), M(0, .004, 0), [.33, .32, .3]).add(m.paint, lathe([[.31, 0], [.31, .034], [.29, .036], [.285, .03], [.27, .03], [.265, .036], [.2, .036], [.195, .03], [.13, .03], [.125, .036], [0, .036]].reverse(), 40), null, [.09, .08, .075]); for (let i = 0; i < 24; i++) o.add(m.paint, rbox(.05, .008, .012, .002), M(.232 * Math.cos(i * .2618), .036, .232 * Math.sin(i * .2618), -i * .2618), [.1, .09, .08]); }
  { // カーブミラー
    const x = 61.6, z = -19.2, o = new At(b, x, z, .9), O = [.62, .2, .045]; o.add(m.white, cyl(.045, .045, 3, 14), M(0, 1.4, 0), O).add(m.white, lathe([[0, .0], [.2, .0], [.34, .03], [.42, .07], [.43, .1], [.415, .1]], 40), M(0, 2.6, -.02, 0, Math.PI / 2 + .12), O).add(m.chrome, new THREE.SphereGeometry(1.15, 40, 12, 0, 6.284, 0, .366), M(0, 2.6 + .13, -.99, 0, Math.PI / 2 + .12), [.85, .87, .88]).add(m.white, pipe([V(-.42, 2.62, .1), V(-.3, 2.98, .22), V(0, 3.07, .26), V(.3, 2.98, .22), V(.42, 2.62, .1)], .02, 8), null, O); bl.push({ type: 'circle', x, z, r: .1, y0: 60, y1: 68 });
  }
  { // バス停
    const x = 52.3, z = -41.3, o = new At(b, x, z, .8); o.add(m.concrete, cyl(.27, .22, .16, 24), M(0, .07, 0), [.38, .37, .35]).add(m.white, cyl(.03, .03, 2.45, 12), M(0, 1.25, 0), [.5, .52, .5]); for (const s of [0, Math.PI]) { const q = M(0, 0, 0, s); o.add(m.sign, disc(.29, R.busR), q.clone().multiply(M(0, 2.32, .012))); o.add(m.sign, plate(.38, .66, R.bus), q.clone().multiply(M(0, 1.45, .036))); } o.add(m.white, cyl(.305, .305, .02, 36), M(0, 2.32, 0, 0, Math.PI / 2), [.7, .7, .66]).add(m.white, rbox(.42, .7, .02, .004), M(0, 1.45, .022), [.5, .52, .5]).add(m.white, rbox(.42, .7, .02, .004), M(0, 1.45, -.022), [.5, .52, .5]); bl.push({ type: 'circle', x, z, r: .28, y0: 60, y1: 68 });
  }
  { const x = 62.5, z = -26, o = new At(b, x, z, -1.2); o.add(m.steel, cyl(.03, .03, 2.7, 12), M(0, 1.25, 0), [.6, .6, .58]).add(m.white, rbox(.64, .64, .015, .004), M(0, 2.3, .035), [.6, .6, .6]).add(m.sign, plate(.62, .62, R.park), M(0, 2.3, .044)); bl.push({ type: 'circle', x, z, r: .08, y0: 60, y1: 68 }); }
}
export const arc = (r, a0, a1, st = 3) => { const o = [], n = Math.ceil(Math.abs(a1 - a0) / st); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * D2R; o.push([38 + r * Math.sin(a), -27 - r * Math.cos(a)]); } return o; };
/** 花壇(煉瓦広場中心からの極座標): 北〜北東の弧と東の弧 */
export const FBEDS = [{ r0: 15.2, r1: 19.4, a0: -10, a1: 65 }, { r0: 15.0, r1: 18.2, a0: 79, a1: 122 }];
export function toilet(b, m, R, bl) {
  const x = 58, z = -6.5, ry = .35, o = new At(b, x, z, ry, heightAt(x, z) + .02), W = 6.6, D = 4.6, H = 2.45, BR = [.21, .085, .055], DK = [.02, .018, .016];
  const wall = (len, holes) => { const s = new THREE.Shape(); s.moveTo(-len / 2, -.3); s.lineTo(len / 2, -.3); s.lineTo(len / 2, H); s.lineTo(-len / 2, H); for (const h of holes) { const p = new THREE.Path(); if (h.arch) { p.moveTo(h.x - h.w / 2, h.y); p.lineTo(h.x - h.w / 2, h.y + h.h - h.w / 2); p.absarc(h.x, h.y + h.h - h.w / 2, h.w / 2, Math.PI, 0, true); p.lineTo(h.x + h.w / 2, h.y); } else { p.moveTo(h.x - h.w / 2, h.y); p.lineTo(h.x - h.w / 2, h.y + h.h); p.lineTo(h.x + h.w / 2, h.y + h.h); p.lineTo(h.x + h.w / 2, h.y); } s.holes.push(p); } return new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: false, curveSegments: 16 }); };
  // 北面(園路側)に二つのアーチ入口
  const N = [{ x: -1.7, y: .02, w: 1.15, h: 2.1, arch: 1 }, { x: 1.7, y: .02, w: 1.15, h: 2.1, arch: 1 }, { x: 0, y: 1.55, w: .7, h: .5 }], win = [{ x: -1.2, y: 1.7, w: .9, h: .42 }, { x: .9, y: 1.7, w: .9, h: .42 }];
  o.add(m.tile, wall(W, N), M(0, 0, -D / 2 + .2, Math.PI), BR).add(m.tile, wall(W, [{ x: -2, y: 1.7, w: .9, h: .42 }, { x: 0, y: 1.7, w: .9, h: .42 }, { x: 2, y: 1.7, w: .9, h: .42 }]), M(0, 0, D / 2 - .2), BR).add(m.tile, wall(D, win), M(W / 2 - .2, 0, 0, Math.PI / 2), BR).add(m.tile, wall(D, win), M(-W / 2 + .2, 0, 0, -Math.PI / 2), BR);
  o.add(m.concrete, rbox(W + 1.2, .3, D + 1.2, .02), M(0, -.1, 0), [.36, .34, .32]).add(m.concrete, rbox(W - .3, .02, D - .3, .001), M(0, H - .02, 0), [.5, .5, .48]);
  for (const s of [-1, 1]) { o.add(m.tile, uvY(rbox(.14, 2.1, 2.7, .01)), M(s * .95, 1.05, -.3), [.36, .3, .25]).add(m.concrete, rbox(1.35, 2.1, .1, .01), M(s * 1.7, 1.05, -.6), [.5, .48, .44]); o.add(m.sign, plate(.24, .24, s < 0 ? R.woman : R.man), M(s * .86, 1.62, -D / 2 - .012, Math.PI)); o.add(m.white, rbox(.62, .1, .16, .02), M(s * 1.7, 2.3, -1.4), [.7, .7, .68]).add(m.lens, rbox(.56, .02, .12, .006), M(s * 1.7, 2.245, -1.4), [4.2, 3.9, 3.3]); }
  o.add(m.sign, plate(.76, .38, R.wcs), M(-W / 2 - .012, 1.35, -.6, -Math.PI / 2)).add(m.dark, rbox(W - .5, .02, D - .5, .001), M(0, .06, 0), [.16, .15, .14]);
  const louver = (px, pz, r) => { const q = M(px, 1.91, pz, r); o.add(m.glass, rbox(.86, .4, .02, .002), q.clone().multiply(M(0, 0, -.08))); for (const u of [-1, 1]) o.add(m.paint, rbox(.03, .44, .06, .004), q.clone().multiply(M(u * .45, 0, 0)), BRN).add(m.paint, rbox(.93, .03, .06, .004), q.clone().multiply(M(0, u * .215, 0)), BRN); o.add(m.paint, rbox(.025, .42, .04, .004), q, BRN); };
  for (const u of [-2, 0, 2]) louver(u, D / 2, 0); for (const s of [-1, 1]) for (const u of [-1.2, .9]) louver(s * W / 2, -s * u, s * Math.PI / 2);
  // 寄棟屋根(緩勾配・軒の出 .55)+ 破風・樋
  const ew = W / 2 + .55, ed = D / 2 + .55, rh = 1.05, rl = ew - ed * .95, y0 = H - .02, pv = [], nu = [], uv = [], quad = (A, B, C, Dd) => { const n = B.clone().sub(A).cross(Dd.clone().sub(A)).normalize(), e = B.clone().sub(A).normalize(), f = n.clone().cross(e); for (const p of [A, B, C, A, C, Dd]) { pv.push(p.x, p.y, p.z); nu.push(n.x, n.y, n.z); const d = p.clone().sub(A); uv.push(d.dot(e), d.dot(f)); } };
  const a = V(-ew, y0, ed), bb = V(ew, y0, ed), c = V(ew, y0, -ed), d = V(-ew, y0, -ed), r0 = V(-rl, y0 + rh, 0), r1 = V(rl, y0 + rh, 0); quad(a, bb, r1, r0); quad(c, d, r0, r1); quad(bb, c, r1, r1.clone().add(V(0, 0, -1e-4))); quad(d, a, r0, r0.clone().add(V(0, 0, 1e-4)));
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(nu, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.add(m.roof, rg, null, [.085, .06, .05]);
  o.add(m.concrete, rbox(ew * 2 - .06, .05, ed * 2 - .06, .005), M(0, y0 - .03, 0), [.42, .38, .34]); for (const s of [-1, 1]) o.add(m.paint, rbox(ew * 2 + .06, .16, .05, .01), M(0, y0 - .02, s * ed), BRN).add(m.paint, rbox(.05, .16, ed * 2 + .06, .01), M(s * ew, y0 - .02, 0), BRN).add(m.paint, cyl(.035, .035, H - .1, 10), M(s * (W / 2 - .1), H / 2 - .1, D / 2 + .06), BRN); o.add(m.paint, rod(r0, r1, .055, 8), null, BRN); for (const [p, q] of [[a, r0], [bb, r1], [c, r1], [d, r0]]) o.add(m.paint, rod(p, q, .045, 8), null, BRN);
  bl.push({ type: 'obb', x, z, hx: W / 2, hz: D / 2, rot: ry, y0: 60, y1: 69 });
}
/** 街灯。t=tall:高い白色LED / low:黒い公園灯。real=実光源 */
export const LAMPS = [{ x: 40.5, z: -44.2, t: 'tall', real: 1 }, { x: 36.6, z: -4.7, t: 'low', real: 1 }, { x: 18.2, z: -5.3, t: 'low', real: 1 }, { x: 77.2, z: 3.6, t: 'low', real: 1 }, { x: 79.6, z: -30.8, t: 'tall', real: 1 }, { x: 24.5, z: -44.2, t: 'low' }, { x: -4.5, z: -52, t: 'low' }, { x: 61.6, z: -8.2, t: 'low' }, { x: 53.6, z: -21.3, t: 'low' }];
export function lamps(b, m, bl, group) {
  const pools = [];
  for (const l of LAMPS) {
    const o = new At(b, l.x, l.z, .3), y = o.y; bl.push({ type: 'circle', x: l.x, z: l.z, r: .12, y0: 60, y1: 74 }); let h, I, col = 0xf6f3ff;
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
