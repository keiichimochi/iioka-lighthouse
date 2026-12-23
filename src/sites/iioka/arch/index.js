// 建築モジュール: 飯岡灯台 + 飯岡刑部岬展望館〜光と風〜
import * as THREE from 'three';
import { PAV, fromPav } from '../pav.js';
import { Batch } from '../../../kit/shape.js';
import { makeMats, AU, am } from './mats.js';
import { lighthouse, lightBlockers, TX, LAMP_Y } from './lighthouse.js';
import { pavilion, pavilionUpper, pavBlockers, walkMeshes, F2, F3 } from './pavilion.js';
import { makeBeam } from './beam.js';
const st = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };

export async function create() {
  const group = new THREE.Group(), M = makeMats(), N = AU.uArchN; group.name = 'arch';
  // 発光部材(夜間のみ)
  const led = (name, col, day, nightL, c = 0xe8e2d6) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .5, emissive: col }); m.name = name; m.userData.noCast = true; m.userData.lv = [day, nightL]; return m; };
  M.led = led('led', 0xffc98a, 6, 22); M.led2 = led('led2', 0xffa860, 0, 26); M.ledSmall = led('ledSmall', 0xffa050, 0, 9); M.glassDome = am('dome', { color: 0xb9c4c4, roughness: .2, clearcoat: .8, clearcoatRoughness: .1 }, 'none', { grime: .5 });
  M.roofTop2 = M.conc; M.stainlessIn = am('stainlessIn', { color: 0xd5d2cc, metalness: .9, roughness: .3 }, 'int', { grime: 0 });
  const A = new Batch(), P = new Batch(), pav = new THREE.Group(), light = new THREE.Group(); lighthouse(A, M); pavilion(P, M); pavilionUpper(P, M);
  pav.position.set(PAV.x, 65, PAV.z); pav.rotation.y = PAV.rot; const tris = A.build(light) + P.build(pav); group.add(light, pav);
  // 灯火
  const lp = new THREE.Vector3(TX, 65.1 + LAMP_Y, 0), amp = { value: 0 }, beam = makeBeam(lp, amp), lamp = new THREE.PointLight(0xfff0d8, 0, 70, 2); lamp.position.copy(lp); lamp.position.y += .02; group.add(beam, lamp);
  // 周囲への漏れ光(館内→西芝生, 南面, デッキ→広場)
  const spill = [[-11.2, 5.2, 0, 0xffb877, .45, 26], [-2, 5.2, 9.0, 0xffb877, .4, 24]].map(([x, y, z, c, I, d]) => { const l = new THREE.PointLight(c, 0, d, 2), w = fromPav(x, z); l.position.set(w[0], 65 + y, w[1]); l.userData.I = I; group.add(l); return l; });
  { const l = new THREE.SpotLight(0xffa468, 0, 46, 1.15, 1, 2), a = fromPav(12.4, 0), b = fromPav(19.5, 0); l.position.set(a[0], 75.2, a[1]); l.target.position.set(b[0], 65, b[1]); l.userData.I = 26; group.add(l, l.target); spill.push(l); }
  const walk = walkMeshes(); for (const w of walk) group.add(w);
  { const g = new THREE.PlaneGeometry(9.1, 7.1).rotateX(-Math.PI / 2).translate(.2, 65.15, 0), m = new THREE.Mesh(g, walk[0].material); m.name = 'walk'; group.add(m); walk.push(m); }
  const W = (x, y, z, yaw, pitch = -3) => { const [a, b] = fromPav(x, z); return { pos: [a, 65 + y + 1.6, b], yaw, pitch }; };
  const warp = { deck: W(-7.4, F3, 2.4, 250, -3), deckLight: W(-5.2, F3, 5.2, 201, -7), room: W(-3.2, F2, 3.0, 262, -2), landing: W(12, F2, 5.8, 259, 4), stairs: W(27, -.3, 2, 262, 7), light: { pos: [9, 66.7, 5.2], yaw: 297, pitch: 12 } };
  let fil = 0;
  return { group, walk, warp, blockers: [...lightBlockers(), ...pavBlockers()], tris,
    update(dt, s) {
      const n = s.night ?? 0; N.value = n; AU.uArchI.value = .5 + .1 * n; for (const m of [M.led, M.led2, M.ledSmall]) { const [d, k] = m.userData.lv; m.emissiveIntensity = d + (k - d) * n; } M.gblock.emissiveIntensity = .16 * n; for (const l of spill) { l.intensity = l.userData.I * n; }
      // 等明暗白光: 明3秒・暗3秒
      const p = s.time % 6, on = st(0, .25, p) * (1 - st(3, 3.25, p)), lv = (s.night > 0 ? 1 : 0) * on; fil = Math.pow(lv, 1.6); AU.uLamp.value = fil; lamp.intensity = .22 * fil; 
      const vis = Math.max(s.vis ?? 200, 1); amp.value = fil * .5 * (.03 + 2.2 / (vis + 6)); beam.visible = fil > .001;
    } };
}
