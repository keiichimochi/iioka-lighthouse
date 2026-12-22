import { THREE, Batch, M, D2R, heightAt, plate } from './util.js';
import { U } from '../core/shared.js';
import { makeSigns } from './signs.js'; import { makeMats } from './mats.js';
import * as P from './props.js'; import { cars } from './cars.js'; import * as F from './plants.js';

async function statue(name) { const b = await (await fetch(`./data/park_statue_${name}.bin`)).arrayBuffer(), [N, I] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry(); let o = 8; g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, o, I), 1)); o += I * 4; const s = new Int16Array(b, o, N * 3), f = new Float32Array(N * 3); for (let i = 0; i < f.length; i++) f[i] = s[i] / 20000; o += N * 6; g.setAttribute('position', new THREE.BufferAttribute(f, 3)); const w = new Int16Array(b, o, N * 2), uv = new Float32Array(N * 2); for (let i = 0; i < uv.length; i++) uv[i] = w[i] / 1000; o += N * 4; const q = new Int8Array(b, o, N * 4), n = new Int8Array(N * 3); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = q[i * 4 + k]; o += N * 4; g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, o, N * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
const warp = (x, z, yaw, pitch) => ({ pos: [x, heightAt(x, z) + 1.6, z], yaw, pitch });

export async function create() {
  const t0 = performance.now(), group = new THREE.Group(), blockers = [], walk = [], T = {}, tick = (k, f) => { const t = performance.now(), r = f(); T[k] = Math.round(performance.now() - t); return r; }; group.name = 'park';
  const [gj, gr] = await Promise.all([statue('joe'), statue('riki')]); T.fetch = Math.round(performance.now() - t0);
  const { tex, R } = tick('signs', makeSigns), m = makeMats(tex), b = new Batch(), sh = [];
  tick('fence', () => P.fences(b, m, blockers));
  tick('props', () => { P.bell(b, m, R, blockers); P.signs(b, m, R, blockers, walk); P.furniture(b, m, R, blockers); P.toilet(b, m, R, blockers); });
  tick('statue', () => { for (const [g, x, z, s, ry] of [[gj, 22, 4.6, 3, Math.PI + .08], [gr, 26, 4.6, 8, Math.PI - .06]]) { const me = new THREE.Mesh(g, m.statue); me.applyMatrix4(P.statuePed(b, m, R, blockers, x, z, ry, s)); me.castShadow = me.receiveShadow = true; me.name = 'park:statue'; group.add(me); sh.push([x, z, .85, .75, ry, .8]); } });
  const lights = tick('lamps', () => P.lamps(b, m, blockers, group)); tick('cars', () => cars(b, m, R, blockers, sh));
  tick('pines', () => F.pines(b, F.barkMat(), group, blockers)); tick('shrubs', () => F.shrubs(group)); tick('susuki', () => F.susuki(group)); const gs = tick('grass', () => F.grass(group));
  tick('merge', () => b.build(group));
  // 接地影(乗算)と、実光源を置かない街灯の光溜まり(加算)
  for (const l of [[16, 4, 1.9, 1.4, Math.PI, .6], [32, 1.2, 3.3, 2.2, Math.PI + .2, .55], [58, -6.5, 4.4, 3.4, .35, .7], [50, 1.3, 1.4, .7, .27, .6], ...P.BENCH.map(([x, z, a]) => [x, z, 1.1, .55, -a * D2R, .5])]) sh.push(l);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.MultiplyBlending, premultipliedAlpha: true, vertexShader: 'attribute vec3 kk;varying vec2 u;varying vec3 k;void main(){u=uv;k=kk;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 k;void main(){vec2 e=(1.-abs(u))*k.yz;float a=smoothstep(0.,.75,e.x)*smoothstep(0.,.75,e.y);gl_FragColor=vec4(vec3(1.-.5*k.x*a*a),1.);}' });
  const sd = new THREE.Mesh(P.decal(sh), sm); sd.renderOrder = 1; sd.name = 'park:contact'; sd.userData.noGI = true; group.add(sd);
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight }, vertexShader: 'attribute vec3 kk;varying vec2 u;varying vec3 k;void main(){u=uv;k=kk;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 k;uniform float uNight;void main(){float r=length(u)*k.y;float c=4.1/sqrt(r*r+16.8);float L=.3/(r*r+16.8)*c*.3183;gl_FragColor=vec4(vec3(.17,.155,.12)*vec3(.86,.94,1.)*L*uNight*smoothstep(1.,.45,length(u)),1.);}' });
  const gp = new THREE.Mesh(P.decal(P.LAMPS.filter(l => !l.real).map(l => [l.x, l.z, 11, 11, 0, 1]), 14), gm); gp.renderOrder = 2; gp.name = 'park:pool'; gp.userData.noGI = true; group.add(gp);
  if (new URLSearchParams(location.search).has('stat')) group.traverse(o => o.isMesh && console.log('  ', o.name, (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.count ?? 1) | 0));
  T.total = Math.round(performance.now() - t0); console.log('park', JSON.stringify(T));
  return {
    group, walk, blockers, warp: { plaza: warp(9.5, -2.2, 118, -1), cliff: warp(81, 8.2, 98, -4), bell: warp(18.4, -1.2, 196, 1) },
    update(dt, s) { gs.update(s.camera.position); const n = U.uNight.value; for (const l of lights) l.intensity = l.userData.I * n; gp.visible = n > .01; },
  };
}
