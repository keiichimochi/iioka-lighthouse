// 実ブラウザで起動時間・歩行・UI・フレーム時間・エラーを確認する: node tools/verify.mjs <url> [新規プロファイルdir]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const url = process.argv[2] || 'http://localhost:5173/', prof = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'iioka-verify-'));
// 実際の衝突判定と床判定を使った幅優先探索で、歩いて行ける地点を調べる
function reach(from, to, limit) {
  const { pl, warps } = __app, V = pl.pos.constructor, G = .3, key = v => [Math.round(v.x / G), Math.round(v.y / .8), Math.round(v.z / G)].join(), P = k => { const w = warps[k].pos; return new V(w[0], w[1] - pl.eye, w[2]); };
  const T = (to ? [].concat(to) : Object.keys(warps)).map(k => [k, P(k)]), got = new Set(), q = [P(from)], seen = new Set([key(q[0])]), t0 = performance.now(), R = Math.max(...T.map(([, p]) => p.distanceTo(q[0]))) + 60;
  for (let i = 0; i < q.length && got.size < T.length && performance.now() - t0 < limit; i++) { const c = q[i]; for (const [k, p] of T) if (Math.hypot(c.x - p.x, c.z - p.z) < .6 && Math.abs(c.y - p.y) < .7) got.add(k);
    for (let a = 0; a < 8; a++) { let n = c, ok = true; for (let s = 0; s < 2 && ok; s++) { const m = n.clone(); m.x += Math.cos(a * Math.PI / 4) * .15; m.z += Math.sin(a * Math.PI / 4) * .15; pl.collide(m); const g = pl.floor(m.x, n.y, m.z); if (g > n.y + .6 || g < n.y - 2.2) ok = false; else { m.y = g; n = m; } } if (!ok || n.distanceTo(q[0]) > R) continue; const k = key(n); if (!seen.has(k)) { seen.add(k); q.push(n); } } }
  return { got: [...got], missing: T.map(t => t[0]).filter(k => !got.has(k)) };
}
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: prof, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,900', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'NG  ', m); };
try {
  const p = await b.newPage(), errs = [], log = []; await p.setViewport({ width: 1600, height: 900 });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') errs.push(m.text().slice(0, 300)); else log.push(m.text()); }); p.on('requestfailed', r => errs.push('REQ ' + r.url()));
  const t0 = Date.now(); let stage = '', ts = t0; const watch = setInterval(() => p.evaluate(() => document.querySelector('#load')?.innerText || '').then(s => { if (s !== stage) { console.log('    ', ((Date.now() - t0) / 1000).toFixed(1) + 's', s.replace(/\n/g, ' ')); stage = s; } }).catch(() => {}), 250);
  await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__app', { timeout: 90000, polling: 200 }); clearInterval(watch); console.log('起動', ((Date.now() - t0) / 1000).toFixed(1), 's', log.filter(l => /bake/.test(l)).join());
  const wait = ms => new Promise(r => setTimeout(r, ms)), pos = () => p.evaluate(() => { const a = __app.pl; return [a.pos.x, a.pos.y, a.pos.z, a.yaw].map(v => +v.toFixed(2)); });
  const fps = (n = 90) => p.evaluate(n => new Promise(r => { const a = []; let l = performance.now(); const f = t => { const m = performance.now(); a.push(m - l); l = m; a.length < n ? requestAnimationFrame(f) : r((a.sort((x, y) => x - y), [a[n >> 1], a[n * .95 | 0]].map(v => +v.toFixed(1)).concat(__app.post.w + 'x' + __app.post.h))); }; requestAnimationFrame(f); }), n);
  await wait(1500);
  for (const k of await p.evaluate(() => Object.keys(__app.warps))) { await p.evaluate(k => __app.api.warp(k), k); await wait(500); console.log('     ' + k, 'pos', (await pos()).join(','), 'ms(中央/95%)', (await wait(1800), await fps(60)).join(' ')); }
  // 場所ごとの歩行条件(site.json の checks)
  const walk = async (yaw, ms) => { await p.evaluate(y => { if (y != null) __app.pl.yaw = y; }, yaw); await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW'); await wait(ms); await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft'); await wait(250); return pos(); };
  for (const c of await p.evaluate(() => __app.api.site.checks || [])) {
    if (c.type === 'walk') { await p.evaluate(k => __app.api.warp(k), c.warp); await wait(300); const a = await pos(), b = await walk(c.yaw ?? null, c.ms); ok((c.minRise == null || b[1] > a[1] + c.minRise) && (c.maxDy == null || Math.abs(b[1] - a[1]) < c.maxDy) && (c.minY == null || b[1] > c.minY), `${c.note} ${a.slice(0, 3)}→${b.slice(0, 3)}`); }
    if (c.type === 'reach') { const r = await p.evaluate(reach, c.from, c.to || null, 45000); ok(!r.missing.length, `${c.note} 到達 ${r.got.join('・')}${r.missing.length ? ' 未到達 ' + r.missing.join('・') : ''}`); }
  }
  const btn = async (sel, i) => (await p.$$(sel))[i].click();
  for (let i = 0; i < 3; i++) { await btn('#pre button', i); await wait(300); console.log('     プリセット', await p.evaluate(() => [document.querySelector('#clk').textContent, __app.S.preset, __app.st.sunAlt.toFixed(1)].join(' '))); }
  const set = (id, v) => p.$eval(id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await set('#iT', 12); await wait(200); ok(await p.evaluate(() => __app.S.hour === 12 && __app.st.sunAlt > 25), '時刻スライダー'); await set('#iV', .1); await wait(100); ok(await p.evaluate(() => __app.S.vis < 20), '視程スライダー'); await set('#iF', .8); await wait(1300); ok(await p.evaluate(() => __app.cam.fov < 10), '望遠スライダー'); await p.keyboard.press('KeyZ'); await wait(1500); ok(await p.evaluate(() => __app.cam.fov > 50), 'Zで広角へ戻る');
  await btn('#wp button', 0); await wait(200); await p.click('#play'); await wait(1500); ok(await p.evaluate(() => __app.S.hour > 12.05), '時間を進める'); await p.click('#play');
  await p.click('#ui header'); ok(await p.$eval('#ui', e => e.dataset.c === '1'), 'パネルを折りたたむ'); await p.click('#ui header');
  await p.setViewport({ width: 1100, height: 700 }); await wait(500); ok(await p.evaluate(() => Math.abs(__app.cam.aspect - 1100 / 700) < .01), 'リサイズ'); await p.setViewport({ width: 1600, height: 900 }); await wait(300);
  fs.mkdirSync('shots', { recursive: true }); await btn('#pre button', 1); await wait(2500); await p.screenshot({ path: process.env.SHOT || 'shots/verify.jpg', type: 'jpeg', quality: 88 }); ok(!errs.length, 'エラー・警告 ' + errs.length); errs.slice(0, 6).forEach(e => console.log('     ', e));
} finally { await b.close(); } process.exit(bad ? 1 : 0);
