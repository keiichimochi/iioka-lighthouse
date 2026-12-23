import * as THREE from 'three';
import './core/chunks.js';
import { LightProbeGridWebGL } from 'three/addons/lighting/LightProbeGridWebGL.js';
import { loadHeights, heightAt } from './core/height.js';
import { U } from './core/shared.js';
import { A, Atmosphere } from './core/atmosphere.js';
import { Ocean } from './core/ocean.js';
import { Post } from './core/post.js';
import { Player } from './core/player.js';
import { SITE, siteModule } from './core/site.js';
import { makeUI } from './core/ui.js';
import { solar, dirOf } from './core/sun.js';
const Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d, vec = (k) => Q.get(k)?.split(',').map(Number), sm = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
const TEST = Q.has('cam') || Q.has('warp') || Q.has('shot');
const load = document.createElement('div'); load.id = 'load'; load.innerHTML = `<div id="lt">${SITE.title}を準備しています</div><i></i>`; document.title = SITE.page || document.title; document.body.append(load);
const prog = async (p, t) => { load.querySelector('i').style.setProperty('--p', p + '%'); load.querySelector('#lt').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };
const R = new THREE.WebGLRenderer({ antialias: false, reversedDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false; document.body.prepend(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, .12, 4e5); scene.add(cam);
const S = { hour: num('t', 16.45), day: num('day', SITE.days[0][0]), vis: num('vis', 220), wet: num('wet', .6), fov: 64, play: false, preset: SITE.start, yaw: 0 };
// 解像度: 画素数の上限で決め、実測フレーム時間に応じて自動調整
const QL = { auto: [1.3e6, .9e6], smooth: [.9e6, .42e6], max: [3.2e6, 3.2e6] }; let q = Q.get('q') || (TEST ? 'max' : 'auto'), cap = QL[q][0], ceil = 2.6e6, calm = 0; const size = () => { const pr = Math.min(devicePixelRatio, 2), w = innerWidth * pr, h = innerHeight * pr, k = Math.min(1, Math.sqrt(cap / (w * h))); return [Math.round(w * k), Math.round(h * k)]; };
const out = () => { const k = Math.min(devicePixelRatio, 2) * Math.min(1, Math.sqrt(3.7e6 / (innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2))); const w = Math.round(innerWidth * k), h = Math.round(innerHeight * k), c = R.domElement; if (c.width !== w || c.height !== h) R.setSize(w, h, false); };
await loadHeights(); await prog(12, '空と海を計算しています');
const atm = new Atmosphere(R); atm.setVisibility(S.vis); atm.mesh.material.uniforms.uFar.value = R.capabilities.reversedDepthBuffer ? 0 : 1; const ocean = SITE.sea ? new Ocean(R) : null; scene.add(atm.mesh); if (ocean) scene.add(ocean.mesh);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 700 }); sun.shadow.normalBias = num('nb', .06); sun.shadow.bias = num('bias', 0); sun.shadow.radius = 1.6; scene.add(sun, sun.target);
const mods = {}, off = (Q.get('off') || '').split(',');
for (const [k, p, t, f] of [['terrain', 25, SITE.loading || '地形を組み立てています', () => import('./terrain/index.js')], ...(await siteModule()).modules]) {
  if (off.includes(k)) continue; await prog(p, t); const t0 = performance.now(); try { mods[k] = await (await f()).create({ renderer: R, scene, camera: cam }); scene.add(mods[k].group); } catch (e) { console.error(k, e.stack); } console.log(k, 'create', (performance.now() - t0) | 0, 'ms');
}
const all = Object.values(mods), W = Object.assign({}, ...all.map(m => m.warp || {}));
const pl = new Player(cam, R.domElement); pl.walk = all.flatMap(m => m.walk || []); pl.blockers = all.flatMap(m => m.blockers || []); pl.walk.forEach(w => { w.updateWorldMatrix(true, false); });
const eye = (x, z) => [x, heightAt(x, z) + 1.6, z];
// ワープ: site.json の値を土台に、モジュールが返す位置(from)、最後に set で上書きする
const warps = {}; for (const [k, { label, from, ground, pos, yaw = 0, pitch = 0, fov, set }] of Object.entries(SITE.warps)) { if (from && !W[from] && !pos && !ground) continue; warps[k] = { label, pos: pos || (ground && eye(...ground)), yaw, pitch, fov, ...(from && W[from]), ...set }; }
const presets = SITE.presets;
const event = (ev, day) => { let a = ev === 'rise' ? 4 : 12, b = ev === 'rise' ? 12 : 20; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; (solar(day, m).alt > -.27) === (ev === 'rise') ? b = m : a = m; } return a; };
let dirty = true, ui = null, giJob = null, giFor = -99, giT = 0;
const api = {
  site: SITE, presets, warps,
  set(o) { Object.assign(S, o); if ('vis' in o) atm.setVisibility(S.vis); if ('hour' in o || 'day' in o) S.preset = ''; dirty = true; ui?.sync(S); },
  preset(k, move = true) { const p = presets[k]; api.set({ hour: event(p.ev, S.day) + p.off, vis: p.vis, wet: p.wet }); S.preset = k; if (move) { pl.warp({ ...warps[p.warp], yaw: p.yaw, pitch: p.pitch }); pl.setFov(64); } post.snap = 4; ui?.sync(S); },
  quality(k) { q = k; S.q = k; cap = QL[k][0]; ceil = 2.6e6; calm = 0; dispatchEvent(new Event('resize')); },
  warp(k) { if (!warps[k]) return; pl.warp(warps[k]); pl.setFov(warps[k].fov || 64); }, fov(f) { pl.setFov(f); }, play() { S.play = !S.play; ui.sync(S); },
};
await prog(75, '光を計算しています');
let post; { const [w, h] = size(); out(); post = new Post(R, w, h); }
// GI: 3Dプローブ格子(L2 SH)。広場・デッキ・灯台まわりの多重バウンスを実行時にベイク
const grid = new LightProbeGridWebGL(...SITE.gi.size, ...SITE.gi.cells); grid.position.set(...SITE.gi.center); if (!Q.has('nogi')) scene.add(grid); const NP = SITE.gi.cells.reduce((a, b) => a * b);
// ベイク用の代理地形(詳細地形・植生・市街は描かない)
const proxy = (() => { const g = new THREE.PlaneGeometry(...SITE.proxy.size, ...SITE.proxy.seg).rotateX(-Math.PI / 2).translate(SITE.proxy.center[0], 0, SITE.proxy.center[1]), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) - .03); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(...SITE.proxy.albedo), roughness: 1 })); m.receiveShadow = true; m.visible = false; scene.add(m); return m; })();
const hide = []; scene.traverse(o => { if (o.userData.noGI || o.isInstancedMesh || o.isPoints || o.name === 'ocean') hide.push(o); });
function bakeStep(n) { // n個ずつ。直接光1パス + 間接2パス
  const v = hide.map(o => o.visible); hide.forEach(o => o.visible = false); proxy.visible = true; const c = Math.min(n, NP - giJob.i);
  grid.bake(R, scene, { cubemapSize: 12, near: .15, far: 5000, start: giJob.i, count: c, pass: giJob.p }); hide.forEach((o, i) => o.visible = v[i]); proxy.visible = false; giJob.i += c; if (giJob.i >= NP) { giJob.i = 0; if (++giJob.p > giJob.end) giJob = null; }
}
const st = { time: 0, hour: 0, sunDir: U.uSunDir.value, sunAlt: 0, night: 0, camera: cam, fov: 64, wet: S.wet, vis: S.vis }, sc = new THREE.Vector3(), last = new THREE.Vector3(1e9);
function applyTime() {
  const s = solar(S.day, S.hour); st.sunAlt = s.alt; st.sunAz = s.az; dirOf(s.alt, s.az, U.uSunDir.value); const n = sm(-s.alt, -.6, 3.2); U.uNight.value = st.night = n; A.uGlow.value = n; U.uWet.value = st.wet = S.wet; st.vis = S.vis; st.hour = S.hour;
  scene.environment = atm.update(); const c = U.uSunCol.value; sun.color.copy(c); const m = Math.max(c.r, c.g, c.b, 1e-4); sun.color.multiplyScalar(1 / m); sun.intensity = m > 2e-4 ? m : 0; last.set(1e9, 0, 0);
}
function sunShadow() { // テクセル単位にスナップして揺れを防ぐ
  const p = cam.position; if (p.distanceTo(last) < 2.5 && (frame & 3)) return; last.copy(p); const c = sc.set(clamp(p.x, ...SITE.shadow.x), SITE.shadow.y, clamp(p.z, ...SITE.shadow.z)); sun.position.copy(c).addScaledVector(U.uSunDir.value, 330); sun.target.position.copy(c); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = sun.intensity > 0;
}
let frame = 0, t0 = performance.now(), acc = 0, cnt = 0; const fixT = num('time', NaN);
function tick(dt) {
  frame++; R.info.reset(); U.uTime.value = st.time = isNaN(fixT) ? st.time + dt : fixT; if (S.play) { S.hour += dt * .12; if (S.hour > 21) S.hour = 4.5; S.preset = ''; dirty = true; }
  if (dirty && (frame % (S.play ? 3 : 1) === 0)) { applyTime(); dirty = false; if (!S.play || (frame % 9) === 0) ui?.sync(S); }
  if (!freeCam) pl.update(dt); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); st.fov = S.fov = cam.fov; S.yaw = pl.yaw; if (Math.abs(lastF - cam.fov) > .01) { lastF = cam.fov; ui?.sync(S); }
  for (const m of all) m.update?.(dt, st);
  if (ocean) { const l = SITE.sea.lamp; if (l) ocean.u.uLamp.value.w = st.night * ((st.time % l.period) < l.on ? 1 : 0) * l.power; ocean.update(); } sunShadow();
  if (!giJob && Math.abs(st.sunAlt - giFor) > (st.sunAlt > 12 ? 3 : .5) && performance.now() - giT > 1200 && !Q.has('nogi')) { giJob = { i: 0, p: 1, end: 2, n: Math.abs(st.sunAlt - giFor) > 3 ? 3 : 1 }; // 直前の格子を間接光源に使い、明るさを跳ねさせず収束
    giFor = st.sunAlt; giT = performance.now(); }
  if (giJob && frame > 2 && !TEST) bakeStep(giJob.n);
  post.render(scene, cam, dt);
}
let freeCam = false, lastF = 0; { const c = vec('cam'), a = vec('at'); if (c) { freeCam = true; cam.position.set(...c); cam.fov = num('fov', 64); cam.lookAt(...a); cam.updateProjectionMatrix(); } }
if (Q.get('ui') !== '0') { ui = makeUI(api); pl.onFov = f => { if (S.fov !== f) ui.sync({ ...S, fov: f }); }; }
if (!Q.has('t')) api.preset(Q.get('preset') || SITE.start, !freeCam); if (Q.has('vis')) api.set({ vis: +Q.get('vis') }); if (Q.has('warp')) { api.warp(Q.get('warp')); if (Q.has('yaw')) pl.yaw = num('yaw'); if (Q.has('pitch')) pl.pitch = num('pitch'); if (Q.has('fov')) { pl.setFov(num('fov')); cam.fov = pl.tFov; } } else if (Q.has('t') && !freeCam) pl.warp(warps[presets[SITE.start].warp]);
applyTime(); dirty = false; await prog(88, '間接光を焼き込んでいます'); addEventListener('resize', () => { const [w, h] = size(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); out(); post.resize(w, h); });
{ const t = performance.now(); last.set(1e9, 0, 0); sunShadow(); if (!Q.has('nogi')) { giJob = { i: 0, p: 0, end: 1 }; giFor = st.sunAlt; while (giJob) { bakeStep(NP); await prog(92, '間接光を焼き込んでいます'); } } R.getContext().finish(); console.log('GI bake', (performance.now() - t) | 0, 'ms'); }
for (let i = 0; i < 4; i++) tick(1 / 60); ui?.sync(S); await prog(100, 'まもなく始まります');
if (TEST) { // 静止画検証 + GPU時間の実測
  const gl = R.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < 8; i++) { tick(1 / 60); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const c = R.info.render; console.log('frame', ((performance.now() - t) / 8).toFixed(1), 'ms calls', c.calls, 'tris', c.triangles, 'size', post.w, post.h, 'EV', (() => { const b = new Float32Array(4); R.readRenderTargetPixels(post.expo[post.ei], 0, 0, 1, 1, b); return b[0].toFixed(2); })(), 'sun', st.sunAlt.toFixed(2), st.sunAz.toFixed(1), S.hour.toFixed(2)); load.remove(); window.__ready = true;
} else { load.style.opacity = 0; setTimeout(() => load.remove(), 1000); }
window.__app = { S, api, pl, cam, post, scene, R, st, U, A, warps };
// 60fpsを目標に描画画素数を調整。重ければ比例して下げ、安定が続けば少しずつ上げる(失敗した上限は覚えておく)
function adapt(ms) {
  if (q === 'max') return; const lo = QL[q][1];
  const full = innerWidth * innerHeight * Math.min(devicePixelRatio, 2) ** 2, cur = Math.min(cap, full), old = cap;
  if (ms > 18.5) { calm = 0; if (cur > lo) { if (!giJob) ceil = cur * .97; cap = Math.max(lo, cur * clamp(15.5 / ms, .6, .92)); } }
  else if (++calm >= 8 && !giJob) { calm = 0; ceil *= 1.01; if (cur < full) cap = Math.min(cur * 1.12, ceil, 2.6e6); }
  if (Math.abs(cap - old) > old * .02) dispatchEvent(new Event('resize'));
}
if (!TEST || Q.has('run')) { t0 = performance.now(); (function loop() { requestAnimationFrame(loop); const n = performance.now(), dt = Math.min((n - t0) / 1000, .1); acc += n - t0; t0 = n; tick(dt); window.__ready = true;
  if (++cnt === 40) { const ms = acc / cnt; window.__ms = ms; acc = cnt = 0; if (document.visibilityState === 'visible') adapt(ms); } })(); }
