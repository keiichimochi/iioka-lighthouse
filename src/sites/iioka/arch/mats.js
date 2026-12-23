// 材質と、夜間照明/遮蔽の解析シェーダー注入
import * as THREE from 'three';
import { weather } from '../../../core/weathering.js';
import { U } from '../../../core/shared.js';
import { bake, tiles, pf, pn, rnd } from '../../../kit/tex.js';
export const AU = { uArchN: { value: 0 }, uArchI: { value: 0 }, uLamp: { value: 0 } };

// 展望館ローカルの照明器具 [x', y(+65), z', 強さkcd]
const EXT = [[4.3, 9.8, 3.1, 1.5], [4.3, 9.8, -3.1, 1.5], [-2.3, 9.8, 2.2, 1], [-2.3, 9.8, -2.2, 1], [10.3, 10.2, 6.2, .9], [10.3, 10.2, -6.2, .9], [1.5, 10.1, 6.1, .8], [1.5, 10.1, -6.1, .8], [-8.1, 10.2, 6.1, .8], [-8.1, 10.2, -6.1, .8],
  [15, 3.75, 7.42, .07], [18, 2.5, 7.42, .07], [20.9, 1.25, 7.42, .07], [15, 3.75, -7.42, .07], [18, 2.5, -7.42, .07], [20.9, 1.25, -7.42, .07]];
export const DOWN = []; for (const x of [-8.2, -5.7, -3.2]) for (const z of [-5.6, -1.9, 1.9, 5.6]) DOWN.push([x, z]); for (const x of [-.2, 2.8, 5.6]) for (const z of [-5.7, 5.7]) DOWN.push([x, z]);
const arr = (n, a) => `const vec4 ${n}[${a.length}]=vec4[${a.length}](${a.map(v => `vec4(${v.map(q => q.toFixed(3)).join(',')})`).join(',')});`;
const HEAD = /* glsl */`
uniform float uArchN;uniform float uArchI;
vec3 aL(vec3 w){vec2 d=w.xz-vec2(9.9,-23.);return vec3(d.x*.98294-d.y*.18395,w.y-65.,d.x*.18395+d.y*.98294);}
vec3 aD(vec3 w){return vec3(w.x*.98294-w.z*.18395,w.y,w.x*.18395+w.z*.98294);}
${arr('EXT', EXT)}
${arr('DWN', DOWN.map(([x, z]) => [x, 6.5, z, .55]))}
`;
const GLOW = {
  ext: /* glsl */`{ vec3 p=aL(vWp),n=normalize(aD(inverseTransformDirection(normal,viewMatrix))),v=normalize(aD(cameraPosition-vWp));
    if(uArchN>.001&&(p.y>6.92||p.x>3.88)&&p.y>-.5){ float E=0.,S=0.; float ro=max(roughnessFactor,.13),pw=2./(ro*ro*ro*ro)-2.;
      for(int i=0;i<16;i++){ vec4 l=EXT[i]; vec3 d=l.xyz-p; float r2=dot(d,d)+.06; if(p.y<6.9&&i<10&&i>1&&i<4)continue; d/=sqrt(r2); float nl=clamp(dot(n,d)*.88+.12,0.,1.),q=l.w*nl/r2; E+=q; vec3 h=normalize(d+v); S+=q*min((pw+2.)*.125*pow(max(dot(n,h),0.),pw),60.)*(.04+.96*pow(1.-max(dot(h,v),0.),5.)); }
      float roofed=smoothstep(13.5,9.,p.x); E+=.055*roofed;
      totalEmissiveRadiance+=uArchN*.30*vec3(1.,.70,.47)*(diffuseColor.rgb*.3183*E+S*.8); } }`,
  int: /* glsl */`{ vec3 p=aL(vWp),n=normalize(aD(inverseTransformDirection(normal,viewMatrix))),v=normalize(aD(cameraPosition-vWp)); float E=.13,S=0.;
      float ro=max(roughnessFactor,.16),pw=2./(ro*ro*ro*ro)-2.;
      for(int i=0;i<18;i++){ vec4 l=DWN[i]; vec3 d=l.xyz-p; float r2=dot(d,d)+.05; d/=sqrt(r2); float c=max(d.y,0.),q=l.w*c*c*sqrt(c)*max(dot(n,d),0.)/r2; E+=q; vec3 h=normalize(d+v); S+=q*min((pw+2.)*.125*pow(max(dot(n,h),0.),pw),60.)*.05; }
      totalEmissiveRadiance+=uArchI*vec3(1.,.7,.42)*(diffuseColor.rgb*.3183*E+S); }`,
};
const AO = {
  ext: /* glsl */`{ vec3 p=aL(vWp),n=aD(normalize(vWn)); vec2 e2=vec2(12.25-abs(p.x),9.25-abs(p.z)); float e=min(e2.x,e2.y),ao=1.,so=1.,hitS=0.;
      if(p.y<11.9&&p.y>3.3&&(p.y>6.9||p.x>3.88)){ float k=smoothstep(-2.,7.,e); ao=mix(1.,n.y>.5?.24:.42,k); if(n.y<-.5)ao=mix(.8,.3,smoothstep(0.,7.,e));
        so=mix(1.,.55,k); if(n.y>.5){ vec3 r=aD(inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix)); vec2 q=p.xz+r.xz*(11.-p.y)/max(r.y,.004); float hit=smoothstep(.8,-.8,max(abs(q.x)-12.25,abs(q.y)-9.25)); so=mix(1.,.025,hit);hitS=hit; if(uArchN>.0)totalSo+=hit; } }
      ao*=mix(.55,1.,smoothstep(0.,.5,abs(p.y-(p.y>6.8?7.:p.y>3.5?3.6:0.))+step(.5,n.y)));
      reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular=reflectedLight.indirectSpecular*so+irradiance*hitS*.0045; }`,
  int: /* glsl */`{ vec3 p=aL(vWp); float d=min(9.4+p.x,min(7.4-abs(p.z),4.)); float ao=.10+.42*exp(-max(d,0.)/1.7); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*1.2; }`,
};
/** mode: ext(外部・夜はデッキ照明), int(2階室内), none */
export function am(name, p, mode = 'none', w = {}, extra = '') {
  const { vScale, ...q } = p, m = new (p.clearcoat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(q); m.name = name; if (/panels|floorMap|nameText|stairSign|stainlessIn/.test(name)) m.userData.noCast = true; if (vScale !== undefined) m.normalScale.setScalar(vScale);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AU);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD);
    if (extra) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + extra);
    if (GLOW[mode]) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GLOW[mode]);
    if (AO[mode]) f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + AO[mode].replace('if(uArchN>.0)totalSo+=hit;', ''));
    s.fragmentShader = f;
  };
  const key = 'arch' + mode + extra; m.customProgramCacheKey = () => key;
  weather(m, { grime: .2, ...w }); return m;
}
/** ガラス: 反射は不透明に加算、透過は alpha だけ。乗算済みアルファ合成 */
export function glass(name, tint, a = .1, room = false, rough = .03) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: rough, metalness: 0, ior: 1.52, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.name = name; m.forceSinglePass = true; m.userData.clear = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AU); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <opaque_fragment>', `
      float gF=.043+.957*pow(1.-abs(dot(normal,geometryViewDir)),5.); gF=min(gF*1.8,1.);
      float salt=smoothstep(.5,.85,fbm3(vWp*vec3(2.,1.1,2.)))*.05+smoothstep(.62,.8,vn3(vWp*37.))*.02;
      vec3 gT=vec3(${tint})*(irradiance*.12);
      gl_FragColor=vec4((reflectedLight.indirectSpecular+reflectedLight.directSpecular*(1.-uArchN))*1.6+(gT+irradiance*.2)*salt,clamp(${a.toFixed(3)}+gF+salt,0.,1.));
      ${room ? `{ vec3 c=aL(cameraPosition); if(c.y>3.6&&c.y<6.6&&c.x>-9.5&&c.x<6.8&&abs(c.z)<7.5){ // 室内側から見た映り込み(箱視差)
        vec3 q=aL(vWp),r=normalize(aD(inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix))); float ty=r.y>0.?(6.55-q.y)/r.y:(3.6-q.y)/r.y,tx=r.x>0.?(-1.5-q.x)/r.x:1e5; if(tx<0.)tx=1e5; vec3 h=q+r*min(ty,tx); vec3 L=vec3(tx<ty?.055:r.y>0.?.040:.018);
        if(ty<tx&&r.y>0.)for(int i=0;i<18;i++)L+=9.*smoothstep(.10,.06,length(h.xz-DWN[i].xz)); gl_FragColor.rgb+=uArchI*vec3(1.,.72,.45)*L*gF; } }` : ''}`);
  };
  m.customProgramCacheKey = () => 'archglass' + tint + a + room; weather(m, { grime: 0 }); return m;
}
const c3 = (r, g, b) => (i, j, o) => { o.r = r; o.g = g; o.b = b; };
const mix = (a, b, t) => a + (b - a) * t;
export function makeMats() {
  const T = {};
  // 灯台の白い小口モザイク 47mm角
  T.white = tiles(512, .8, 24, 24, { grout: .0042, gc: [.60, .59, .56], depth: .0018, tilt: .0009, q: .24, mott: .025, mk: 16, pal: (i, j, o) => { const k = rnd(i, j, 1) * .05 - .025 - (rnd(i, j, 2) > .97 ? .07 : 0); o.r = .875 + k; o.g = .88 + k; o.b = .86 + k * 1.2; } });
  // 展望館 外壁: 斑のある褐色〜ベージュ磁器タイル 100mm角
  T.brown = tiles(1024, 1.6, 16, 16, { grout: .006, gc: [.50, .44, .38], depth: .0022, tilt: .0012, q: .38, mott: .11, mk: 48, pal: (i, j, o) => { const a = rnd(i, j, 21), b = rnd(i, j, 22) * .09 - .045, t = a < .5 ? .1 : a < .8 ? .38 : .72; o.r = mix(.565, .71, t) + b; o.g = mix(.41, .565, t) + b; o.b = mix(.295, .425, t) + b; } });
  // 階段・デッキの赤茶せっ器質タイル
  T.deck = tiles(1024, 1.6, 8, 8, { grout: .007, gc: [.42, .36, .33], depth: .003, tilt: .0016, q: .5, mott: .07, mk: 40, pal: (i, j, o) => { const b = rnd(i, j, 31) * .08 - .04, h = rnd(i, j, 32) * .03; o.r = .56 + b + h; o.g = .375 + b; o.b = .30 + b - h * .5; } });
  T.granite = bake(512, 1, (u, v, o) => { const s = pn(u * 170, v * 170, 170, 3), t = pn(u * 90, v * 90, 90, 4), l = pf(u, v, 6, 6), d = s > .72 ? -.2 : s < .25 ? .1 : 0, k = .60 + d + (t - .5) * .16 + (l - .5) * .12; o.r = k; o.g = k * 1.0; o.b = k * .985; o.h = (s - .5) * .0004; o.q = .62 + (t - .5) * .25; });
  T.conc = bake(512, 2, (u, v, o) => { const l = pf(u, v, 5, 41), f = pf(u, v, 60, 44), p = pn(u * 120, v * 120, 120, 47), hole = p > .93 ? (p - .93) * 12 : 0, k = .655 + (l - .5) * .2 + (f - .5) * .1 - hole * .25; o.r = k; o.g = k * .985; o.b = k * .945; o.h = f * .0012 - hole * .003 + l * .001; o.q = .86 + (f - .5) * .12; });
  T.metal = bake(256, 1, (u, v, o) => { const l = pf(u, v, 4, 51), f = pf(u, v, 40, 52); const k = .82 + (l - .5) * .07 + (f - .5) * .03; o.r = k; o.g = k; o.b = k; o.h = l * .0009 + f * .00008; o.q = .5 + (l - .5) * .3 + (f - .5) * .2; });
  // 軒天スパンドレル(リブは z' 方向、x'に0.2mピッチ)
  T.span = bake(512, 1.2, (u, v, o) => { const x = u * 6, f = x - Math.floor(x), i = Math.floor(x), e = Math.min(f, 1 - f) * .2, g = e < .009 ? 1 - e / .009 : 0, l = pf(u, v, 5, 61), k = .80 + rnd(i, 3) * .03 + (l - .5) * .06 - g * .55; o.r = k; o.g = k * .975; o.b = k * .935; o.h = -g * .008 - Math.pow(Math.abs(f - .5) * 2, 6) * .0025 + l * .0011; o.q = .46 + (l - .5) * .3 + g * .3; });
  // 大屋根 立平葺き/妻面パネル(0.45mピッチ)
  T.roof = bake(512, 1.8, (u, v, o) => { const x = u * 4, f = x - Math.floor(x), e = Math.min(f, 1 - f) * .45, g = e < .012 ? 1 - e / .012 : 0, l = pf(u, v, 4, 71), s = pf(u * 1, v, 24, 73), k = .80 + rnd(Math.floor(x), 7) * .025 + (l - .5) * .07 + (s - .5) * .04 - g * .3; o.r = k * .985; o.g = k; o.b = k * 1.01; o.h = g * .012 + l * .001; o.q = .52 + (l - .5) * .28; });
  // 自然石乱積み
  T.stone = bake(512, 1.6, (u, v, o) => { const N = 7, X = u * N, Y = v * N * 1.25; let a = 9, b = 9, id = 0; const NY = Math.round(N * 1.25); const Y2 = v * NY; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const ci = Math.floor(X) + i, cj = Math.floor(Y2) + j, wi = (ci + N) % N, wj = (cj + NY) % NY, dx = ci + .5 + (rnd(wi, wj, 81) - .5) * .7 - X, dy = cj + .5 + (rnd(wi, wj, 82) - .5) * .6 - Y2, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; id = wi * 31 + wj; } else if (d < b) b = d; } const e = Math.min((b - a) * 3, 1), s = e * e * (3 - 2 * e), n = pf(u, v, 30, 84), h = rnd(id, 5, 85), k = mix(.33, .50 + h * .22, s) + (n - .5) * .2; o.r = k * 1.03; o.g = k * (.93 + h * .04); o.b = k * .8; o.h = s * .035 + n * .006; o.q = .85; });
  T.wood = bake(512, .8, (u, v, o) => { const g = pn(u * 6, v * 90, 6 * 1, 91), y = v * 90, gr = pn(Math.floor(u * 3) * 0 + u * 4, y, 90, 92), f = pn(u * 20, v * 256, 256, 93), k = .74 + (gr - .5) * .22 + (f - .5) * .1; o.r = k; o.g = k * .72; o.b = k * .42; o.h = gr * .0007 + f * .0004; o.q = .5 + (f - .5) * .2; });
  T.gblock = tiles(256, .76, 4, 4, { grout: .012, gc: [.62, .62, .6], depth: .006, tilt: .001, q: .12, mott: .05, mk: 16, pal: c3(.80, .84, .83) });
  T.carpet = tiles(512, 2, 4, 4, { grout: .002, gc: [.3, .27, .24], depth: .0005, tilt: 0, q: .8, mott: .1, mk: 90, pal: (i, j, o) => { const b = rnd(i, j, 95) * .04; o.r = .47 + b; o.g = .42 + b; o.b = .36 + b; } });
  T.plaster = bake(256, 1.2, (u, v, o) => { const f = pf(u, v, 40, 14), l = pf(u, v, 3, 15), k = .88 + (l - .5) * .04 + (f - .5) * .03; o.r = k; o.g = k * .985; o.b = k * .95; o.h = f * .0006; o.q = .85; });
  T.board = tiles(512, 1.2, 4, 2, { grout: .003, gc: [.66, .65, .62], depth: .001, tilt: 0, q: .9, mott: .05, mk: 80, pal: c3(.86, .855, .83) });
  const drip = `{ vec3 p=aL(vWp),n=aD(normalize(vWn)); float a=vn(vec2(p.z*5.,floor(p.y/.45)*7.3)),b=vn(vec2(p.z*24.,p.y*1.2+3.)),t=fract(p.y/.45); float s=smoothstep(.68,.84,a*.72+b*.36)*step(.6,n.x)*smoothstep(-.1,.9,t+a*.5-.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.73,.71),s*.75); diffuseColor.rgb*=1.-.35*smoothstep(.12,.0,t)*step(.6,n.x); }`;
  const M = {
    white: am('whiteTile', { ...T.white, clearcoat: .35, clearcoatRoughness: .16 }, 'none', { streak: .5, grime: .3, crack: .35, rust: .02, wet: .5, moss: .1 }, /* glsl */`{ float a=atan(vWp.z,vWp.x+1.1); float y=vWp.y-65.1;
       float r=smoothstep(.70,.86,vn(vec2(a*7.,1.))+.25*vn(vec2(a*31.,y*.7)))*smoothstep(7.95,7.2,y)*smoothstep(2.2,7.6,y); r=max(r,smoothstep(.72,.9,vn(vec2(vWp.x*4.,vWp.z*4.))+.2*vn(vec2(vWp.x*23.,y*1.5)))*smoothstep(.6,2.6,y)*step(y,2.66)*.8);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.78,.60,.42),r*.55); float foot=smoothstep(.55,.0,y)*(.5+.5*vn(vec2(a*9.,y*5.))); diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.60,.50),foot*.8); }`),
    whitePaint: am('whitePaint', { ...T.metal, color: 0xf2f2ec, roughness: .85, metalness: 0, vScale: .6 }, 'none', { rust: .17, grime: .25, streak: .3 }),
    roofTop: am('padPaint', { ...T.conc, color: 0xe9eef2, roughness: .8 }, 'none', { grime: .55, streak: .2, crack: .5, wet: .9, moss: .2 }),
    galv: am('galv', { ...T.metal, color: 0xb9bcbc, metalness: .75, roughness: .85 }, 'none', { rust: .22, grime: .3 }),
    stainless: am('stainless', { ...T.metal, color: 0xe2dfda, metalness: .9, roughness: .48, vScale: .4 }, 'ext', { rust: .03, grime: .15 }),
    conc: am('concrete', { ...T.conc, color: 0xd9d8d2 }, 'ext', { streak: .7, grime: .55, crack: .8, wet: 1, moss: .35 }),
    pole: am('woodpole', { ...T.wood, color: 0x3d342c, roughness: 1.4 }, 'none', { streak: .8, grime: .6 }),
    brass: am('brass', { color: 0xb08a4a, metalness: .9, roughness: .35 }, 'none', { grime: .3 }),
    black: am('black', { color: 0x1b1b1d, roughness: .45, metalness: .2 }, 'ext', { grime: .3, rust: .05 }),
    rubber: am('cable', { color: 0x131313, roughness: .7 }),
    door: am('steelDoor', { ...T.metal, color: 0xd9dcda, roughness: .8 }, 'none', { rust: .22, grime: .35, streak: .6 }),
    brown: am('brownTile', { ...T.brown }, 'ext', { streak: .42, grime: .22, crack: .12, wet: .3, moss: .05 }),
    deck: am('deckTile', { ...T.deck }, 'ext', { grime: .35, wet: 1, crack: .1, streak: .2 }),
    granite: am('granite', { ...T.granite, color: 0xeee8dc }, 'ext', { grime: .4, wet: .85, streak: .55 }, drip),
    coping: am('coping', { ...T.granite, color: 0xffe6d2 }, 'ext', { grime: .3, streak: .3, wet: .6 }),
    stone: am('fieldstone', { ...T.stone, color: 0xffe0b4 }, 'ext', { grime: .4, moss: .35, wet: .4 }),
    column: am('columnMetal', { ...T.metal, color: 0xd3d9df, metalness: .35, roughness: .72 }, 'ext', { rust: .02, grime: .25, streak: .45 }),
    soffit: am('soffit', { ...T.span, color: 0xd6cdc0, metalness: .3, roughness: .75 }, 'ext', { grime: .2 }),
    roof: am('roofMetal', { ...T.roof, color: 0xf0f3f5, metalness: .15, roughness: .8 }, 'ext', { streak: .5, grime: .4, wet: .25 }),
    salmon: am('salmonPaint', { ...T.metal, color: 0xc4795a, roughness: .85, vScale: .5 }, 'ext', { rust: .2, grime: .25, streak: .3 }),
    cap: am('capPaint', { ...T.metal, color: 0x9c5e48, roughness: .72, vScale: .5 }, 'ext', { grime: .3, streak: .4, rust: .04, wet: .5 }),
    alu: am('aluFrame', { ...T.metal, color: 0x8f8a82, metalness: .55, roughness: .75 }, 'ext', { grime: .25, rust: .04 }),
    wood: am('benchWood', { ...T.wood, color: 0xffd08a, roughness: .95 }, 'ext', { grime: .35, wet: .3 }),
    cream: am('creamPaint', { ...T.metal, color: 0xe8dcc0, roughness: .8 }, 'ext', { rust: .15, grime: .2 }),
    bino: am('binoPaint', { ...T.metal, color: 0xdfe3e4, roughness: .7 }, 'ext', { rust: .3, grime: .3, streak: .35 }),
    gblock: am('glassBlock', { ...T.gblock, clearcoat: .8, clearcoatRoughness: .08 }, 'none', { grime: .25, streak: .2 }),
    // 室内
    iWall: am('iWall', { ...T.plaster, color: 0xfff6e8 }, 'int', { grime: 0 }),
    iCeil: am('iCeil', { ...T.board }, 'int', { grime: 0 }),
    iFloor: am('iFloor', { ...T.carpet, roughness: .8 }, 'int', { grime: .1 }),
    iWood: am('iWood', { ...T.wood, color: 0xf3c48c, roughness: .8 }, 'int', { grime: 0 }),
    iDark: am('iDark', { color: 0x33302d, roughness: .45, metalness: .3 }, 'int', { grime: .1 }),
  };
  M.soffit.normalScale.setScalar(1.2); M.gblock.emissive.set(0xffd9a0);
  M.glass = glass('glass', '.6,.9,.8', .07, true); M.railGlass = glass('railGlass', '.5,.95,.85', .05); M.lampGlass = glass('lampGlass', '.8,1.,.95', .02);
  for (const k of ['gblock', 'iFloor', 'iCeil', 'iWall', 'iDark', 'brass']) M[k].userData.noCast = true;
  return M;
}
