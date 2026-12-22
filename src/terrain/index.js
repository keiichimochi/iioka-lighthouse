import * as THREE from 'three';
import { createGround } from './ground.js';
import { createVeg } from './veg.js';
import { createCity } from './city.js';
import { createHarbor } from './harbor.js';
import { createLights } from './lights.js';
export async function create() {
  const group = new THREE.Group(); group.name = 'terrain';
  const G = await createGround(), [veg, city] = await Promise.all([createVeg(), createCity()]), harbor = await createHarbor(city), lights = await createLights(harbor.lights);
  for (const o of [G.group, veg, city.group, harbor.group]) o.traverse(c => c.userData.noGI = true); // 近景GIには寄与しない
  group.add(G.group, veg, city.group, harbor.group, lights.points);
  return { group, update(dt, s) { lights.update(s); }, walk: [], blockers: [] };
}
