# モジュール契約（全員必読）
- three r188 / WebGL2 / Vite / 素のJS(ESM)。外部アセット禁止（`public/data/<場所id>/` のベイク済みデータのみ可。URLは `src/core/site.js` の `dataUrl(f)` で作る）。UI以外で外部通信しない。
- 座標: 原点=`site.json` の origin、東=+X、南=+Z、北=-Z、Y=標高[m]（海面0）。1単位=1m。`src/core/height.js` の `heightAt(x,z)` が唯一の地表高。
- 半径3km以遠の頂点は `curveDrop(x,z)` を Y から引く（地球の曲率＋大気差）。
- 光の単位: 放射輝度 1 = 1 kcd/m²、照度 1 = 1 klx。太陽直達は真昼約100、夕日約5〜20。PointLight/SpotLightのintensityは kcd（3000lmの街灯≒0.24）。
  emissive は kcd/m²（蛍光灯面≒5、LED灯具≒30、明るい室内壁≒0.1、内照看板≒0.5）。トーンマップ・露出・ブルームはコアが担当、材質側でやらない。
- 材質: MeshStandardMaterial / MeshPhysicalMaterial を基本に `weather(mat,{...})`（`src/core/weathering.js`）で風化・濡れを付与。albedoは現実値（白塗装.75、コンクリ.35〜.45、アスファルト.08、枯芝.2前後）。純白・純黒・均一色・プラスチック的roughness禁止。
  カスタムシェーダーが要るときは onBeforeCompile で注入し、`customProgramCacheKey` を設定。フォグ/空気遠近はコアがポストで掛けるので不要。
  不透明物は必ず depthWrite。加算スプライト/ガラスだけ transparent。
- テクスチャは CanvasTexture / DataTexture でプロシージャル生成（色は SRGBColorSpace、anisotropy 8、RepeatWrapping、mipmap有効）。合計生成時間はモジュール当たり1.5秒以内。
- 共有uniform: `src/core/shared.js` の `U`（参照で渡す）。
- パフォーマンス: Apple M4 / 1080p で全体60fps目標。静的ジオメトリは材質ごとに BufferGeometryUtils.mergeGeometries で統合、反復物は InstancedMesh。1モジュール draw call 60以下（描画パスが複数あるため）、三角形は各60万以下。影は近景オブジェクトのみ castShadow。
- 場所ごとの値は `src/sites/<場所id>/site.json`、その場所だけの形は `src/sites/<場所id>/` に置く。共通部（`src/core`、`src/kit`、`src/terrain`）に座標や地名を書かない。
- 各モジュールは `export async function create(ctx)` を持つ。
  - ctx = { renderer, scene, camera }（sceneへの追加はコアが行う。自分でaddしない）
  - 返り値 { group, update(dt, s), walk: Mesh[], blockers: [] , warp?: {...} }
  - s = { time[s 経過秒], hour, sunDir:Vector3, sunAlt[deg], night(0..1 点灯率), camera, fov, wet, vis[km 視程] }
  - walk: 歩ける面の低ポリMesh（下向きレイキャスト用、material visible=false, 床と階段=スロープ）。地面は heightAt なので不要。
  - blockers: { type:'obb', x,z,hx,hz,rot,y0,y1 }（rotは three の rotation.y と同じ向き） | { type:'circle', x,z,r,y0,y1 } | { type:'seg', x1,z1,x2,z2,r,y0,y1 }（ワールド座標）
- 担当として指定されたファイル以外は編集しない。共通部の不具合や要望は最終報告に書く。gitコミットしない。
- 確認: `npx vite --port <自分のポート>`（自分で起動し自分のPIDだけ止める）→ `node tools/shoot.mjs <port> <out.jpg> "<query>" [<out2.jpg> "<query2>" ...]`。
  query例 `site=iioka&m=arch&t=sunset&cam=30,68,-10&at=0,70,0&fov=50`。m はカンマ区切りで複数可（terrain と、その場所の index.js の modules のid。省略時は terrain 以外の全部）、t = day|sunset|night|dawn。スクショは `shots/<name>/` に置き、必ず Read で目視して改善を反復する。1回の撮影は1分以内。
