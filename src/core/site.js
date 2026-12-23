// 表示する場所の設定。?site=<id> で選ぶ(既定 iioka)。場所ごとの値は src/sites/<id>/site.json だけに書く
const all = import.meta.glob('../sites/*/site.json', { import: 'default' }), mods = import.meta.glob('../sites/*/index.js');
export const SITE_ID = new URLSearchParams(location.search).get('site') || 'iioka';
const key = `../sites/${SITE_ID}/`; if (!all[key + 'site.json']) throw new Error(`場所の設定がありません: ${SITE_ID}`);
export const SITE = await all[key + 'site.json']();
/** 場所ごとのベイク済みデータのURL */
export const dataUrl = f => `./data/${SITE_ID}/${f}`;
/** src/sites/<id>/index.js の { modules, terrain } */
export const siteModule = () => mods[key + 'index.js']();
