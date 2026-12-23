// site.json の objects のうち、まだ部品(parts/<id>.js)がない物を灰色の箱で置く。構図と歩行経路を先に決めるための仮の形
import * as THREE from 'three';
import { heightAt } from '../core/height.js';
export function greybox(objects, done = []) {
  return async () => ({ async create() {
    const group = new THREE.Group(), blockers = [], mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(.35, .35, .34), roughness: .9 }); group.name = 'greybox';
    for (const { id, x, z, w, d, h, rot = 0, y = heightAt(x, z) } of objects) { if (done.includes(id)) continue;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.name = 'greybox:' + id; m.position.set(x, y + h / 2, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; group.add(m); blockers.push({ type: 'obb', x, z, hx: w / 2, hz: d / 2, rot, y0: y, y1: y + h }); }
    return { group, walk: [], blockers, update() {} };
  } });
}
