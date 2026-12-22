import * as THREE from 'three';
import { heightAt } from './height.js';
const D = Math.PI / 180, ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
export class Player {
  constructor(cam, dom) {
    Object.assign(this, { cam, dom, pos: new THREE.Vector3(6, 0, 5), yaw: 0, pitch: 0, vel: new THREE.Vector3(), walk: [], blockers: [], keys: {}, bob: 0, fov: 64, tFov: 64, joy: null, eye: 1.6, vy: 0 });
    this.pos.y = heightAt(6, 5);
    const lock = () => document.pointerLockElement === dom; let drag = null;
    dom.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && e.clientX < innerWidth * .4 && e.clientY > innerHeight * .5) { this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; return; } drag = e.pointerId; if (e.pointerType === 'mouse' && !lock()) { try { dom.requestPointerLock()?.catch?.(() => {}); } catch {} } });
    addEventListener('pointerup', e => { if (this.joy?.id === e.pointerId) this.joy = null; if (drag === e.pointerId) drag = null; });
    addEventListener('pointermove', e => { if (this.joy?.id === e.pointerId) { this.joy.dx = (e.clientX - this.joy.x) / 60; this.joy.dy = (e.clientY - this.joy.y) / 60; return; } if (!lock() && drag !== e.pointerId) return; const s = this.cam.fov / 64 * .13 * (lock() ? 1 : 1.6); this.yaw += e.movementX * s * (lock() ? 1 : -1); this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * s * (lock() ? 1 : -1), -88, 88); });
    dom.addEventListener('wheel', e => { e.preventDefault(); this.setFov(this.tFov * Math.exp(e.deltaY * .0016)); }, { passive: false });
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; this.keys[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'KeyZ' && !e.repeat) this.toggleTele(); });
    addEventListener('keyup', e => this.keys[e.code] = 0); addEventListener('blur', () => this.keys = {});
  }
  setFov(f) { this.tFov = THREE.MathUtils.clamp(f, 2, 78); this.onFov?.(this.tFov); }
  toggleTele() { this.setFov(this.tFov > 20 ? 7 : 64); }
  warp(w) { this.pos.set(w.pos[0], w.pos[1] - this.eye, w.pos[2]); this.yaw = w.yaw; this.pitch = w.pitch ?? 0; this.vel.set(0, 0, 0); this.vy = 0; }
  floor(x, y, z) { // y=足元。0.55mまでの段差は上れる
    ray.set(o.set(x, y + .55, z), down); ray.far = 90; const h = ray.intersectObjects(this.walk, false)[0], g = heightAt(x, z), a = h ? h.point.y : -1e9; return g <= y + .55 ? Math.max(a, g) : (h ? a : g);
  }
  collide(p) {
    const r = .28, y0 = p.y + .35, y1 = p.y + 1.6;
    for (let it = 0; it < 2; it++) for (const b of this.blockers) { if ((b.y0 ?? -1e9) > y1 || (b.y1 ?? 1e9) < y0) continue;
      if (b.type === 'obb') { const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0), dx = p.x - b.x, dz = p.z - b.z; let u = dx * c - dz * s, v = dx * s + dz * c; const ex = b.hx + r - Math.abs(u), ez = b.hz + r - Math.abs(v); if (ex > 0 && ez > 0) { if (ex < ez) u += Math.sign(u || 1) * ex; else v += Math.sign(v || 1) * ez; p.x = b.x + u * c + v * s; p.z = b.z - u * s + v * c; } }
      else { let cx = b.x, cz = b.z; if (b.type === 'seg') { const ax = b.x2 - b.x1, az = b.z2 - b.z1, t = THREE.MathUtils.clamp(((p.x - b.x1) * ax + (p.z - b.z1) * az) / (ax * ax + az * az || 1), 0, 1); cx = b.x1 + ax * t; cz = b.z1 + az * t; } const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), R = (b.r || 0) + r; if (d < R && d > 1e-5) { p.x = cx + dx / d * R; p.z = cz + dz / d * R; } } }
  }
  update(dt) {
    const k = this.keys; let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    if (this.joy) { s = THREE.MathUtils.clamp(this.joy.dx, -1, 1); f = THREE.MathUtils.clamp(-this.joy.dy, -1, 1); }
    const n = Math.hypot(f, s) || 1, sp = (k.ShiftLeft || k.ShiftRight ? 3.8 : 1.6) / Math.max(n, 1), y = this.yaw * D, tx = (Math.sin(y) * f + Math.cos(y) * s) * sp, tz = (-Math.cos(y) * f + Math.sin(y) * s) * sp, a = 1 - Math.exp(-dt * 9);
    this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a; const v = Math.hypot(this.vel.x, this.vel.z), steps = Math.max(1, Math.ceil(v * dt / .15));
    for (let i = 0; i < steps; i++) { const p = o.clone().copy(this.pos), px = this.pos.x, pz = this.pos.z; p.x += this.vel.x * dt / steps; p.z += this.vel.z * dt / steps; this.collide(p); const g = this.floor(p.x, this.pos.y, p.z);
      if (g > this.pos.y + .6 || g < this.pos.y - 2.2) { p.x = px; p.z = pz; } this.pos.x = p.x; this.pos.z = p.z; }
    const g = this.floor(this.pos.x, this.pos.y, this.pos.z); if (this.pos.y > g + .3) { this.vy -= 9.8 * dt; this.pos.y = Math.max(g, this.pos.y + this.vy * dt); } else { this.vy = 0; this.pos.y += (g - this.pos.y) * (1 - Math.exp(-dt * 14)); }
    this.bob += v * dt * 1.35 * Math.PI; const w = Math.min(v / 1.6, 1.4), t = performance.now() * .001, fz = this.cam.fov / 64; this.cam.fov += (this.tFov - this.cam.fov) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.tFov - this.cam.fov) < .005) this.cam.fov = this.tFov; this.cam.updateProjectionMatrix();
    const bx = Math.cos(this.bob) * .018 * w, by = -Math.abs(Math.sin(this.bob)) * .036 * w; // 歩行の揺れ
    this.cam.position.set(this.pos.x + Math.cos(y) * bx, this.pos.y + this.eye + by + Math.sin(t * 1.3) * .003, this.pos.z + Math.sin(y) * bx);
    const sway = (.05 + .10 * (1 - Math.min(fz, 1))) * Math.sqrt(fz); this.cam.rotation.set((this.pitch + Math.sin(t * .83) * sway * .3 + Math.sin(t * 2.1) * sway * .12) * D, -(this.yaw + Math.sin(t * .61) * sway * .35) * D, Math.cos(this.bob) * .0014 * w, 'YXZ');
  }
}
