// モジュール単体確認用ハーネス（本番レンダラーとは別の簡易ライティング）
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { loadHeights, heightAt } from './core/height.js';
import { U } from './core/shared.js';
import { SITE, siteModule } from './core/site.js';
const q = new URLSearchParams(location.search), T = q.get('t') || 'day', v = (k, d) => (q.get(k) || d).split(',').map(Number);
const S = { day: [35, 200, 90, 1, .35], dawn: [4, 118, 14, .1, .6], sunset: [3, 242, 10, .1, .6], night: [-9, 250, 0, 0, 1] }[T];
const R = new THREE.WebGLRenderer({ antialias: true, reversedDepthBuffer: true, preserveDrawingBuffer: true });
R.setSize(innerWidth, innerHeight); document.body.append(R.domElement); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.AgXToneMapping; R.toneMappingExposure = +(q.get('ev') || { day: .035, dawn: .16, sunset: .2, night: 6 }[T]);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(+(q.get('fov') || 60), innerWidth / innerHeight, .1, 4e5);
scene.add(cam);
const sd = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - S[0] * Math.PI / 180, Math.PI - S[1] * Math.PI / 180);
U.uSunDir.value.copy(sd); U.uNight.value = S[3 + 1] > .9 ? 1 : 0; U.uWet.value = S[4]; U.uSunCol.value.setRGB(1, .9, .8).multiplyScalar(S[2]);
const sky = new Sky(); sky.scale.setScalar(3e5); sky.material.uniforms.sunPosition.value.copy(sd); sky.material.uniforms.turbidity.value = 2;
const es = new THREE.Scene(); es.add(sky); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(es, 0, .1, 1e6).texture; scene.background = scene.environment;
const eI = { day: 12, dawn: 3, sunset: 3, night: .004 }[T]; scene.environmentIntensity = eI; scene.backgroundIntensity = eI;
const sun = new THREE.DirectionalLight(T === 'day' ? 0xfff2e0 : 0xffb070, S[2]); sun.position.copy(cam.position).addScaledVector(sd, 200); sun.target.position.copy(cam.position);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 500 }); sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .04; scene.add(sun, sun.target);
await loadHeights(); { const y = heightAt(0, 0); cam.position.set(...v('cam', `25,${y + 5},12`)); cam.lookAt(...v('at', `0,${y + 3},0`)); sun.position.copy(cam.position).addScaledVector(sd, 200); sun.target.position.copy(cam.position); }
const L = { terrain: () => import('./terrain/index.js') }; for (const [k, , , f] of (await siteModule()).modules) L[k] = f;
const mods = [], ms = (q.get('m') || Object.keys(L).filter(k => k !== 'terrain').join()).split(',').filter(Boolean);
for (const m of ms) { const t0 = performance.now(), o = await (await L[m]()).create({ renderer: R, scene, camera: cam }); scene.add(o.group); mods.push(o); console.log(m, 'create ms', (performance.now() - t0) | 0); }
if (!ms.includes('terrain')) { // 簡易地面
  const g = new THREE.PlaneGeometry(400, 400, 200, 200).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) - .02); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a7a55, roughness: 1 })); m.receiveShadow = true; scene.add(m);
}
const st = { time: +(q.get('time') || 1), hour: 12, sunDir: sd, sunAlt: S[0], night: U.uNight.value, camera: cam, fov: cam.fov, wet: S[4], vis: 200 };
for (let i = 0; i < 4; i++) { U.uTime.value = st.time; for (const m of mods) m.update?.(1 / 60, st); R.render(scene, cam); }
console.log('calls', R.info.render.calls, 'tris', R.info.render.triangles); document.title = 'ready';
