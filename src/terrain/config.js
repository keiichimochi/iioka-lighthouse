// 場所ごとの地形設定 T。src/sites/<id>/terrain.js の default export に、無い項目の既定値を補う
// 単位はm(高さは標高)、方位は度(北0°時計回り)。「必須」は親の項目を置くなら省けないもの
//  levels    直交格子の地形。{ cx, cz, size, st?, split?, focus? }
//    near    必須。格子は site.json height.near が既定。st=aux画像の距離1段の長さ(0.5)、split=描画分割の中心、focus={x,z,r}=この半径内は細かい誤差で分割(既定 中心, r=105)
//    mid     必須。格子は site.json height.mid が既定。st=2
//    harb    任意(港など中間の細かさ)。{ cx, cz, size, st, split? }
//    east    任意(midの外の別の直交地形)。{ cx, cz, size }
//  ponds     水位で埋める窪み [[x0, z0, x1, z1, 水位], …]。既定 []
//  quay      岸壁の天端 { y: near/harbの高さ(1.9), yMid(1.6), add(x,z): 追加の高さ(0) }
//  siteMasks 舗装マスク { x0, z0, size(範囲。北西角と一辺), create(): [texA, texB] }。無ければ全面が敷地外
//  far       height.far の描画範囲 { az0(0), az1(360), chunks: 描画分割の方位4つ([0,90,180,270]) }
//  cliffs    断崖の彫り込みと地層。無ければ断崖なし。along, outcrop, near, mid, east 以外は必須
//    y       [下端, 上端] 変位させる標高
//    open    [s0, s1, e0, e1] 露頭がs0→s1で現れ、e0→e1で消える標高
//    top     [高さ, ばらつき] 棚の上端   bottom [高さ, ばらつき, 裾] 棚の下端と、なじませ始めの標高
//    gully   [s0, s1, e0, e1] 尾根と谷を刻む標高
//    along(x,z)     崖に沿った座標。既定 x
//    outcrop(x,y)   特定の露頭の強さ 0..1
//    bands   { loam: [下,上] 赤土, veg: [下,上] 上部の植生, foot: [上,下] 崖裾の植生 } 標高
//    near    { mask(x,z,nz,sl): 変位の重み(nz=法線の南向き成分, sl=勾配), glsl: 地層を描く重みのGLSL式 }
//    mid     near と同じ(glslでは sd=汀線距離 も使える)
//    east    east地形で裸地にする向きのGLSL式(N=法線)
//  dryGrass  near地形で枯草にする重みのGLSL式(P=vWp.xz)。既定 '0.'
//  fujiSnow  fuji地形で富士山とみなす範囲のGLSL式(雪の有無)。既定 '1.'
//  veg       { exclude(x,z): 木を置かない範囲, zone(x,z,k): 区画 0敷地周り(影あり) 1,2近景 3遠景 4海岸林 }
//  city      { zone(x,z,r): 描画分割の番号(rは原点からの距離) }
//  lights    { farDim: { r2: 原点距離の2乗[m²], k: それより遠い灯(種類0..6)の光度倍率 } }。既定 なし
//  extras    async (city) => ({ group, lights: [[x,y,z,光度cd,種類], …] }) 追加の造形(港など)
//  data      { trees, buildings, lights, glow } ベイク済みデータの有無。既定すべて true
import { SITE } from '../core/site.js';
export function resolve(c = {}) {
  const { near, mid } = SITE.height, L = c.levels || {};
  return {
    ...c,
    levels: { ...L, near: { ...near, st: .5, ...L.near }, mid: { ...mid, st: 2, ...L.mid } },
    ponds: c.ponds || [],
    quay: { y: 1.9, yMid: 1.6, add: () => 0, ...c.quay },
    far: { az0: 0, az1: 360, chunks: [0, 90, 180, 270], ...c.far },
    dryGrass: c.dryGrass || '0.',
    fujiSnow: c.fujiSnow || '1.',
    veg: { exclude: () => false, zone: (x, z) => { const r = Math.hypot(x, z); return r < 95 ? 0 : r > 760 ? 3 : 2; }, ...c.veg },
    city: { zone: (x, z, r) => r > 3300 ? 4 + (x < 0 ? 0 : 1) : (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0), ...c.city },
    lights: { ...c.lights },
    data: { trees: true, buildings: true, lights: true, glow: true, ...c.data },
  };
}
