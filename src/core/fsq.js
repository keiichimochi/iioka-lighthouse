import * as THREE from 'three';
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const mesh = new THREE.Mesh(g); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh);
export const pass = (fragmentShader, uniforms = {}, extra = {}) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false,
  vertexShader: 'in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: 'precision highp float;precision highp int;precision highp sampler2D;in vec2 vUv;\n' + (extra.noOut ? '' : 'layout(location=0) out vec4 o;\n') + fragmentShader, ...(delete extra.noOut, extra),
});
export function draw(r, mat, target = null) { mesh.material = mat; const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(target); r.render(sc, cam); r.autoClear = ac; }
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
