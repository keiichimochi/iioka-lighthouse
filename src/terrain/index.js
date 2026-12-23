import * as THREE from 'three';
import { createGround } from './ground.js';
import { createVeg } from './veg.js';
import { createCity } from './city.js';
import { createLights } from './lights.js';
import { resolve } from './config.js';
import { siteModule } from '../core/site.js';
export async function create() {
  const group = new THREE.Group(); group.name = 'terrain';
  const T = resolve((await (await siteModule()).terrain?.())?.default);
  const G = await createGround(T), [veg, city] = await Promise.all([createVeg(T), createCity(T)]), extra = await T.extras?.(city), lights = await createLights(T, extra?.lights || []);
  const parts = [G.group, veg, city.group, ...(extra ? [extra.group] : [])];
  for (const o of parts) o.traverse(c => c.userData.noGI = true); // 近景GIには寄与しない
  group.add(...parts, lights.points);
  return { group, update(dt, s) { lights.update(s); }, walk: [], blockers: [] };
}
