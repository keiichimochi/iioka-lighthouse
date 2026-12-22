// 敷地の舗装マスク(7.8cm/px)。A: R=アスファルト G=煉瓦 B=白線 / B: R=コンクリート G=敷地内 B=植込み土
import * as THREE from 'three';
import { fromPav } from '../core/height.js';
export const SITE = { x0: -40, z0: -115, size: 160 };
export function siteMasks() {
  const N = 2048, mk = () => { const c = new OffscreenCanvas(N, N), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.setTransform(N / SITE.size, 0, 0, N / SITE.size, -SITE.x0 * N / SITE.size, -SITE.z0 * N / SITE.size); g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round'; return [c, g]; };
  const [ca, a] = mk(), [cb, b] = mk();
  const path = (g, p, close) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); if (close) g.closePath(); };
  const smooth = (g, p) => { g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) { const m = i === p.length - 2 ? p[i + 1] : [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]; g.quadraticCurveTo(...p[i], ...m); } };
  const max = (g, col, f) => { g.globalCompositeOperation = 'lighten'; g.fillStyle = g.strokeStyle = col; f(); };
  const P1 = [[3, -1], [20, -3.5], [34, -6.6], [48, -10], [54, -13], [60, -17]], P2 = [[57, -14], [62, -9], [68, -2], [74, 4.6], [80, 7], [86, 4.2], [89, -3], [88, -9], [86, -13]], RD = [[60, -12], [60, -26], [56, -38], [45, -48], [30, -57], [12, -70], [-8, -88], [-28, -112], [-40, -135]];
  const lot = [[62, -28], [77, -5.6], [101, -18.5], [94, -31], [80, -61], [66, -84], [40, -96], [22, -66], [46, -47], [57, -37]];
  // 敷地(芝)
  b.filter = 'blur(6px)';
  max(b, '#0f0', () => { path(b, [[-6.6, 9.8], [20, 9.3], [45, 8.3], [60, 9.8], [80, 10.8], [106, 9.8], [109, -18], [97, -31], [82, -63], [64, -90], [30, -100], [-10, -112], [-34, -112], [-20, -70], [-16.5, -52], [-12.6, -31], [-8.6, -5]], true); b.fill(); });
  b.filter = 'none';
  // 縁石(コンクリート)
  max(b, '#f00', () => {
    for (const [p, w] of [[P1, 3.5], [P2, 3.1], [RD, 10.2]]) { smooth(b, p); b.lineWidth = w; b.stroke(); }
    path(b, lot, true); b.lineWidth = .35; b.stroke(); b.fill();
    b.beginPath(); b.arc(38, -27, 12.9, 0, 7); b.fill();
    b.fillRect(-4.7, -3.2, 9.2, 6.6); // 灯台基部
    const q = [[-19.5, -10.6], [22.5, -10.6], [22.5, 10.8], [-19.5, 10.8]].map(v => fromPav(...v)); path(b, q, true); b.fill();
    b.save(); b.translate(58, -6.5); b.rotate(-.35); b.fillRect(-4.4, -3.4, 8.8, 6.8); b.restore();
    b.fillRect(28.8, -.9, 6.6, 3.6);
    path(b, [[-4, -14.5], [-9.6, -31.5]]); b.lineWidth = 1.2; b.stroke();
  });
  // アスファルト
  max(a, '#f00', () => { for (const [p, w] of [[P1, 3.2], [P2, 2.8], [RD, 9.6]]) { smooth(a, p); a.lineWidth = w; a.stroke(); } path(a, lot, true); a.fill(); });
  // 煉瓦
  max(a, '#0f0', () => { a.beginPath(); a.arc(38, -27, 12.55, 0, 7); a.fill(); const q = [[19, -8.6], [30, -8.6], [30, 8.6], [19, 8.6]].map(v => fromPav(...v)); path(a, q, true); a.fill(); });
  // アスファルトから植込み・島を抜く
  const cut = (g, col, f) => { g.globalCompositeOperation = 'multiply'; g.fillStyle = g.strokeStyle = col; f(); };
  const isl = [[[46.8, -54], [53, -53.4], [64.4, -43.4], [60, -42]], [[74.5, -31.8], [84, -36], [85, -34], [75.5, -29.6]]];
  const bed = g => { g.beginPath(); g.arc(38, -27, 19, -1.75, -.35); g.arc(38, -27, 16, -.35, -1.75, true); g.closePath(); g.fill(); g.beginPath(); g.arc(38, -27, 18.6, -.2, .42); g.arc(38, -27, 14.6, .42, -.2, true); g.closePath(); g.fill(); };
  for (const g of [a, b]) cut(g, g === a ? '#000' : '#0ff', () => { for (const p of isl) { path(g, p, true); g.fill(); } bed(g); });
  max(b, '#f00', () => { b.lineWidth = .18; for (const p of isl) { path(b, p, true); b.stroke(); } b.beginPath(); b.arc(38, -27, 19.05, -1.75, -.35); b.stroke(); });
  max(b, '#00f', () => bed(b));
  // 白線
  max(a, '#00f', () => {
    a.lineCap = 'butt'; a.lineWidth = .13;
    const row = (x, z, n, sgn, d = 5) => { const u = [.535, .845], v = [.845 * sgn, -.535 * sgn]; for (let i = 0; i <= n; i++) { const X = x + u[0] * 2.55 * i, Z = z + u[1] * 2.55 * i; path(a, [[X, Z], [X + v[0] * d, Z + v[1] * d]]); a.stroke(); } path(a, [[x, z], [x + u[0] * 2.55 * n, z + u[1] * 2.55 * n]]); a.stroke(); };
    row(64.2, -25.4, 8, 1); row(79.6, -31, 6, 1); row(79.6, -31, 6, -1); row(93.6, -31.2, 5, -1); row(75, -68, 5, -1); row(63, -61, 5, 1);
    smooth(a, RD); a.setLineDash([5, 5]); a.lineWidth = .15; a.stroke(); a.setLineDash([]);
  });
  const T = c => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; };
  return [T(ca), T(cb)];
}
