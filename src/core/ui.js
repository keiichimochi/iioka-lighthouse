const css = `#ui{position:fixed;top:16px;right:16px;width:276px;font:13px/1.5 "Hiragino Sans","Noto Sans JP",sans-serif;color:#eef1f4;background:rgba(12,17,24,.62);backdrop-filter:blur(14px);border-radius:10px;overflow:hidden;user-select:none;max-height:calc(100vh - 32px);overflow-y:auto}
#ui[data-c="1"] .b{display:none}#ui[data-c="1"]{width:auto}
#ui header{all:unset;display:flex;width:100%;box-sizing:border-box;align-items:center;justify-content:space-between;gap:16px;padding:10px 14px;cursor:pointer}#ui header b{font-weight:600}#ui header span{font-variant-numeric:tabular-nums;color:#c9d2db}
#ui .b{padding:2px 14px 14px;display:grid;gap:12px}#ui label{display:grid;grid-template-columns:1fr auto;gap:2px 8px}#ui label output{font-variant-numeric:tabular-nums;color:#c9d2db}#ui input[type=range]{grid-column:1/-1;width:100%;margin:4px 0;accent-color:#f0b26a}
#ui button,#ui select{font:inherit;color:inherit;background:rgba(255,255,255,.09);border:0;border-radius:6px;padding:7px 10px;cursor:pointer;text-align:left}#ui button:hover,#ui select:hover{background:rgba(255,255,255,.17)}#ui :focus-visible,#hint :focus-visible{outline:2px solid #f0b26a;outline-offset:2px}#ui button[aria-pressed=true]{background:#e8a558;color:#1b1206}
#ui .s{display:grid;gap:5px}#ui .r{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}#ui .r button{text-align:center;padding:7px 4px}#ui small{color:#a9b4be;font-size:11px;line-height:1.5}#ui option{color:#111}
#hint{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);font:13px/1.6 "Hiragino Sans","Noto Sans JP",sans-serif;color:#fff;background:rgba(12,17,24,.55);padding:8px 16px;border-radius:8px;transition:opacity .8s;pointer-events:none;white-space:nowrap}@media(max-width:640px){#hint{white-space:normal;width:80vw}#ui{width:240px}}
#scope{position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(circle at 50% 50%,transparent 0 45vmin,rgba(0,0,0,.55) 47vmin,rgba(0,0,0,.93) 51vmin)}#scope p{position:absolute;bottom:20px;left:0;right:0;text-align:center;margin:0;color:#dfe5ea;font:13px "Hiragino Sans",sans-serif;font-variant-numeric:tabular-nums}
#load{position:fixed;inset:0;background:#0b1119;color:#dfe5ea;display:grid;place-content:center;gap:12px;font:15px/1.7 "Hiragino Sans","Noto Sans JP",sans-serif;text-align:center;transition:opacity 1s}#load i{display:block;width:240px;height:2px;background:#26313d}#load i::after{content:"";display:block;height:100%;width:var(--p,0%);background:#f0b26a;transition:width .3s}`;
const hm = h => { const m = Math.round(h * 60) % 1440; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export function makeUI(api) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css })); const el = document.createElement('div'); el.id = 'ui'; el.dataset.c = innerWidth < 640 ? 1 : 0;
  el.innerHTML = `<header role="button" tabindex="0" aria-label="設定パネルの開閉"><b>刑部岬</b><span id="clk"></span></header><div class="b">
  <div class="s" id="pre"></div>
  <label>時刻<output id="oT"></output><input id="iT" type="range" min="4.5" max="21" step="0.01" aria-label="時刻"></label>
  <button id="play" aria-pressed="false">時間を進める</button>
  <label>視程（大気透明度）<output id="oV"></output><input id="iV" type="range" min="0" max="1" step="0.001" aria-label="視程"></label>
  <label>路面の濡れ<output id="oW"></output><input id="iW" type="range" min="0" max="1" step="0.01" aria-label="路面の濡れ"></label>
  <label>望遠<output id="oF"></output><input id="iF" type="range" min="0" max="1" step="0.001" aria-label="望遠ズーム"></label>
  <select id="day" aria-label="日付"><option value="24">1月24日（東南東の朝日）</option><option value="53">2月22日（ダイヤモンド富士の頃）</option><option value="356">12月22日（冬至）</option></select>
  <select id="ql" aria-label="画質"><option value="auto">画質：標準（自動調整）</option><option value="smooth">画質：なめらかさ優先</option><option value="max">画質：最高精細</option></select>
  <div class="r" id="wp"></div>
  <small>地形・空中写真：国土地理院タイルを加工して作成<br>建物・道路・海岸線：© OpenStreetMap contributors</small></div>`;
  document.body.append(el); const $ = i => el.querySelector('#' + i), hint = Object.assign(document.createElement('div'), { id: 'hint', textContent: 'クリックで視点操作　WASDで歩く　Shiftで早足　ホイールかZで望遠' }), sc = Object.assign(document.createElement('div'), { id: 'scope', innerHTML: '<p></p>' }); document.body.append(sc, hint); setTimeout(() => hint.style.opacity = 0, 9000);
  const hd = el.querySelector('header'), tg = () => el.dataset.c = el.dataset.c === '1' ? 0 : 1; hd.onclick = tg; hd.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } };
  for (const [k, p] of Object.entries(api.presets)) { const b = document.createElement('button'); b.textContent = p.label; b.dataset.k = k; b.onclick = () => api.preset(k); $('pre').append(b); }
  for (const [k, w] of Object.entries(api.warps)) { const b = document.createElement('button'); b.textContent = w.label; b.onclick = () => api.warp(k); $('wp').append(b); }
  const v2 = x => 12 * (260 / 12) ** x, i2 = v => Math.log(v / 12) / Math.log(260 / 12), f2 = x => 64 * (2 / 64) ** x, i3 = f => Math.log(f / 64) / Math.log(2 / 64);
  $('iT').oninput = e => api.set({ hour: +e.target.value }); $('iV').oninput = e => api.set({ vis: v2(+e.target.value) }); $('iW').oninput = e => api.set({ wet: +e.target.value }); $('iF').oninput = e => api.fov(f2(+e.target.value)); $('day').onchange = e => api.set({ day: +e.target.value }); $('ql').onchange = e => api.quality(e.target.value); $('play').onclick = () => api.play();
  return { el, sync(s) { $('clk').textContent = $('oT').textContent = hm(s.hour); $('iT').value = s.hour; $('oV').textContent = Math.round(s.vis) + ' km'; $('iV').value = i2(s.vis); $('oW').textContent = Math.round(s.wet * 100) + '%'; $('iW').value = s.wet; $('oF').textContent = (Math.tan(.5585) / Math.tan(s.fov * Math.PI / 360)).toFixed(1) + '倍'; $('iF').value = Math.max(0, i3(s.fov)); $('day').value = s.day; $('play').setAttribute('aria-pressed', s.play); $('play').textContent = s.play ? '時間を止める' : '時間を進める';
    el.querySelectorAll('#pre button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === s.preset)); sc.style.opacity = s.fov < 14 ? 1 : 0; sc.firstChild.textContent = `${(Math.tan(.5585) / Math.tan(s.fov * Math.PI / 360)).toFixed(0)}倍　方位 ${Math.round((s.yaw % 360 + 360) % 360)}°`; } };
}
