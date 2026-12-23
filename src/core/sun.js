import * as THREE from 'three';
import { SITE } from './site.js';
const D = Math.PI / 180, { lat: LAT, lon: LON } = SITE.origin;
/** NOAA略算式による太陽位置（JST, day=通日）。方位は北0°時計回り、高度は大気差込み */
export function solar(day, hour) {
  const g = 2 * Math.PI / 365 * (day - 1 + (hour - 12) / 24);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = ((hour * 60 + eq + 4 * (LON - 135)) / 4 - 180) * D, la = LAT * D;
  const s = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha); let alt = Math.asin(s) / D;
  const az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / D + 180) % 360;
  if (alt > -2) alt += 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D) / 60;
  return { alt, az };
}
export const dirOf = (alt, az, v = new THREE.Vector3()) => v.set(Math.sin(az * D) * Math.cos(alt * D), Math.sin(alt * D), -Math.cos(az * D) * Math.cos(alt * D));
