# モジュール契約（全員必読）
- three r188 / WebGL2 / Vite / 素のJS(ESM)。外部アセット禁止（`public/data` のベイク済みデータのみ可）。UI以外で外部通信しない。
- 座標: 原点=飯岡灯台基部中心、東=+X、南=+Z、北=-Z、Y=標高[m]（海面0）。1単位=1m。`src/core/height.js` の `heightAt(x,z)` が唯一の地表高。
- 半径3km以遠の頂点は `curveDrop(x,z)` を Y から引く（地球の曲率＋大気差）。
- 光の単位: 放射輝度 1 = 1 kcd/m²、照度 1 = 1 klx。太陽直達は真昼約100、夕日約5〜20。PointLight/SpotLightのintensityは kcd（3000lmの街灯≒0.24）。
  emissive は kcd/m²（蛍光灯面≒5、LED灯具≒30、明るい室内壁≒0.1、内照看板≒0.5）。トーンマップ・露出・ブルームはコアが担当、材質側でやらない。
- 材質: MeshStandardMaterial / MeshPhysicalMaterial を基本に `weather(mat,{...})`（`src/core/weathering.js`）で風化・濡れを付与。albedoは現実値（白塗装.75、コンクリ.35〜.45、アスファルト.08、枯芝.2前後）。純白・純黒・均一色・プラスチック的roughness禁止。
  カスタムシェーダーが要るときは onBeforeCompile で注入し、`customProgramCacheKey` を設定。フォグ/空気遠近はコアがポストで掛けるので不要。
  不透明物は必ず depthWrite。加算スプライト/ガラスだけ transparent。
- テクスチャは CanvasTexture / DataTexture でプロシージャル生成（色は SRGBColorSpace、anisotropy 8、RepeatWrapping、mipmap有効）。合計生成時間はモジュール当たり1.5秒以内。
- 共有uniform: `src/core/shared.js` の `U`（参照で渡す）。
- パフォーマンス: Apple M4 / 1080p で全体60fps目標。静的ジオメトリは材質ごとに BufferGeometryUtils.mergeGeometries で統合、反復物は InstancedMesh。1モジュール draw call 60以下（描画パスが複数あるため）、三角形は各60万以下。影は近景オブジェクトのみ castShadow。
- 各モジュール `src/<name>/index.js` は `export async function create(ctx)` を持つ。
  - ctx = { renderer, scene, camera }（sceneへの追加はコアが行う。自分でaddしない）
  - 返り値 { group, update(dt, s), walk: Mesh[], blockers: [] , warp?: {...} }
  - s = { time[s 経過秒], hour, sunDir:Vector3, sunAlt[deg], night(0..1 点灯率), camera, fov, wet, vis[km 視程] }
  - walk: 歩ける面の低ポリMesh（下向きレイキャスト用、material visible=false, 床と階段=スロープ）。地面は heightAt なので不要。
  - blockers: { type:'obb', x,z,hx,hz,rot,y0,y1 }（rotは three の rotation.y と同じ向き） | { type:'circle', x,z,r,y0,y1 } | { type:'seg', x1,z1,x2,z2,r,y0,y1 }（ワールド座標）
- 自分の `src/<name>/` 以外は編集しない。共通部の不具合や要望は最終報告に書く。gitコミットしない。
- 確認: `npx vite --port <自分のポート>`（自分で起動し自分のPIDだけ止める）→ `node tools/shoot.mjs <port> <out.jpg> "<query>" [<out2.jpg> "<query2>" ...]`。
  query例 `m=arch&t=sunset&cam=30,68,-10&at=0,70,0&fov=50`。m はカンマ区切りで複数可（terrain,arch,park）、t = day|sunset|night|dawn。スクショは `shots/<name>/` に置き、必ず Read で目視して改善を反復する。1回の撮影は1分以内。

# 敷地配置（航空写真の実測, x,z [m]）
- 灯台: 楕円平面の付属舎 長軸X方向 約5.0×3.2m 中心(0,0)、塔は付属舎の西寄り(-1.1,0)。敷地に白い低い金属柵。地盤Y=65.1。
- 展望館: `PAV`（中心(9.9,-23), rot 0.185）。大屋根 約24.5m(x')×18.5m(z')、レンズ形断面の白い金属屋根が3階デッキを覆う。大階段は東北東(+x')側で x'=13〜22、幅は両脇階段込み約16m。西側テラスは x'=-13〜-19。地盤Y=65.0。
- 煉瓦広場: 中心(38,-27) 半径約12。 花壇の弧: 中心(38,-27) 半径16〜19 の東〜北東側。
- 園路(アスファルト幅3.2m): (3,-1)→(20,-3.5)→(48,-10)→(58,-14)。支線: (60,-12)→(68,-2)→(74,5)→(80,7)→(87,3)→(89,-4)→(87,-10)。
- 公衆トイレ(茶系平屋): 中心(58,-6.5) 7×5m, rot 0.35。黒御影の地図モニュメント: (32,1)。案内板群: (42,3),(46,2),(50,1.5)。恋する灯台の案内板: (5,3.5)付近。
- 擬木柵(暗褐色の横木2〜3段): 南辺 (-6,9)→(20,8.5)→(45,7.5)→(60,9)→(80,10)→(105,9)、西辺 (-6,9)→(-8,-5)→(-12,-31)→(-16,-52)→(-20,-70)。
- 希望の鐘: (16,4)。矢吹丈の石像: (22,4.6)、力石徹の石像: (26,4.6)、どちらも北向き=園路側に正面（注: 実物の正確な位置は未確認。灯台前広場に集約する演出配置）。
- 駐車場: 中心(78,-32), 園路の北東、約35×45m, 長辺は北北西-南南東。芝生広場: x -10..28, z -90..-42。展望館南の松: (-4,-8),(4,-7.5)。
- 崖の肩: 南 z≈12、西 x≈-14 から急斜面。南東側は x>30, z>15 で白い露頭の断崖。
