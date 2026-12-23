// 飯岡灯台: 付属舎+円筒塔+灯室(300mm固定フレネルレンズ)。地盤Y=65.1, 地上高9.8m
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, extX, extY, extZ, rect, arch, pipe, poly, tube, lathe, loopWall, stadium, boxUV } from '../../../kit/shape.js';
import { AU } from './mats.js';
export const TX = -1.1, LAMP_Y = 9.17;
const ring = (r, y, n = 40, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });

export function lighthouse(B, M) {
  const L = [], t = (mat, ...g) => B.add(mat, ...g.flat().map(q => q.translate(0, 65.1, 0))), tw = (mat, ...g) => t(mat, ...g.flat().map(q => q.translate(TX, 0, 0)));
  // 犬走り・基壇
  t(M.conc, extY(rect(-4.35, 4.75, -3.55, 3.55), -.5, .05, .012), extY(stadium(0, 0, .9, 1.62, 20), .02, .17, .015), extZ(rect(4.75, 5.3, -.3, .035), -1.9, -.1));
  // 付属舎(長円)
  t(M.white, loopWall(stadium(0, 0, .9, 1.375, 28), .15, 2.6), loopWall(stadium(0, 0, .9, 1.375, 28), 2.5, 2.6, 0, .1));
  t(M.white, loopWall(stadium(0, 0, .9, 1.6, 28), 2.62, 2.93), loopWall(stadium(0, 0, .9, 1.6, 28), 2.93, 2.965, 0, -.035), loopWall(stadium(0, 0, .9, 1.6, 28), 2.585, 2.62, -.035, 0));
  t(M.roofTop, extY(stadium(0, 0, .9, 1.57, 28), 2.585, 2.962, 0));
  // 塔身
  tw(M.white, lathe([[.665, 2.95], [.655, 3.03], [.628, 3.06]], 48), lathe([[.628, 3.06], [.622, 5.2], [.625, 7.5]], 48, true), lathe([[.625, 7.5], [.66, 7.52], [.69, 7.54], [.69, 7.7], [.70, 7.72]], 48), lathe([[.70, 7.72], [.74, 7.77], [.80, 7.83], [.86, 7.87], [.93, 7.89]], 48, true), lathe([[.93, 7.89], [.93, 7.97]], 48));
  // ギャラリー(東側に梯子の切り欠き)
  { const R = 1.2, a = .2, pts = []; for (let i = 0; i <= 56; i++) { const q = a + (Math.PI * 2 - 2 * a) * i / 56; pts.push([R * Math.cos(q), R * Math.sin(q)]); } pts.push([.97, -.238], [.97, .238]);
    const rev = pts.slice().reverse(); tw(M.white, loopWall(rev, 7.985, 8.25), loopWall(rev, 7.96, 7.985, -.025, 0), loopWall(rev, 8.25, 8.275, 0, -.025)); tw(M.roofTop, extY(pts.map(p => [p[0] * .982, p[1] * .982]), 7.96, 8.27, 0));
    // 手すり 縦桟+3段
    const g0 = .27, g1 = Math.PI * 2 - .27, r = 1.1; for (const [y, w] of [[8.6, .013], [8.93, .013], [9.25, .019]]) tw(M.whitePaint, tube(ring(r, y, 40, g0, g1), w, 90, 7));
    for (let i = 0; i < 13; i++) { const q = g0 + (g1 - g0) * i / 12, c = Math.cos(q), s = Math.sin(q); tw(M.whitePaint, pipe([r * c, 8.26, r * s], [r * c, 9.25, r * s], .015, 7), pipe([r * c, 8.262, r * s], [r * c, 8.275, r * s], .045, 10)); for (const k of [-1, 1]) tw(M.galv, pipe([r * c + .03 * k * -s, 8.27, r * s + .03 * k * c], [r * c + .03 * k * -s, 8.29, r * s + .03 * k * c], .007, 6)); }
  }
  // 灯室台座
  tw(M.white, lathe([[.44, 8.26], [.44, 8.45], [.425, 8.465], [.30, 8.465]], 40));
  tw(M.whitePaint, lathe([[.30, 8.46], [.30, 8.49], [.268, 8.5]], 40), lathe([[.268, 8.5], [.235, 8.62], [.225, 8.72], [.235, 8.77]], 40, true), lathe([[.235, 8.77], [.33, 8.80], [.41, 8.82], [.41, 8.865], [.395, 8.875], [.1, 8.875]], 40));
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; tw(M.galv, pipe([.4 * Math.cos(a), 8.862, .4 * Math.sin(a)].map((v, k) => k === 1 ? v : v * .96), [.384 * Math.cos(a), 8.892, .384 * Math.sin(a)], .009, 6)); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2; tw(M.galv, pipe([.286 * Math.cos(a), 8.48, .286 * Math.sin(a)], [.286 * Math.cos(a), 8.505, .286 * Math.sin(a)], .011, 6)); }
  tw(M.black, pipe([.2, 8.68, .11], [.215, 8.68, .118], .018, 10), box(.225, .24, 8.52, 8.70, -.06, .06, .004).rotateY(2.1));
  // 屋根(ドーム)と通風筒
  tw(M.whitePaint, lathe([[.1, 9.47], [.385, 9.47], [.425, 9.475], [.43, 9.50], [.40, 9.512]], 48), lathe([[.40, 9.512], [.375, 9.56], [.31, 9.615], [.215, 9.66], [.09, 9.685]], 48, true), lathe([[.09, 9.685], [.06, 9.69], [.06, 9.735]], 24), lathe([[.05, 9.73], [.085, 9.735], [.085, 9.75], [.05, 9.785], [.0, 9.8]], 24));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; tw(M.whitePaint, tube([[.4, 9.512], [.375, 9.562], [.31, 9.617], [.215, 9.662], [.09, 9.687]].map(([r, y]) => [r * Math.cos(a), y, r * Math.sin(a)]), .005, 10, 5)); }
  tw(M.galv, pipe([.0, 9.79, 0], [0, 10.12, 0], .005, 5, .002), pipe([-.05, 9.95, 0], [.05, 9.95, 0], .003, 4), pipe([0, 9.95, -.05], [0, 9.95, .05], .003, 4));
  // 方立
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; tw(M.whitePaint, box(.365, .388, 8.87, 9.475, -.006, .006, .002).rotateY(a)); }
  tw(M.lampGlass, lathe([[.374, 8.875], [.374, 9.47]], 48));
  // レンズ: 回転体(焦点高 LAMP_Y)
  { const f = LAMP_Y, P = [], add = p => P.push(lathe([...p, p[0]], 64)), bull = []; for (let i = -6; i <= 6; i++) { const y = i / 6 * .052; bull.push([.150 + .036 * (1 - (i / 6) ** 2) ** .8 + .012, f + y]); }
    P.push(lathe(bull, 64, true)); P.push(lathe([[.162, f + .052], [.146, f + .052], [.146, f - .052], [.162, f - .052]], 64));
    for (const s of [1, -1]) { for (let k = 0; k < 4; k++) { const y0 = f + s * (.056 + k * .025), y1 = y0 + s * .0225, tip = .172 + .004 * k; add([[.147, y0], [tip + .013, y0], [.156, y1], [.147, y1]].sort(() => 0)); }
      for (let k = 0; k < 4; k++) { const y0 = f + s * (.166 + k * .030), r = .164 - k * .013, q = .028; add([[r - q * .5, y0], [r + q * .75, y0 + s * .004], [r - q * .1, y0 + s * .027]]); } }
    const LR = 1.34, g = mergeGeometries(P.map(q => q.toNonIndexed())).scale(LR, 1, LR), m = new THREE.MeshPhysicalMaterial({ color: 0x9fd8bf, roughness: .05, ior: 1.56, specularIntensity: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    m.name = 'fresnel'; m.userData.clear = true; m.userData.order = 4;
    m.onBeforeCompile = s => { s.uniforms.uLamp = AU.uLamp; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW2;varying vec3 vN2;').replace('#include <project_vertex>', '#include <project_vertex>\nvW2=(modelMatrix*vec4(transformed,1.)).xyz;vN2=objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW2;varying vec3 vN2;uniform float uLamp;').replace('#include <opaque_fragment>', `
        float nv=abs(dot(normal,geometryViewDir)),fr=.05+.95*pow(1.-nv,4.); vec3 vd=normalize(cameraPosition-vW2);
        // プリズム内部の全反射/屈折を、環境反射の明暗縞として近似
        float band=.5+.5*sin((vW2.y-${(65.1 + LAMP_Y).toFixed(3)})*420.+vN2.y*5.+dot(vd,vN2)*7.);
        vec3 env=totalSpecular*(1.2+3.*fr)+irradiance*vec3(.40,.66,.55)*(.012+.13*band*band*band);
        float el=vd.y/.075, face=clamp(dot(normalize(vN2.xz+1e-5),normalize(vd.xz))*1.1,0.,1.);
        vec3 lit=uLamp*vec3(1.,.93,.80)*(4.+10.*band+330.*exp(-el*el)*face*face*(.45+.55*band)+22.*face*exp(-abs(el)*.12));
        gl_FragColor=vec4(env+lit,clamp(.24+.5*fr+.30*(1.-band),0.,.92));`); };
    m.customProgramCacheKey = () => 'fresnel1'; tw(m, g);
    // レンズ枠・電球
    const bulb = new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: .2 }); bulb.name = 'bulb'; bulb.userData.noCast = true; bulb.onBeforeCompile = s => { s.uniforms.uLamp = AU.uLamp; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uLamp*vec3(1.,.86,.62)*700.;'); }; bulb.customProgramCacheKey = () => 'bulb';
    tw(bulb, lathe([[.004, f - .055], [.016, f - .04], [.024, f - .01], [.026, f + .02], [.018, f + .045], [.0, f + .054]], 16, true));
    const brass = M.brass; tw(brass, lathe([[.02, 8.87], [.02, f - .06], [.0, f - .055]], 12), lathe([[.05, 8.875], [.05, 8.90], [.02, 8.91]], 16));
    for (const s of [-1, 1]) tw(brass, lathe(s < 0 ? [[.18, f - .292], [.215, f - .292], [.215, f - .283], [.18, f - .283], [.18, f - .292]] : [[.15, f + .283], [.205, f + .283], [.205, f + .292], [.0, f + .295]], 48));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .39; tw(brass, pipe([.262 * Math.cos(a), 8.875, .262 * Math.sin(a)], [.262 * Math.cos(a), f + .29, .262 * Math.sin(a)], .0045, 6)); }
  }
  // 東面入口: 馬蹄形の深い庇枠+鋼製ドア
  { const o = [], hw = .74; o.push([-.84, .14], [.84, .14]); for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; o.push([hw * Math.cos(a), 1.62 + hw * Math.sin(a)]); } const hole = arch(0, .47, .15, 1.55, .47, 20);
    t(M.white, extX(o, 1.55, 2.86, .03, [hole])); t(M.conc, extX(rect(-.8, .8, .04, .15), 2.0, 3.05, .01));
    t(M.white, extX(arch(0, .5, .15, 1.55, .5, 20), 2.18, 2.24, 0)); t(M.whitePaint, extX(arch(0, .47, .16, 1.55, .47, 20), 2.24, 2.265, .004, [arch(0, .41, .2, 1.53, .41, 20)])); t(M.door, extX(arch(0, .405, .21, 1.525, .405, 20), 2.245, 2.29, .008));
    for (const y of [.5, 1.05, 1.6]) t(M.galv, box(2.28, 2.315, y, y + .11, .33, .43, .004), pipe([2.312, y - .01, .41], [2.312, y + .12, .41], .012, 8)); t(M.galv, ...poly([[2.29, .98, -.3], [2.335, .98, -.3], [2.335, 1.14, -.3], [2.29, 1.14, -.3]], .008, 6), box(2.285, 2.31, .84, .94, -.33, -.27, .004)); t(M.black, box(2.285, 2.3, 1.62, 1.82, -.1, .1, .003)); }
  // 舷窓(南・北)、排水/ケーブル管、銘板
  for (const s of [1, -1]) { const z = s * 1.375; const w = (g) => g.rotateX(s * Math.PI / 2).translate(-.15, 1.42, z); t(M.galv, w(lathe([[.16, -.02], [.16, .035], [.145, .05], [.118, .05], [.118, 0]], 28))); t(M.black, w(lathe([[.12, .0], [.12, .012], [0, .014]], 24))); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; t(M.galv, pipe([-.15 + .132 * Math.cos(a), 1.42 + .132 * Math.sin(a), z + s * .045], [-.15 + .132 * Math.cos(a), 1.42 + .132 * Math.sin(a), z + s * .062], .009, 6)); }
    t(M.galv, ...poly([[-.75, 1.62, z - s * .02], [-.75, 1.62, z + s * .10], [-.75, 1.46, z + s * .13]], .025, 8)); }
  t(M.galv, pipe([-.55, 1.75, -1.4], [-.55, 2.55, -1.4], .02, 7), pipe([-.62, 1.3, -1.4], [-.62, 1.75, -1.4], .012, 6), box(-.62, -.48, 1.68, 1.82, -1.46, -1.375, .008), ...poly([[-1.0, 2.7, -1.6], [-1.0, 2.7, -1.68], [-.35, 2.7, -1.68], [-.35, 2.7, -1.6]], .012, 6)); t(M.black, box(-.3, .2, 2.02, 2.24, 1.374, 1.392, .003));
  // 屋上U字手すり(台座つき)
  for (const x of [.42, 1.02]) { const z = -.93; t(M.roofTop, box(x - .07, x + .07, 2.955, 3.03, z - .27, z + .27, .012)); t(M.galv, tube([[x, 3.02, z - .17], [x, 3.5, z - .17], [x, 3.62, z - .12], [x, 3.67, z], [x, 3.62, z + .12], [x, 3.5, z + .17], [x, 3.02, z + .17]], .019, 32, 8)); }
  // 鉄梯子(わずかに傾斜)
  { const bx = .42, tx = .06, y0 = 2.95, y1 = 9.35, X = y => bx + (tx - bx) * Math.min((y - y0) / (8.2 - y0), 1), hw = .19; for (const s of [-1, 1]) { t(M.galv, pipe([X(y0), y0, s * hw], [X(8.2), 8.2, s * hw], .02, 7), pipe([X(8.2), 8.2, s * hw], [X(8.2), y1, s * hw], .02, 7), box(X(y0) - .05, X(y0) + .05, y0, y0 + .012, s * hw - .05, s * hw + .05, .003)); for (const y of [3.75, 4.85, 5.95, 7.05]) { t(M.galv, pipe([X(y), y, s * hw], [TX + .6, y - .015, s * hw * .9], .011, 6), box(TX + .575, TX + .6, y - .06, y + .03, s * .17 - .03, s * .17 + .03, .003)); } }
    for (let y = 3.25; y < 8.25; y += .3) t(M.galv, pipe([X(y), y, -hw], [X(y), y, hw], .0125, 7)); t(M.galv, tube([[TX + .5, 8.26, -.4], [TX + .5, 8.7, -.4], [TX + .5, 8.8, -.3], [TX + .5, 8.8, -.2], [TX + .5, 8.7, -.1], [TX + .5, 8.26, -.1]], .015, 24, 7)); }
  // 電柱(木柱)と引込線
  { const px = -.25, pz = -3.05; t(M.pole, pipe([px, -.4, pz], [px + .03, 5.75, pz], .125, 14, .095)); t(M.galv, ...[.9, 2.1, 3.6, 4.7, 5.35].map(y => pipe([px + .015, y, pz], [px + .016, y + .035, pz], .124 - y * .004, 14)), pipe([px + .15, .1, pz + .06], [px + .12, 5.1, pz + .06], .022, 7), pipe([px - .15, .1, pz + .02], [px - .11, 3.3, pz + .02], .016, 7), box(px - .22, px + .22, 5.3, 5.36, pz + .06, pz + .11, .004));
    t(M.whitePaint, box(px + .14, px + .5, .95, 1.5, pz - .11, pz + .14, .015)); t(M.galv, box(px + .13, px + .51, 1.5, 1.53, pz - .13, pz + .16, .006)); for (const x of [-.18, .18]) t(M.bino, lathe([[.0, 0], [.03, 0], [.045, .03], [.03, .05], [.04, .075], [.0, .09]], 12).translate(px + x, 5.36, pz + .085));
    const sag = (a, b, d) => Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - d * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; }); const A = [TX + .1, 7.55, -.72];
    t(M.rubber, tube(sag(A, [px, 5.4, pz + .1], .16), .011, 24, 5), tube(sag([-.7, 2.75, -1.62], [px, 4.3, pz + .1], .1), .009, 18, 5)); t(M.galv, box(TX - .25, TX + .3, 7.56, 7.62, -.73, -.67, .006)); t(M.rubber, box(TX + .02, TX + .16, 7.5, 7.64, -.80, -.7, .01), ...[-.18, -.05, .2].map((x, i) => tube([[TX + .08, 7.58, -.74], [TX + x, 7.42 - i * .04, -.76], [TX + x * .8, 7.2, -.70], [TX + x + .06, 7.36, -.72], [TX + .1, 7.52, -.72]], .008, 20, 5)), ...[-.2, 0, .24].map(d => tube([[px + d * .3, 5.4, pz + .12], [px + d, 5.1, pz + .2], [px + d * .6, 4.85, pz + .16], [px + .1, 4.95, pz + .08]], .009, 18, 5))); }
  // 白い金属柵
  { const x0 = -4.2, x1 = 4.6, z0 = -3.4, z1 = 3.4, run = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 1.1)); for (const y of [.55, 1.0]) t(M.whitePaint, pipe([a[0], y, a[1]], [b[0], y, b[1]], .017, 7)); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; t(M.whitePaint, pipe([x, .03, z], [x, 1.04, z], .021, 8), pipe([x, .05, z], [x, .062, z], .05, 10)); } };
    run([x0, z0], [x1, z0]); run([x0, z0], [x0, z1]); run([x0, z1], [x1, z1]); run([x1, z1], [x1, -.1]); run([x1, -1.9], [x1, z0]); run([x1, -.1], [x1 - .85, .55]); }
}
export function lightBlockers() {
  const y0 = 64.6, a = [{ type: 'seg', x1: -.9, z1: 0, x2: .9, z2: 0, r: 1.42, y0, y1: 68 }, { type: 'obb', x: 2.3, z: 0, hx: .6, hz: .86, rot: 0, y0, y1: 68 }, { type: 'circle', x: -.25, z: -3.05, r: .16, y0, y1: 71 }, { type: 'obb', x: .07, z: -3.05, hx: .2, hz: .14, rot: 0, y0, y1: 67 }];
  const s = (x1, z1, x2, z2) => a.push({ type: 'seg', x1, z1, x2, z2, r: .05, y0, y1: 66.2 }); s(-4.2, -3.4, 4.6, -3.4); s(-4.2, -3.4, -4.2, 3.4); s(-4.2, 3.4, 4.6, 3.4); s(4.6, 3.4, 4.6, -.1); s(4.6, -1.9, 4.6, -3.4); s(4.6, -.1, 3.75, .55); return a;
}
