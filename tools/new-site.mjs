// 新しい場所のひな形を作る: node tools/new-site.mjs <id> <表示名> <緯度> <経度> [--sea]
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const a = process.argv.slice(2), sea = a.includes('--sea'), [id, title, lat, lon] = a.filter(v => !v.startsWith('--'));
if (!/^[a-z][a-z0-9-]*$/.test(id || '') || !title || !(Math.abs(+lat) <= 90) || !(Math.abs(+lon) <= 180)) { console.error('使い方: node tools/new-site.mjs <id(英小文字・数字・-)> <表示名> <緯度> <経度> [--sea]'); process.exit(1); }
const root = fileURLToPath(new URL('..', import.meta.url)), dir = `${root}src/sites/${id}`; if (fs.existsSync(dir)) { console.error('すでにあります: src/sites/' + id); process.exit(1); }
const base = JSON.parse(fs.readFileSync(root + 'src/sites/iioka/site.json', 'utf8')), P = (o, y) => ({ ...o, warp: 'start', yaw: y, pitch: 0 }), { sunrise, sunset, blue } = base.presets;
const site = {
  id, title, page: title, origin: { lat: +lat, lon: +lon, note: '原点にした物と、読み取った資料を書く' }, loading: '地形を組み立てています',
  height: { near: { cx: 0, cz: 0, size: 1024, n: 512 }, mid: { cx: 0, cz: 0, size: 12288, n: 1024 } }, pads: [],
  sea: sea ? { mid: { x0: -6144, z0: -6144, size: 12288 }, far: { x0: -48000, z0: -48000, size: 96000 } } : null,
  gi: { center: [0, 7, 0], size: [70, 14, 70], cells: [10, 4, 10] }, proxy: { center: [0, 0], size: [240, 240], seg: [48, 48], albedo: [.2, .18, .12] }, shadow: { x: [-60, 60], y: 5, z: [-60, 60] },
  start: 'sunset', warps: { start: { label: '入口', ground: [0, 12], yaw: 0, pitch: 0 } }, presets: { sunrise: P(sunrise, 112), sunset: P(sunset, 245), blue: P(blue, 245) }, days: base.days, credits: base.credits,
  objects: [], checks: [{ type: 'reach', note: '全地点へ歩いて行ける', from: 'start' }],
};
fs.mkdirSync(dir + '/parts', { recursive: true }); fs.mkdirSync(dir + '/cards'); fs.writeFileSync(dir + '/parts/.gitkeep', ''); fs.writeFileSync(dir + '/cards/.gitkeep', '');
fs.writeFileSync(dir + '/site.json', JSON.stringify(site, null, 2) + '\n');
fs.writeFileSync(dir + '/index.js', `// ${title}: parts/*.js を1ファイル1部品として自動で読み込む。部品がまだない物は灰色の箱になる
import { greybox } from '../../kit/greybox.js'; import site from './site.json';
const parts = Object.entries(import.meta.glob('./parts/*.js')).map(([f, load]) => [f.slice(8, -3), 50, '建物と小物を組み立てています', load]);
export const modules = [...parts, ['greybox', 60, '仮の形を置いています', greybox(site.objects, parts.map(p => p[0]))]];
/** 地形へ渡すこの場所だけの設定 */
export const terrain = () => import('./terrain.js');
`);
fs.writeFileSync(dir + '/terrain.js', `// 地形の設定。項目の意味は src/terrain/config.js。樹木は bake.json の trees を書いてベイクしたら true にする
export default { data: { trees: false } };
`);
console.log(`作成: src/sites/${id}/\n次: docs/BAKING.md の手順で public/data/${id}/ を作り、/?site=${id} を開く`);
