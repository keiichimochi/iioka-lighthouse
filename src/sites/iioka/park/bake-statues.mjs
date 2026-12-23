// 石像SDF → Surface Nets → public/data/iioka/park_statue_{joe,riki}.bin   usage: node src/sites/iioka/park/bake-statues.mjs [cell=0.0118]
// 座標: y上, +z=正面, +x=像から見て左手側, 単位m
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../../public/data/iioka'), C = +(process.argv[2] || .0118);
const { abs, sqrt, min, max, sin, cos, atan2, exp, PI, hypot, floor } = Math;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c), g = hypot(x / a / a, y / b / b, z / c / c); return g < 1e-6 ? -min(a, b, c) : k * (k - 1) / g; };
// 角張った楕円体(超楕円)
const sup = (x, y, z, a, b, c, n) => ((abs(x / a) ** n + abs(y / b) ** n + abs(z / c) ** n) ** (1 / n) - 1) * min(a, b, c);
const box = (x, y, z, a, b, c, r) => { const X = abs(x) - a + r, Y = abs(y) - b + r, Z = abs(z) - c + r; return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r; };
const cap = (x, y, z, A, B, ra, rb = ra) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = x - A[0], py = y - A[1], pz = z - A[2], t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t); };
const h1 = n => { const s = sin(n * 127.1 + 3.7) * 43758.5453; return s - floor(s); }, n1 = x => { const i = floor(x), f = x - i; return mix(h1(i), h1(i + 1), f * f * (3 - 2 * f)); };
const gr = (d, w) => exp(-(d * d) / (w * w));   // 溝プロファイル
// 髪の束: tを束座標として丸い畝+鋭い谷, 束ごとに太さと高さが変わる
const lock = (t) => { const u = t + .55 * n1(t * .9 + 4), f = u - floor(u), s = abs(sin(PI * f)); return (s - .6) * mix(.7, 1.3, h1(floor(u))); };

function limbs(x, y, z, o) {
  // 左右独立(グローブの高さが違う)
  const s = x > 0 ? 1 : -1, X = abs(x), g = s > 0 ? o.gl : o.gr, el = o.elbow, sh = o.sh;
  let arm = cap(X, y, z, sh, el, .108, .098); arm = smin(arm, ell(X - sh[0] + .005, y - sh[1] - .0, z - sh[2], .125, .13, .13), .05);
  const w = [g[0] + .012, g[1] - .115, g[2] - .03];
  arm = smin(arm, cap(X, y, z, el, w, .092, .078), .035);
  // 上腕二頭筋/前腕の筋溝
  const ax = X - g[0], ay = y - g[1], az = z - g[2], ca = cos(g[3]), sa = sin(g[3]), qx = ax * ca - ay * sa, qy = ax * sa + ay * ca;
  let glove = sup(qx, qy - .006, az, .116, .138, .124, 2.45);
  glove = smin(glove, cap(qx, qy, az, [-.085, -.055, .045], [-.075, .06, .072], .044, .036), .018);              // 親指
  glove += .0045 * gr(qx + .046 + .25 * az * abs(qy) * 3, .006) * ss(-.02, .05, az) + .0035 * gr(qy - .052 - .22 * az, .005) * ss(.0, .06, az) + .003 * gr(az + .012, .0045);  // 縫い目
  const cx = X - w[0], cy = y - w[1] + .012, cz = z - w[2];
  let cuff = smax(ell(cx, cy, cz, .1, .1, .1), abs(cy + cx * .15) - .042, .02); cuff -= .005 * sin((cy + cx * .2 - cz * .12) * 215);
  return [arm, smin(glove, cuff, .012)];
}
function lower(x, y, z, o) {
  const X = abs(x);
  // 靴
  let shoe = sup(X - .142, y - .05, z - .035, .146, .062, .215, 2.6); shoe = smax(shoe, -y, .01);
  shoe = smin(shoe, sup(X - .135, y - .085, z + .035, .135, .05, .15, 2.6), .03);
  shoe += .005 * gr(y - .026, .005) + .004 * gr(X - .142 - .052, .004) * ss(.1, .16, z) + .004 * gr(X - .142 + .052, .004) * ss(.1, .16, z);
  if (z > .1 && abs(X - .142) < .05) shoe += .0028 * sin(z * 170) * ss(.045, .032, abs(X - .142)) * ss(.1, .13, z) * ss(.215, .19, z);
  // トランクス
  const t = cl((y - .1) / .24), wv = mix(.275, .245, t), dv = mix(.2, .178, t);
  let tr = (hypot(x / wv, z / dv) - 1) * dv * .97; tr = smax(tr, abs(y - .225) - .125, .035);
  const a = atan2(x, z), f = .0; tr += f;
  const crot = exp(-(x * x) / .012) * ss(0, .1, z);
  tr += .0052 * sin((y * 62 + 1.9 * cos(a * 2) + .8 * sin(a * 3 + 1) - abs(x) * 9)) * ss(.36, .25, y) * ss(.1, .15, y) * (.55 + .45 * cos(a));
  tr += .012 * gr(X, .008) * ss(.22, .15, y) * ss(0, .05, z) - .006 * crot + .006 * gr(y - .128, .006);
  // ベルト
  let bw = (hypot(x / .252, z / .186) - 1) * .186; bw = smax(bw, abs(y - .352) - .034, .012); bw += .0035 * (abs(sin((y - .352) * 105)) - .4) ;
  if (o.J && x > .1) { // 左腿のJ
    const u = z - .03, v = y - .225; let j = min(cap(u, v, 0, [-.012, .05, 0], [-.012, -.028, 0], .011), cap(u, v, 0, [-.034, .05, 0], [.012, .05, 0], .01)); // 縦棒
    const r = hypot(u - .016 - 0, v + .028); if (v < -.028) j = min(j, abs(r - .028) - .011); j = min(j, cap(u, v, 0, [.044, -.028, 0], [.044, -.012, 0], .011)); tr -= .009 * ss(.003, -.003, j);
  }
  return [shoe, tr, bw];
}
const ear = (X, y, z, c) => { let e = ell(X - c[0], y - c[1], (z - c[2]) * .92, .034, .062, .042); e = smax(e, -ell(X - c[0] - .026, y - c[1] - .004, z - c[2] - .006, .022, .04, .025), .01); return smin(e, cap(X, y, z, [c[0] + .012, c[1] - .012, c[2] - .012], [c[0] + .014, c[1] + .018, c[2] - .006], .009), .006); };

function joe(x, y, z) {
  const X = abs(x), P = [];
  // 顔: ふっくらした子供顔
  const hy = y, fz = z - .075;
  let face = ell(x, hy - .8, fz, .178, .2, .18); face = smin(face, ell(x, hy - .705, fz - .045, .125, .095, .118), .07); face = smin(face, ell(X - .078, hy - .725, fz - .095, .07, .06, .06), .05);
  // 眼
  const ex = X - .082, ey = y - .806;
  face = smax(face, -ell(ex, ey, z - .262, .058, .05, .052), .01);
  let eye = ell(ex + .004, ey, z - .212, .053, .046, .044); { const r = hypot(ex + .006, ey - .002); eye += .007 * gr(r - .031, .006) + .012 * ss(.019, .012, r) - .006 * ss(.007, .004, hypot(ex - .004, ey - .012)); }
  face = min(face, eye); face = smin(face, cap(X, y, z, [.03, .866, .25], [.135, .868, .2], .014, .009), .008); // 上まぶた/眉
  face = smin(face, ell(ex, y - .76, z - .222, .044, .01, .025), .01);
  let nose = smin(ell(x, y - .756, z - .268, .026, .023, .032), ell(X - .018, y - .75, z - .252, .014, .013, .018), .012); nose = smin(nose, cap(x, y, z, [0, .82, .238], [0, .765, .262], .012, .016), .02); face = smin(face, nose, .018);
  { const c = y - .694 - 1.7 * x * x + .006; face += .013 * gr(c, .009) * ss(.066, .05, X) * ss(.1, .16, z) - .005 * gr(c + .017, .009) * ss(.04, .02, X) * ss(.1, .16, z) + .006 * gr(hypot(X - .064, y - .698), .009) * ss(.1, .16, z); }
  face = min(face, ear(X, y, z, [.182, .775, .035]));
  // 髪
  const al = atan2(X, hypot(y - .775, z - .035)), hc = al * 7.2 + 1.2 + .5 * n1(atan2(y - .775, z - .035) * 1.6), str = lock(hc); let hu = hc;
  let hair = ell(x, y - .872, z - .045, .212, .205, .212);
  hair = smin(hair, ell(x, y - .76, z + .04, .19, .175, .135), .06);                        // 後頭部〜襟足
  hair = smin(hair, ell(x, y - .635, z + .125, .15, .05, .045), .05);                       // 襟足の跳ね
  hair = smax(hair, .612 + .02 * lock(al * 7.2 + 1.2) - y, .02);
  const cut = box(x, y - .69, z - .27, .172, .21, .215, .06); hair = smax(hair, -cut, .02);  // 顔の開口
  hair = smin(hair, cap(X, y, z, [.176, .87, .13], [.17, .775, .128], .024, .008), .02);        // もみあげ
  hair = smax(hair, -(ell(X - .2, y - .775, z - .03, .05, .066, .05)), .012);
  hair -= .0105 * str * ss(-.03, .02, -abs(hair) + .03);
  // 大きく前へ流れる前髪
  let fk = 9; { const B = [[.05, .985, .0], [.07, 1.045, .17], [.03, .965, .3], [-.075, .832, .378]], W = [.165, .21, .2, .055], T = [.085, .09, .07, .016], n = 14; let px, py, pz, pw, pt;
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; let qx = 0, qy = 0, qz = 0, qw = 0, qt = 0; for (let k = 0; k < 4; k++) { qx += b[k] * B[k][0]; qy += b[k] * B[k][1]; qz += b[k] * B[k][2]; qw += b[k] * W[k]; qt += b[k] * T[k]; }
      if (i) { const k = (qt + pt) / (qw + pw), dx = (x - (qx + px) / 2) * k; const by = qy - py, bz = qz - pz, h = cl(((y - py) * by + (z - pz) * bz) / (by * by + bz * bz)); const ax = (x - mix(px, qx, h)) * mix(pt / pw, qt / qw, h); fk = min(fk, hypot(ax, y - py - by * h + 1.1 * (x - mix(px, qx, h)) ** 2 * (1 - h * .3), z - pz - bz * h) - mix(pt, qt, h)); } px = qx; py = qy; pz = qz; pw = qw; pt = qt; } }
  { const t = cl((z - .06) / .33); const u = (x - mix(.05, -.045, t * t)) / mix(.165, .06, t * t * t); fk -= .0095 * lock(u * 3.4 + 7.3) * ss(1.2, .8, abs(u)); if (fk < hair + .012) hu = u * 3.4 + 7.3; }
  hair = smin(hair, fk, .035);
  // 胴
  let body = ell(x, y - .5, z + .03, .2, .19, .155); body = smin(body, ell(x, y - .37, z + .005, .243, .06, .176), .06); body = smin(body, cap(x, y, z, [0, .56, .0], [0, .66, .045], .1, .1), .05);
  body += .005 * gr(x, .012) * ss(.05, .1, z) * ss(.62, .5, y) + .004 * gr(x, .015) * ss(-.05, -.1, z);
  const [arm, gl] = limbs(x, y, z, { sh: [.225, .53, -.045], elbow: [.245, .405, .035], gl: [.208, .565, .185, .16], gr: [.222, .59, .165, .12] });
  body = smin(body, arm, .03);
  const [sh, tr, bw] = lower(x, y, z, { J: 1 });
  P.push([face, 1], [body, 1], [hair, 0, hu], [gl, 0], [sh, 0], [tr, 0], [bw, .55]); return P;
}
function riki(x, y, z) {
  const X = abs(x), P = [];
  // 顔: 面長, 角ばった顎, 太い眉
  let face = sup(x, y - .69, z - .045, .168, .24, .168, 2.35); face = smin(face, box(x, y - .505, z - .085, .098, .055, .105, .045), .07); face = smin(face, ell(x, y - .478, z - .165, .048, .03, .035), .035);
  face = smin(face, ell(X - .1, y - .595, z - .135, .045, .04, .05), .045);
  const ex = X - .076, ey = y - .7 - ex * .12;
  face = smax(face, -ell(ex, ey + .004, z - .232, .052, .031, .042), .01);
  let eye = ell(ex, ey + .003, z - .191, .047, .031, .034); { const r = hypot(ex + .004, ey - .002); eye += .006 * gr(r - .019, .005) + .01 * ss(.012, .007, r); } face = min(face, eye);
  face = smin(face, cap(X, y, z, [.02, .728, .222], [.122, .752, .186], .017, .011), .014);  // 眉
  face = smin(face, ell(ex, y - .677, z - .2, .044, .008, .018), .008);
  let nose = cap(x, y, z, [0, .72, .212], [0, .628, .246], .014, .023); nose = smin(nose, ell(X - .024, y - .616, z - .226, .018, .015, .022), .014); nose = smax(nose, .598 - y, .01); face = smin(face, nose, .02);
  { const c = y - .551 + .9 * x * x; face += .014 * gr(c, .008) * ss(.062, .048, X) * ss(.08, .14, z) - .006 * gr(c + .02, .01) * ss(.045, .02, X) * ss(.08, .14, z) - .004 * gr(c - .014, .008) * ss(.045, .02, X) * ss(.08, .14, z); }
  face += .004 * gr(X - .062 - (.61 - y) * .35, .008) * ss(.64, .6, y) * ss(.53, .56, y) * ss(.08, .13, z); // 法令線
  face = min(face, ear(X, y, z, [.176, .655, .01]));
  // 髪: 平たい頭頂, 縦に落ちる束
  const ph = atan2(x + .02, z - .02), t = ph * 3.9 + (ph > .25 ? -1 : 1) * 2.2 * (y - .97) * ss(1.4, .4, abs(ph)) + .3 * n1(y * 7 + 2) + 11, L = lock(t);
  let hair = sup(x, y - .845, z - .015, .22, .165, .216, 2.9); hair = smin(hair, sup(x, y - .72, z + .045, .2, .2, .165, 2.6), .05); hair = smin(hair, ell(x, y - .555, z + .1, .155, .07, .06), .05);
  // 前髪の下端: ギザギザの束
  const u = t + .55 * n1(t * .9 + 4), fr = u - floor(u), tip = 1 - abs(2 * fr - 1), len = mix(.035, .125, h1(floor(u) + 8));
  const front = ss(1.35, .95, abs(ph)), edge = mix(.62 - .05 * tip, .835 - len * tip ** .7, front); // 前は眉上, 横はもみあげまで
  const inFront = z - .0 + (abs(ph) > 1.2 ? -.05 : 0);
  hair = smax(hair, min(edge - y, 0.06) * .8 + (z < -.0 ? -(-z) * 1.2 : 0), .012);
  hair = smax(hair, -(ell(X - .2, y - .655, z - .01, .05, .066, .046)), .012);
  hair -= .011 * L * ss(.99, .93, y) + .007 * lock(x * 26 + 3 + z * 6) * ss(.93, .985, y);
  let body = ell(x, y - .43, z + .035, .205, .19, .15); body = smin(body, ell(x, y - .345, z + .005, .243, .06, .176), .06); body = smin(body, cap(x, y, z, [0, .47, .0], [0, .53, .03], .1, .1), .05); body += .005 * gr(x, .012) * ss(.05, .1, z);
  const [arm, gl] = limbs(x, y, z, { sh: [.245, .475, -.055], elbow: [.268, .335, .03], gl: [.232, .465, .165, .12], gr: [.236, .53, .15, .1] });
  body = smin(body, arm, .03);
  const [sh, tr, bw] = lower(x, y * 1.06, z, {});
  P.push([face, 1], [body, 1], [hair, 0, t], [gl, 0], [sh, 0], [tr, 0], [bw, .3]); return P;
}
const join = f => (x, y, z) => { let d = 9; for (const [v] of f(x, y, z)) d = d > 8 ? v : smin(d, v, .005); return d; };

function bake(name, f) {
  const t0 = Date.now(), lo = [-.42, -.02, -.3], hi = [.42, 1.14, .44], n = lo.map((l, i) => Math.ceil((hi[i] - l) / C) + 1), [nx, ny, nz] = n, d = join(f), V = new Float32Array(nx * ny * nz);
  const S = 4; // 粗格子で空間スキップ
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) {
    const c = d(lo[0] + (i + 1.5) * C, lo[1] + (j + 1.5) * C, lo[2] + (k + 1.5) * C), far = abs(c) > C * S * 2.2;
    for (let c2 = k; c2 < min(k + S, nz); c2++) for (let b = j; b < min(j + S, ny); b++) for (let a = i; a < min(i + S, nx); a++) V[a + nx * (b + ny * c2)] = far ? c : d(lo[0] + a * C, lo[1] + b * C, lo[2] + c2 * C);
  }
  const id = new Int32Array(V.length).fill(-1), pos = [], idx = [], o = [1, nx, nx * ny];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const p = i + nx * (j + ny * k), v = []; let m = 0; for (let c = 0; c < 8; c++) { v[c] = V[p + (c & 1) + (c >> 1 & 1) * nx + (c >> 2) * o[2]]; if (v[c] < 0) m |= 1 << c; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); q++; }
    id[p] = pos.length / 3; pos.push(lo[0] + (i + x / q) * C, lo[1] + (j + y / q) * C, lo[2] + (k + z / q) * C);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const p = i + nx * (j + ny * k), a = V[p] < 0; for (let e = 0; e < 3; e++) if (a !== V[p + o[e]] < 0) { const u = o[(e + 1) % 3], w = o[(e + 2) % 3], q = [id[p], id[p - u], id[p - u - w], id[p - w]]; if (min(...q) < 0) continue; a ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const N = pos.length / 3, nor = new Float32Array(N * 3), ex = new Uint8Array(N * 4), hs = new Int16Array(N * 2), e = .0035, dirs = []; for (let i = 0; i < 14; i++) { const t = (i + .5) / 14, a = i * 2.39996; dirs.push([sqrt(1 - t * t) * cos(a), t, sqrt(1 - t * t) * sin(a)]); }
  for (let i = 0; i < N; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], a, b, c, l; for (let r = 0; r < 2; r++) { a = d(x + e, y, z) - d(x - e, y, z); b = d(x, y + e, z) - d(x, y - e, z); c = d(x, y, z + e) - d(x, y, z - e); l = hypot(a, b, c) || 1; a /= l; b /= l; c /= l; if (!r) { const v = cl(d(x, y, z) / max(l / e / 2, .4), -C * .5, C * .5); x -= a * v; y -= b * v; z -= c * v; } }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set([a, b, c], i * 3);
    // 半球AO(最近接SDFコーントレース)
    let ao = 0; const T = abs(b) < .9 ? [c, 0, -a] : [1, 0, 0], tl = hypot(...T); T[0] /= tl; T[2] /= tl; const B = [b * T[2] - c * T[1], c * T[0] - a * T[2], a * T[1] - b * T[0]];
    for (const [u, v, w] of dirs) { const dx = T[0] * u + a * v + B[0] * w, dy = T[1] * u + b * v + B[1] * w, dz = T[2] * u + c * v + B[2] * w; let s = 1; for (let t = .014; t < .2; t *= 1.9) s = min(s, cl(d(x + dx * t, y + dy * t, z + dz * t) / t * 1.6 + .15)); if (dy < 0) s *= .75; ao += s * v; } ao /= 7;
    let bd = 9, m = 0, hv; for (const [v, q, c] of f(x, y, z)) if (v < bd) { bd = v; m = q; hv = c; } hs[i * 2] = hv === undefined ? 0 : hv * 1000; hs[i * 2 + 1] = hv === undefined ? 0 : 1000; ex.set([cl(ao) * 255, m * 255, 0, 255], i * 4);
  }
  const H = new Uint32Array([N, idx.length]), P16 = new Int16Array(N * 3), N8 = new Int8Array(N * 4); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { P16[i * 3 + k] = Math.round(pos[i * 3 + k] * 20000); N8[i * 4 + k] = Math.round(nor[i * 3 + k] * 127); }
  const buf = Buffer.concat([H, new Uint32Array(idx), P16, hs, N8, ex].map(a => Buffer.from(a.buffer))); fs.writeFileSync(path.join(OUT, `park_statue_${name}.bin`), buf);
  console.log(name, 'verts', N, 'tris', idx.length / 3, (buf.length / 1e6).toFixed(2), 'MB', Date.now() - t0, 'ms');
}
bake('joe', joe); bake('riki', riki);
