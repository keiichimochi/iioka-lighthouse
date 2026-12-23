// 刑部岬・飯岡漁港の地形の形。項目の意味は src/terrain/config.js
import { sdAt } from '../../terrain/ground.js';
import { noise, sm } from '../../terrain/data.js';
import { RECT, siteMasks } from './terrain/masks.js';
import { createHarbor } from './terrain/harbor.js';
export default {
  levels: {
    near: { split: [-60, -60], focus: { x: 20, z: -25, r: 105 } },
    harb: { cx: -768, cz: 128, size: 2048, st: .5, split: [-900, -250] },
    east: { cx: 10600, cz: -3500, size: 13312 },
  },
  ponds: [[341, -429, 413, -345, 37.5], [165, -243, 265, -139, 44]], // 溜池
  quay: { add: (x, z) => z > 560 ? 1.4 : 0 }, // 南側の岸壁は一段高い
  siteMasks: { ...RECT, create: siteMasks },
  far: { az0: 200, az1: 430, chunks: [200, 256, 290, 330] },
  cliffs: {
    y: [2.5, 63], open: [6, 14, 56, 46], top: [50, 12], bottom: [15, 8, 2], gully: [3, 14, 63, 55],
    along: (x, z) => x - z * .3,
    outcrop: (x, y) => Math.exp(-(((x - 22) / 26) ** 2)) * sm(.2, .5, noise(x * .06 + 3, y * .05)) * sm(48, 40, y), // 灯台下の露頭
    bands: { loam: [43, 52], veg: [42, 60], foot: [20, 7] },
    near: {
      mask: (x, z, nz, sl) => sm(.3, .55, sl) * sm(.35, .75, nz) * sm(15, 21, z + Math.max(x - 95, 0) * .55) * sm(-55, 0, x),
      glsl: 'S(4.,14.,P.y+max(P.x-95.,0.)*.42+S(0.,-60.,P.x)*8.)*S(-75.,-20.,P.x)',
    },
    mid: {
      mask: (x, z, nz, sl) => x > 520 ? sm(.3, .55, sl) * sm(.2, .6, nz) * sm(260, 160, sdAt('mid', x, z)) : 0,
      glsl: 'S(260.,120.,sd)*S(.1,.5,N.z-N.y*.2)',
    },
    east: 'S(.0,.5,N.z)',
  },
  dryGrass: 'S(150.,95.,length(P-vec2(35.,-25.)))*S(25.,45.,vWp.y)', // 岬の台地
  fujiSnow: 'S(26000.,17000.,length(vWp.xz-vec2(-181400.,36700.)))',
  veg: {
    exclude: (x, z) => x > -19 + Math.min(0, z + 40) * .15 && x < 109 && z < 13 && z > -92 && !(x > 32 && z < -58),
    zone: (x, z, k) => { const r = Math.hypot(x - 25, z + 20); return r < 95 ? 0 : r > 760 ? (x < -1100 && k === 1 ? 4 : 3) : x < 10 ? 1 : 2; },
  },
  city: { zone: (x, z, r) => r > 3300 ? 4 + (x < -2000 ? 0 : 1) : x > -100 ? 3 : z < -900 ? 2 : x < -1100 ? 1 : 0 },
  lights: { farDim: { r2: 4.5e7, k: .6 } },
  extras: createHarbor,
};
