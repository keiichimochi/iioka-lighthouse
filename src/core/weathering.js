import * as THREE from 'three';
import { U, NOISE } from './shared.js';
/**
 * 標準/Physicalマテリアルへワールド空間の風化を注入する。
 * o = { streak:雨だれ, grime:全体汚れ, rust:錆と塗装剥がれ, crack:ひび, wet:濡れやすさ(上向き面), moss:苔 } 各0..1
 * 既存の onBeforeCompile は先に実行される。
 */
export function weather(mat, o = {}) {
  const k = { streak: 0, grime: .3, rust: 0, crack: 0, wet: 0, moss: 0, ...o }, prev = mat.onBeforeCompile;
  const uK = { value: new THREE.Vector4(k.streak, k.grime, k.rust, k.crack) }, uK2 = { value: new THREE.Vector2(k.wet, k.moss) };
  mat.onBeforeCompile = (s, r) => {
    prev?.call(mat, s, r);
    Object.assign(s.uniforms, { uWet: U.uWet, uK, uK2 });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
        wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
      #endif
      vWp=(modelMatrix*wq).xyz; vWn=normalize(mat3(modelMatrix)*wn); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp;varying vec3 vWn;uniform float uWet;uniform vec4 uK;uniform vec2 uK2;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float wxWet=0.;
      { vec3 n=normalize(vWn); float side=1.-abs(n.y); float along=abs(n.x)>abs(n.z)?vWp.z:vWp.x;
        float g=fbm3(vWp*.7)*.6+fbm3(vWp*4.3)*.4;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.58,.5),uK.y*smoothstep(.42,.75,g));
        float st=vn(vec2(along*9.,vWp.y*.35))*vn(vec2(along*31.,vWp.y*.8+3.)); st=smoothstep(.28,.72,st)*smoothstep(.35,.65,fbm(vec2(along*.8,vWp.y*.5)));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.38,.32),uK.x*side*st);
        float ru=fbm3(vWp*vec3(23.,17.,23.)); ru=smoothstep(.72-.32*uK.z,.8-.3*uK.z,ru+.12*st)*step(.001,uK.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.23,.075,.022),vec3(.36,.15,.05),vn3(vWp*60.)),ru); roughnessFactor=mix(roughnessFactor,.92,ru);
        #ifdef USE_METALNESSMAP
        #endif
        float cr=abs(fbm3(vWp*1.7+fbm3(vWp*5.)*.35)-.5); diffuseColor.rgb*=1.-uK.w*.65*(1.-smoothstep(.0,.006,cr))*smoothstep(.4,.6,vn3(vWp*.6));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.09,.03),uK2.y*smoothstep(.55,.75,fbm3(vWp*3.+9.)));
        float up=smoothstep(.75,.97,n.y); float pd=fbm(vWp.xz*.55)*.75+fbm(vWp.xz*2.7)*.25;
        float damp=uK2.x*uWet*smoothstep(.25,.55,pd+uWet*.2); wxWet=uK2.x*up*smoothstep(.60-.22*uWet,.68-.2*uWet,pd)*step(.01,uWet);
        damp=max(damp*(.35+.65*up),wxWet);
        diffuseColor.rgb*=mix(1.,.52,damp); roughnessFactor=mix(roughnessFactor,roughnessFactor*.55,damp); roughnessFactor=mix(roughnessFactor,.035,wxWet); }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef OPAQUE\ngl_FragColor.a = 1.-.97*wxWet; // コアのSSRへ濡れ度を渡す\n#endif')
      .replace('#include <normal_fragment_maps>', `vec3 geoN=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,geoN,wxWet*.93));`);
  };
  const key = 'wx' + mat.customProgramCacheKey(); mat.customProgramCacheKey = () => key + (prev?.toString().length ?? 0);
  return mat;
}
