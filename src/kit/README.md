# src/kit — どの場所でも使える部品

場所ごとの座標や看板の絵柄は `src/sites/<id>/` に書き、ここの関数へ引数で渡す。`kit/` は `src/sites/**` と `src/terrain/**` を import しない。
使用例の実物は `src/sites/iioka/park/`（`index.js` が組み立て、`layout.js` が座標）。

## 0. 共通の約束

- 単位は m。+X=東、+Z=南、-Z=北、Y=標高（海面 0）。
- **ry**: `rotation.y`[rad]。部品の正面（局所 +z）はワールドの `(sin ry, cos ry)` を向く。`ry=0` で南向き、`ry=Math.PI` で北向き。
- **方位角**（`a`、`dir` と書く引数）: 0=北(-Z)、時計回りで 90°=東。`a` は度、`dir` はラジアン。
- **原点**: 設備部品の原点は「指定した (x,z) の地表」。Y は `heightAt(x,z)` で自動的に決まる（引数に y は無い）。
- **base**[m]: 当たり判定の高さの基準。下端は `base-5`。省略時はその場所の地表高。ふつうは省略してよい。
- **bl**: 当たり判定を push する配列（`create()` の戻り値 `blockers`）。
- `heightAt` は地形データの読み込み後でないと使えない（モジュールの `create()` 内で呼べば問題ない）。
- 乱数は固定シード。**配列の順番や呼ぶ順番を変えると見た目が変わる**。

## 1. 最小の使用例

```js
import { THREE, Batch } from '../../../kit/util.js';
import * as K from '../../../kit/mats.js';
import * as P from '../../../kit/props.js';
import { pines } from '../../../kit/plants.js';

export async function create() {
  const group = new THREE.Group(), blockers = [], walk = [], b = new Batch();
  const m = { log: K.log(), wood: K.wood(), paint: K.paint(), concrete: K.concrete(), lens: K.lens() };
  P.logFences(b, m.log, blockers, [[[0, 0], [10, 0], [20, 5]]]);
  P.parkBenches(b, m, blockers, [[5, -3, 180]]);           // 南向きのベンチ
  const lights = P.lamps(b, m, blockers, group, [{ x: 8, z: -4, t: 'low', real: 1 }]);
  pines(b, K.bark(), group, blockers, [[-4, -8, 3.7, .5, 1]]);
  b.build(group);                                          // 最後に1回。ここで初めて Mesh になる
  return { group, walk, blockers, update(dt, s) { for (const l of lights) l.intensity = l.userData.I * s.night; } };
}
```

`b` に積んだ部品は `b.build(group)` を呼ぶまで表示されない。`group` を引数に取る関数（`lamps` の実光源、植栽）と、Mesh を返す関数（`contactShadow`、`lightPool`）は `build` と無関係。

## 2. util.js — 共通の道具

| 名前 | 引数 → 返り値 |
|---|---|
| `THREE, heightAt, weather` | 再 export。`heightAt(x,z)`→地表の標高、`weather(mat, {streak,grime,rust,crack,wet,moss})`→風化を足した材質 |
| `rng(seed)` | → `() => 0..1` |
| `D2R, lerp(a,b,t), clamp(x,a=0,b=1), smooth(a,b,x)` | 数学 |
| `V(x,y,z)` | → `THREE.Vector3` |
| `M(x=0,y=0,z=0, ry=0,rx=0,rz=0, sx=1,sy=sx,sz=sx)` | → 変換行列（回転順 YXZ） |
| `n2(x,z)` | 値ノイズ 0..1（格子 1.0） |
| `distPoly(x,z,[[x,z],..])` | 折れ線までの距離 |
| `inPoly(x,z,[[x,z],..])` | 多角形の内側なら true |
| `rbox(w,h,d, r=.01, seg=1)` | 面取り箱。原点は中心 |
| `cyl(r0下, r1上, h, n=14, open=false, hs=1)` | 円柱。原点は中心、軸は Y |
| `pipe([V,..], r, n=8, closed=false, div=6, tension)` | 点列に沿うパイプ（Vector3 の配列） |
| `rod(a:V, b:V, r, n=8, r1=r)` | 2点間の直管（r は a 側） |
| `lathe([[r,y],..], n=40)` | 回転体（滑らか） |
| `plate(w,h,rect)` | アトラス `rect=[u0,v0,u1,v1]`（左上原点 0..1）を貼る板。正面 +z、原点は中心 |
| `uvY(geo)` | UV を (水平, 高さ) に張り替える（煉瓦・タイル用） |
| `canvasTex(w,h, draw(ctx,w,h), {bleed,repeat})` | Canvas のテクスチャ。`bleed=[r,g,b]`（または横に等分した色の配列）は葉カードの透明部を塗る |
| `fl(v)` | GLSL に埋め込む実数表記（`20`→`'20.'`） |
| `inst(geo, mat, matrices, colors, {cast})` | → `InstancedMesh`（`group.add` は呼ぶ側） |
| `new Batch()` | `.add(mat, geo, matrix?, [r,g,b]?)` で頂点色つきに集め、`.build(group)` で材質ごとに1 Mesh へ統合 |
| `new At(batch, x, z, ry=0, y=地表高)` | 局所座標で積む道具。`.add(mat, geo, localMatrix?, color?)`、`.y`（原点の標高）、`.p`（行列） |
| `proc(name, matParams, glslBody, weatherOpt, {physical,pars,uniforms,raw})` | 手続き質感の PBR 材質。GLSL で使える変数はソースのコメント参照。`name` は材質ごとに一意にする |
| `foliage(name, map, {uTime,trans,tint,wind,rough,test,spec,bend,lod,uniforms,vpars,vbody})` | 葉カード材質。`uTime` は必須（`core/shared.js` の `U.uTime`） |

## 3. shape.js — 建築用の形状

`util.js` と同じ名前の `lathe` `pipe` `Batch` があるが**挙動が違う**。建物は `shape.js`、公園の設備は `util.js` を使う。断面は `[[a,b],..]` の配列、`b=` は面取り[m]。すべて BufferGeometry を返す（原点は指定座標そのもの。地表高は足されない）。

| 名前 | 内容 |
|---|---|
| `box(x0,x1,y0,y1,z0,z1, b=.008)` | 範囲指定の面取り箱 |
| `extZ(pts(x,y), z0,z1, b, holes)` | (x,y) 断面を Z 方向へ押し出し |
| `extX(pts(z,y), x0,x1, b, holes)` | (z,y) 断面を X 方向へ |
| `extY(pts(x,z), y0,y1, b, holes)` | (x,z) 平面形を Y 方向へ |
| `rect(a0,a1,b0,b1)` | 矩形の断面 |
| `arch(c, halfW, y0, springY, rise, n=16)` | アーチ開口の断面 |
| `pipe([x,y,z], [x,y,z], r=.02, n=8, r2=r)` | 直管（配列で指定） |
| `poly([[x,y,z],..], r, n, close)` | 折れ管（継ぎ目に球）。配列を返す |
| `tube([[x,y,z],..], r, seg, n, closed)` | 曲管 |
| `lathe([[r,y],..], seg=32, smooth=false)` | 回転体（辺ごとに稜線） |
| `loopWall(pts(x,z), y0,y1, off0, off1, closed)` | 平面輪郭に沿う壁 |
| `stadium(cx,cz, 半直線長, r, n=24)` | 長円の輪郭 |
| `plane(w,h, x,y,z, ry, rx)` | 板 |
| `boxUV(geo)` | 箱投影 UV（m 単位） |
| `new Batch()` | `.add(mat, ...geos)`、`.build(group)`→三角形数。影専用の `shadowProxy` も足す。`mat.userData.noCast/clear/order` を参照 |

## 4. tex.js — プロシージャルテクスチャ

- `rnd(i,j,k=0)`、`pn(x,y,周期,k)`、`pf(u,v,周期,k)`: タイル可能なノイズ 0..1
- `bake(解像度n, 1枚の実寸m, f(u,v,o))` → `{ map, normalMap, roughnessMap }`。`f` は `o.r,g,b`(0..1) `o.h`(高さ m) `o.q`(粗さ) を書く
- `tiles(n, m, nx, ny, {grout,gc,depth,tilt,q,gq,pal(i,j,o),mott,shift,mk})` → 同上（矩形タイル）
- `canvasTex(w,h,draw)` → sRGB テクスチャ

## 5. mats.js — 手続き材質

どれも関数で、呼ぶたびに新しい材質を返す。1場所で1回ずつ作り、`m = { log: K.log(), ... }` の形で部品に渡す（キー名は関数名と同じにする）。色は `Batch.add` の頂点色で決まる。

| 関数 | 用途 |
|---|---|
| `log()` | 擬木 |
| `granite()` / `black()` | 白御影 / 本磨き黒御影 |
| `concrete()` / `clad()` | コンクリート / 乱張り石 |
| `paint()` / `white()` | 焦茶塗装の鋼 / 白塗装（どちらも錆あり） |
| `steel()` / `chrome()` / `bronze()` | ステンレス / 鏡面 / 緑青ブロンズ |
| `wood()` / `rope()` / `dark()` | 木 / 縄 / 暗い内装材 |
| `tile()` / `roof()` | 茶タイル / 化粧スレート |
| `sign(atlas)` / `signStone(atlas)` | 看板面 / 石に彫った面。`atlas` は看板を描いたテクスチャ |
| `lens()` | 灯具の発光面（夜だけ光る。頂点色が発光量） |
| `car(baseY)` / `glass()` / `lamp()` | 車体（`baseY`=路面の標高。これに近いほど土ぼこり） / 車の窓 / 車の灯火 |
| `bark()` | 松の樹皮 |
| `GN` | 石目ノイズの GLSL。`proc(..., { pars: GN })` で `gn3(p)` が使える |

`weather` 前提の材質なので建物にも使える。建物の夜間照明つき材質（飯岡の `arch/mats.js` の `am`/`glass`）は照明の位置と結び付いているため kit には無い。

## 6. props.js — 公園の設備

`b`=util の Batch、`m`=材質の入れ物、`mat`=材質1つ。「必要な m」は `m` に入れておくキー。`art`/`round`/`timetable` はアトラス矩形 `[u0,v0,u1,v1]`（`m.sign`・`m.signStone` の atlas 上の位置）。

### 柵・縁石

| 呼び出し | 説明 |
|---|---|
| `logFences(b, m.log, bl, lines, {seed=11, h=1.12, rails=[.98,.64,.3]})` | 擬木柵。`lines` は折れ線の配列 `[[[x,z],..],..]`。柱間約 1.95m |
| `metalFence(b, m.white, bl, pts)` | 縦格子フェンス。高さ約 1.1m、支柱約 2m 間隔 |
| `stoneFence(b, m.granite, bl, posts, {maxGap=12})` | 石の角柱と貫。`posts=[[x,z,a],..]`（a=柱の向き・度）。次の柱の `a` との差が `maxGap` 未満なら貫を渡す（直線なら全部同じ `a` でよい） |
| `curb(b, m.concrete, pts, {w=.12, h=.14, c})` | 縁石。`pts` は折れ線 |

### 案内板（原点は地表の中央、正面 +z、盤面は幅×高さ）

| 呼び出し | 盤面[m] | 必要な m |
|---|---|---|
| `guideBoard(b, m, bl, {x,z,ry,art,base})` 黒い角柱2本の大型板（高さ約3m） | 2.3×1.95 | paint, steel, sign |
| `explainBoard(b, m, bl, {x,z,ry,art,base})` 焦茶の枠 | 1.32×0.88 | log, steel, sign |
| `woodBoard(b, m, bl, {x,z,ry,art,base})` 木の板 | 1.06×1.0 | wood, sign |
| `postPanel(b, m, bl, {x,z,ry,art,base})` 鋼管2本脚 | 0.76×1.02 | steel, white, sign |
| `stele(b, m, bl, {x,z,ry,art,base})` 低い黒御影の石碑 | 1.4×0.68 | concrete, black, signStone |
| `stonePillar(b, m, {x,z,ry,art})` 斜め天面の小石柱（当たり判定なし） | 0.24×0.17 | black, steel, sign |
| `mapMonument(b, m, bl, walk, {x,z,ry,art,base})` 基壇 5.6×3.3m つきの碑。`walk` に歩行面を push。原点は基壇中心の 0.25m 後ろ | 2.6×1.3 | concrete, granite, black, steel, signStone |
| `noticePlates(b, m, list, art)` 柵の注意札。`list=[[x,z,ry],..]`、中心の高さ 0.84m | 0.6×0.4 | white, sign |

### 家具・設備

| 呼び出し | 説明 | 必要な m |
|---|---|---|
| `parkBenches(b, m, bl, [[x,z,a],..], {base})` | 背付きベンチ幅1.65m。`a`=座った人が向く方位角(度) | paint, wood |
| `boxBenches(b, m, bl, [[x,z,ry],..], {base})` | 背なし箱型ベンチ 長さ1.5m（局所 x 方向） | tile, wood |
| `logTables(b, m, bl, [[x,z,ry],..], {base})` | 擬木テーブルと長椅子2脚（約1.7m角） | log |
| `trashBins(b, m, bl, [[x,z,ry],..], {art,base})` | 屑入れ。`art`=正面の札 | paint, dark, sign |
| `uBollards(b, m, bl, [[x,z,ry],..], {base})` | U字車止め 幅0.7m | steel |
| `stoneBollards(b, m.granite, bl, [[x,z],..], {base})` | 石の丸柱 高さ約0.65m | （材質を直接渡す） |
| `manholes(b, m, [[x,z,ry],..])` | マンホール蓋 直径0.84m | concrete, paint |
| `curveMirror(b, m, bl, {x,z,ry,base})` | カーブミラー。鏡が +z を向く | white, chrome |
| `busStop(b, m, bl, {x,z,ry,round,timetable,base})` | バス停標柱（両面）。round=直径0.58mの丸板、timetable=0.38×0.66m | concrete, white, sign |
| `parkingSign(b, m, bl, {x,z,ry,art,base})` | 標識。盤面 0.62×0.62m | steel, white, sign |

`BRN` は焦茶塗装の頂点色 `[r,g,b]`。

### 街灯・影

- `lamps(b, m, bl, group, list, {base})` → `PointLight[]`。必要な m: concrete, paint, lens。`list=[{x, z, t:'tall'|'low', real}]`。tall=高さ約6.6m の球形白色灯、low=約4.3m の公園灯。`real` が真のものだけ実光源を置く（少数にする）。`update` で `l.intensity = l.userData.I * s.night` にする。
- `contactShadow(list)` → Mesh。物の足元の接地影。`list=[[x,z,半幅,半奥行,ry,濃さ0..1],..]`。`group.add` する。
- `lightPool(list)` → Mesh。実光源の無い街灯の地面の明かり。`list=[[x,z],..]`。`group.add` し、`update` で `mesh.visible = U.uNight.value > .01`。
- `decal(list, seg=6)` → 地表に沿う格子ジオメトリ（上の2つの下請け）。

```js
group.add(P.contactShadow([[5, -3, 1.1, .55, 0, .5]]));
const pool = P.lightPool(lampList.filter(l => !l.real).map(l => [l.x, l.z])); group.add(pool);
```

## 7. cars.js — 駐車車両

- `cars(b, m, R, bl, shadows, list, {base})`。`list=[[type, x, z, dir, col, pl],..]`
- `car(b, m, R, bl, shadows, {type,x,z,dir,col,pl,base})`: 1台。原点は車の中心の地表。前後の地形の傾きに合わせる。
  - `type`: `'sedan'`(長さ4.45m) / `'kei'`(3.40m) / `'van'`(4.69m)
  - `dir`: 前が向く方位角[rad]（`Math.atan2(dx, -dz)`）
  - `col`: 車体色 `[r,g,b]`（線形。白でも .72 程度）
  - `pl`: ナンバー板の矩形の**名前**。`R[pl]` が `m.sign` の atlas 上の矩形（縦横比 2:1）
  - `shadows`: 接地影を push する配列。あとで `contactShadow(shadows)` に渡す
- 必要な m: car, glass, dark, lamp, steel, sign

```js
cars(b, m, { p1: [0, 0, .1, .05] }, blockers, sh, [['kei', 10, 4, Math.PI / 2, [.72, .73, .72], 'p1']]);
```

## 8. plants.js — 植栽

呼び出し後の `group.add` は不要（中で足す）。`pines` の幹だけは `b` に積むので `b.build(group)` が必要。

### `pines(b, bark, group, bl, list, {wind=[.38,-.92]})`
クロマツ。`list=[[x,z,高さm,傾き0..1,種(整数)],..]`。`wind`=幹がなびく向き `[x,z]`。`bark`=`K.bark()`。

### `shrubs(group, {hedges, belts, spots, beds})`
低木と花壇の花。どれも省略可。
- `spots=[[x,z,半径,高さ,葉の種類0|1],..]`
- `belts=[{line:[[x,z],..], count, side:'+z'|'-x'},..]` 折れ線の南側(+z)か西側(-x)へ 1.7〜7.7m 離してまだらに植える。7m を超える崖下は植えない
- `hedges=[{cx,cz,r0,r1,a0,a1},..]` 中心 (cx,cz)、半径 r0〜r1、方位角 a0〜a1(度)の扇形の花壇。内周に生垣
- `beds=[同じ形,..]` 扇形の内側に花を列植（ふつう hedges と同じ配列を渡す）

### `susuki(group, plan)`
`plan` を上から順に実行。
- `{kind:'band', line, count, far, west}` 折れ線の +z 側（`west:true` なら -x 側）0.75〜0.75+far [m] にススキとササ
- `{kind:'fringe', line, count, west}` 足元 0.25〜1.95m に短い草

### `grass(group, {area, baseY, lawn, rough})` → `{ update(cameraPosition), mesh }`
カメラに付いて回る芝。`update` を毎フレーム呼ぶ。
- `area={x0,z0,w,d,nx,nz}`: 芝を生やせる矩形（北西角と幅・奥行[m]）と判定の分割数。0.5m 角が目安
- `baseY`: 地表の平均的な標高
- `lawn(x,z)`→0..1: 芝の密度（0=舗装・建物）
- `rough(x,z,h)`→bool: 刈らない長い草にする場所（`lawn` が 0 の所だけ呼ぶ。省略可）

```js
const gs = grass(group, { area: { x0: -50, z0: -50, w: 100, d: 100, nx: 200, nz: 200 }, baseY: 20, lawn: (x, z) => Math.hypot(x, z) < 30 ? 1 : 0 });
// update(dt, s) { gs.update(s.camera.position); }
```

## 9. 制限

- Mesh 名は `park:<材質名>` になる。
- `car()` `grass()` の材質は名前でシェーダーを共有するため、`car(baseY)` の値や `grass` の `area`/`baseY` が違うものを同じ画面に2種類は作れない。
