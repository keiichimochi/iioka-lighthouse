/** 展望館ローカル座標(原点=大屋根中心, +x'=大階段側(東北東), +z'=南側) */
export const PAV = { x: 9.9, z: -23, rot: 0.185 };
export const toPav = (x, z) => { const c = Math.cos(PAV.rot), s = Math.sin(PAV.rot), dx = x - PAV.x, dz = z - PAV.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const fromPav = (x, z) => { const c = Math.cos(PAV.rot), s = Math.sin(PAV.rot); return [PAV.x + x * c + z * s, PAV.z - x * s + z * c]; };
