// usage: node tools/shoot.mjs <port> <out.jpg> "<query>" [...]   (dev.html) / queryが "/" で始まれば任意パス
// PAR=同時ページ数(既定2) W/H=解像度。読み込みエラー時は即中断する
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const [port, ...a] = process.argv.slice(2), W = +(process.env.W || 1600), Hh = +(process.env.H || 900);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: process.env.PROFILE || path.join(os.tmpdir(), 'iioka-shoot-' + port), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${W},${Hh}`, '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const jobs = []; for (let i = 0; i < a.length; i += 2) jobs.push([a[i], a[i + 1]]);
async function shot([out, q]) {
  const p = await b.newPage(), log = []; let fail; const failed = new Promise(r => fail = r);
  await p.setViewport({ width: W, height: Hh });
  p.on('console', m => { const t = m.text(); if (!/GPU stall|DevTools|\[vite\]|status of 404/.test(t)) log.push(`   ${m.type()} ${t.slice(0, 1500)}`); });
  p.on('pageerror', e => { log.push('   PAGEERROR ' + e.message); fail(1); });
  p.on('response', r => { if (r.status() >= 500) { log.push('   HTTP500 ' + r.url()); fail(1); } });
  const u = `http://localhost:${port}${q.startsWith('/') ? q : '/dev.html?' + q}`, t0 = Date.now();
  await p.goto(u, { waitUntil: 'domcontentloaded' });
  const ok = await Promise.race([p.waitForFunction("document.title==='ready'||window.__ready", { timeout: 45000, polling: 100 }).then(() => 1, () => 0), failed.then(() => 0)]);
  if (ok) { fs.mkdirSync(path.dirname(out), { recursive: true }); await p.screenshot({ path: out, type: 'jpeg', quality: 90 }); }
  console.log(ok ? 'OK  ' : 'FAIL', out, Date.now() - t0, 'ms\n' + log.join('\n')); await p.close();
}
try { await Promise.all(Array.from({ length: +(process.env.PAR || 2) }, async () => { while (jobs.length) await shot(jobs.shift()); })); } finally { await b.close(); }
