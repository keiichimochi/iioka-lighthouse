import { THREE, Batch, D2R, heightAt } from '../../../kit/util.js';
import { U } from '../../../core/shared.js';
import { dataUrl } from '../../../core/site.js';
import { makeSigns } from './signs.js'; import { makeMats } from './mats.js';
import * as P from '../../../kit/props.js'; import { cars } from '../../../kit/cars.js'; import * as F from '../../../kit/plants.js'; import { bark } from '../../../kit/mats.js';
import { bell, statuePed, toilet } from './props.js'; import * as L from './layout.js';

async function statue(name) { const b = await (await fetch(dataUrl(`park_statue_${name}.bin`))).arrayBuffer(), [N, I] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry(); let o = 8; g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o, I), 1)); o += I * 4; const s = new Int16Array(b, o, N * 3), f = new Float32Array(N * 3); for (let i = 0; i < f.length; i++) f[i] = s[i] / 20000; o += N * 6; g.setAttribute('position', new THREE.BufferAttribute(f, 3)); const w = new Int16Array(b, o, N * 2), uv = new Float32Array(N * 2); for (let i = 0; i < uv.length; i++) uv[i] = w[i] / 1000; o += N * 4; const q = new Int8Array(b, o, N * 4), n = new Int8Array(N * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = q[i * 4 + k]; o += N * 4; g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, o, N * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
const warp = (x, z, yaw, pitch) => ({ pos: [x, heightAt(x, z) + 1.6, z], yaw, pitch });

export async function create() {
  const t0 = performance.now(), group = new THREE.Group(), blockers = [], walk = [], T = {}, tick = (k, f) => { const t = performance.now(), r = f(); T[k] = Math.round(performance.now() - t); return r; }; group.name = 'park';
  const [gj, gr] = await Promise.all([statue('joe'), statue('riki')]); T.fetch = Math.round(performance.now() - t0);
  const { tex, R } = tick('signs', makeSigns), m = makeMats(tex), b = new Batch(), sh = [];
  const base = L.BASE_Y, at = p => ({ base, ...p });
  tick('fence', () => { P.logFences(b, m.log, blockers, [L.FENCE_S, L.FENCE_W, L.FENCE_N]); P.metalFence(b, m.white, blockers, L.METAL_FENCE); P.stoneFence(b, m.granite, blockers, L.STONE_POSTS); });
  tick('props', () => {
    bell(b, m, R, blockers);
    // 案内板
    P.guideBoard(b, m, blockers, at({ ...L.GUIDE, art: R.kanko })); P.explainBoard(b, m, blockers, at({ ...L.EXPLAIN, art: R.gyobu }));
    P.stele(b, m, blockers, at({ ...L.STELE, art: R.stone })); P.stonePillar(b, m, { ...L.PILLAR, art: R.nami });
    P.mapMonument(b, m, blockers, walk, at({ ...L.MONUMENT, art: R.monu })); P.woodBoard(b, m, blockers, at({ ...L.WOOD_BOARD, art: R.toudai }));
    P.postPanel(b, m, blockers, at({ ...L.KOI_PANEL, art: R.koi })); P.noticePlates(b, m, L.NOTICES, R.danger);
    // 家具・設備
    P.parkBenches(b, m, blockers, L.BENCH, { base }); P.boxBenches(b, m, blockers, L.BOX_BENCHES, { base }); P.logTables(b, m, blockers, L.LOG_TABLES, { base });
    P.trashBins(b, m, blockers, L.TRASH, { art: R.trash, base }); P.uBollards(b, m, blockers, L.U_BOLLARDS, { base }); P.stoneBollards(b, m.granite, blockers, L.STONE_BOLLARDS, { base });
    for (const c of L.BED_CURBS) P.curb(b, m.concrete, c);
    P.manholes(b, m, L.MANHOLES); P.curveMirror(b, m, blockers, at(L.MIRROR)); P.busStop(b, m, blockers, at({ ...L.BUS_STOP, round: R.busR, timetable: R.bus })); P.parkingSign(b, m, blockers, at({ ...L.PARK_SIGN, art: R.park }));
    toilet(b, m, R, blockers);
  });
  tick('statue', () => { for (const [g, x, z, s, ry] of [[gj, 22, 4.6, 3, Math.PI + .08], [gr, 26, 4.6, 8, Math.PI - .06]]) { const me = new THREE.Mesh(g, m.statue); me.applyMatrix4(statuePed(b, m, R, blockers, x, z, ry, s)); me.castShadow = me.receiveShadow = true; me.name = 'park:statue'; group.add(me); sh.push([x, z, .85, .75, ry, .8]); } });
  const lights = tick('lamps', () => P.lamps(b, m, blockers, group, L.LAMPS, { base })); tick('cars', () => cars(b, m, R, blockers, sh, L.CARS, { base }));
  tick('pines', () => F.pines(b, bark(), group, blockers, L.PINES)); tick('shrubs', () => F.shrubs(group, { hedges: L.FBEDS, belts: L.SHRUB_BELTS, spots: L.SHRUBS, beds: L.FBEDS })); tick('susuki', () => F.susuki(group, L.SUSUKI)); const gs = tick('grass', () => F.grass(group, { area: L.GRASS_AREA, baseY: L.GRASS_Y, lawn: L.lawn, rough: L.roughGrass }));
  tick('merge', () => b.build(group));
  // 接地影(乗算)と、実光源を置かない街灯の光溜まり(加算)
  for (const l of [...L.SHADOWS, ...L.BENCH.map(([x, z, a]) => [x, z, 1.1, .55, -a * D2R, .5])]) sh.push(l);
  group.add(P.contactShadow(sh));
  const gp = P.lightPool(L.LAMPS.filter(l => !l.real).map(l => [l.x, l.z])); group.add(gp);
  if (new URLSearchParams(location.search).has('stat')) group.traverse(o => o.isMesh && console.log('  ', o.name, (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.count ?? 1) | 0));
  T.total = Math.round(performance.now() - t0); console.log('park', JSON.stringify(T));
  return {
    group, walk, blockers, warp: { plaza: warp(9.5, -2.2, 118, -1), cliff: warp(81, 8.2, 98, -4), bell: warp(18.4, -1.2, 196, 1) },
    update(dt, s) { gs.update(s.camera.position); const n = U.uNight.value; for (const l of lights) l.intensity = l.userData.I * n; gp.visible = n > .01; },
  };
}
