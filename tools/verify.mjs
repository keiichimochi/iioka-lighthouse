// 実ブラウザで起動時間・歩行・UI・フレーム時間・エラーを確認する: node tools/verify.mjs <url> [新規プロファイルdir]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const url = process.argv[2] || 'http://localhost:5173/', prof = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'iioka-verify-'));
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
  for (const k of ['deck', 'light', 'cliff', 'plaza', 'bell', 'room']) { await p.evaluate(k => __app.api.warp(k), k); await wait(500); console.log('     ' + k, 'pos', (await pos()).join(','), 'ms(中央/95%)', ((await wait(2200), await fps(60))).join(' ')); }
  const walk = async (k, yaw, ms) => { await p.evaluate(y => { __app.pl.yaw = y; }, yaw); await p.keyboard.down('ShiftLeft'); await p.keyboard.down(k); await wait(ms); await p.keyboard.up(k); await p.keyboard.up('ShiftLeft'); await wait(250); return pos(); };
  await p.evaluate(() => __app.api.warp('plaza')); await wait(300); const a0 = await pos(), a1 = await walk('KeyW', a0[3], 4000); ok(a1[1] > a0[1] + 1.5, `大階段を上る y ${a0[1]}→${a1[1]}`);
  await p.evaluate(() => __app.api.warp('deck')); await wait(300); const d0 = await pos(), d1 = await walk('KeyW', 250, 2500); ok(Math.abs(d1[1] - d0[1]) < .4, `デッキ手すりで止まる ${d0.slice(0, 3)}→${d1.slice(0, 3)}`);
  await p.evaluate(() => __app.api.warp('cliff')); await wait(300); const c0 = await pos(), c1 = await walk('KeyW', 180, 2500); ok(c1[1] > 55, `崖の柵で止まる ${c0.slice(0, 3)}→${c1.slice(0, 3)}`);
  const btn = async (sel, i) => (await p.$$(sel))[i].click();
  for (let i = 0; i < 3; i++) { await btn('#pre button', i); await wait(300); console.log('     プリセット', await p.evaluate(() => [document.querySelector('#clk').textContent, __app.S.preset, __app.st.sunAlt.toFixed(1)].join(' '))); }
  const set = (id, v) => p.$eval(id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  await set('#iT', 12); await wait(200); ok(await p.evaluate(() => __app.S.hour === 12 && __app.st.sunAlt > 25), '時刻スライダー'); await set('#iV', .1); await wait(100); ok(await p.evaluate(() => __app.S.vis < 20), '視程スライダー'); await set('#iF', .8); await wait(1300); ok(await p.evaluate(() => __app.cam.fov < 10), '望遠スライダー'); await p.keyboard.press('KeyZ'); await wait(1500); ok(await p.evaluate(() => __app.cam.fov > 50), 'Zで広角へ戻る');
  await btn('#wp button', 1); await wait(200); await p.click('#play'); await wait(1500); ok(await p.evaluate(() => __app.S.hour > 12.05), '時間を進める'); await p.click('#play');
  await p.click('#ui header'); ok(await p.$eval('#ui', e => e.dataset.c === '1'), 'パネルを折りたたむ'); await p.click('#ui header');
  await p.setViewport({ width: 1100, height: 700 }); await wait(500); ok(await p.evaluate(() => Math.abs(__app.cam.aspect - 1100 / 700) < .01), 'リサイズ'); await p.setViewport({ width: 1600, height: 900 }); await wait(300);
  await btn('#pre button', 1); await wait(2500); await p.screenshot({ path: 'shots/verify.jpg', type: 'jpeg', quality: 88 }); ok(!errs.length, 'エラー・警告 ' + errs.length); errs.slice(0, 6).forEach(e => console.log('     ', e));
} finally { await b.close(); } process.exit(bad ? 1 : 0);
