# 地理データのベイク手順

場所ごとの値は `src/sites/<site-id>/` の2つのファイルに置きます。

- `site.json`: 原点(緯度経度)、`height` の範囲、`sea` の範囲。ビューアと共通です。
- `bake.json`: ベイク専用の値。飯岡の `src/sites/iioka/bake.json` が全項目の例です。

座標は原点から東=+X、南=+Z、単位はm(正距方位図法)です。

## 1. 原点と設定

1. 地理院シームレス空中写真(z18)で基準にする点を選び、そのピクセル座標(タイル番号×256+タイル内の位置)を読みます。
2. `bake.json` の `originTile` に `{"z":18,"x":...,"y":...}` を書き、同じ点の緯度経度を `site.json` の `origin` に書きます。
   `originTile` があれば座標計算はこれを使います。無ければ `site.json` の `origin` を使います。
3. `site.json` の `height.near` `height.mid` を決めます。`height.far` `height.fuji` は任意です。
4. 海がある場所は `sea.mid`(`height.mid` と同じ範囲にする)、`sea.far`、`height.far` を書き、`bake.json` の `seaPoint: [x,z]` に沖の水面の点を指定します。
   陸側・海岸線の線上・構造物の上の点はエラーになります。`bake_ocean.py` では岸から70m以上離れている必要があります。

## 2. 入力データ(Overpass)

作業フォルダに次の3つのJSONを保存します。`LAT,LON` と範囲 `南,西,北,東` は場所に合わせます。
問い合わせ先は `https://overpass-api.de/api/interpreter` で、`data=` に下の文を渡します。

```
coast.json  [out:json][timeout:90];(way["natural"="coastline"](南,西,北,東);way["man_made"~"breakwater|pier|groyne"](南,西,北,東););out geom tags;
bldg.json   [out:json][timeout:90];way["building"](南,西,北,東);out geom tags;
road.json   [out:json][timeout:90];way["highway"~"trunk|primary|secondary|tertiary|residential|unclassified"](南,西,北,東);out geom tags;
```

- `coast.json` の範囲は、遠景の汀線を描くので広め(飯岡は緯度0.5度×経度0.55度ほど)にします。構造物は原点の周辺だけで足ります。
- 建物は輪郭が必要なので `out geom` を使います。
- 海なしの場所では `coast.json` は読みません。

## 3. 実行順

コマンドは、場所ごとの作業フォルダをカレントにして実行します。地理院タイルは `./cache/` に保存され、次回から再利用します。
`hires.npz` と確認用画像もカレントに出るので、場所どうしで作業フォルダを共有しないでください。
以下の `REPO` はリポジトリの場所です。`IN` はJSONのフォルダ、`OUT` は出力先(通常 `REPO/public/data/<site-id>`)です。
Pythonには numpy, scipy, Pillow, pyproj が必要です。

```sh
for p in near mid far fuji osm; do python REPO/tools/bake.py <site-id> IN OUT $p; done
python REPO/tools/bake_ocean.py <site-id> OUT
T=REPO/src/terrain/bake
python $T/base.py <site-id> IN OUT hires aux harb east far fujin
python $T/objects.py <site-id> IN OUT boats houses trees lights pack
python $T/objects.py <site-id> IN OUT chk   # 任意。建物の位置合わせ確認画像
```

質感と葉のテクスチャは全ての場所で共用し、`public/data/common/` にあります。作り直すときだけ `python $T/detail.py iioka IN REPO/public/data/common` を実行します。

順番の依存: `aux` は near・mid と `hires` の後。`far`(base.py)は bake.py の `far` の後。
`houses` は `aux` と `osm` の後。`trees` `lights` `pack` は `houses` の後です。

## 4. 出力ファイル

| コマンド | 出力 |
|---|---|
| bake.py near | h_near.bin, a_near.jpg |
| bake.py mid | h_mid.bin, a_mid.jpg, sdf_mid.png, breakwater_mid.png |
| bake.py far | h_far.bin, a_far.jpg |
| bake.py fuji | h_fuji.bin |
| bake.py osm | buildings.json, roads.json, coast.json |
| bake_ocean.py | ocean_mid.png, ocean_far.png |
| base.py hires | (作業フォルダ) hires.npz |
| base.py aux | terrain_{near,harb,mid}.jpg, terrain_aux_{near,harb,mid}.png |
| base.py harb / east | terrain_h_harb.bin / terrain_h_east.bin, terrain_east.jpg |
| base.py far / fujin | terrain_far.jpg / terrain_fuji.jpg, terrain_h_fuji.bin |
| detail.py（共用） | terrain_detail.jpg, terrain_detail_n.jpg, terrain_foliage.webp |
| objects.py | terrain_boats.json, terrain_houses.json, terrain_trees.bin, terrain_lights.bin, terrain_glow_{near,harb,mid}.jpg, terrain_bld.bin, terrain_tetra.bin |

## 5. bake.json の任意項目

設定が無い部分は処理を飛ばし、そのファイルは出力しません。樹木を作らない場所は `terrain.js` で `data: { trees: false }` にします。項目を書く場合は、飯岡の例にあるキーをそろえてください。

| キー | 内容 | 無い場合 |
|---|---|---|
| far | 遠景を作る方位 `az`(開始,終了)と距離帯ごとのズーム | 全周・標準のズーム |
| fuji | 山頂座標とズーム(範囲は site.json の height.fuji) | fuji, fujin を省略 |
| ocean.harborMinX | これより西を港内扱いしない | 制限なし |
| terrain.hires | 細かい陸海マスクの範囲 | near 中心の4km四方 |
| terrain.basin | 港内水域の多角形 | 港の岸壁なし |
| terrain.levels.harb | 港用の中間段 | harb の出力、建物の画像検出、林(groves)を省略 |
| terrain.slopeForest | 斜面の樹林を強める向き | 一律 |
| terrain.east | 追加の地形パッチ | east を省略 |
| boats / trees / lights / houses / tetra | 各配置の範囲と手置き座標 | boats, trees, tetra は省略。lights は道路と家の灯りのみ。houses は省略 |
| pack.exclude | 建物を置かない矩形 [x0,x1,z0,z1] | 除外なし |

## 6. 海がない場所

`site.json` の `sea` を `null` にする(または書かない)と、次のようになります。

- `bake.py mid` は全域を陸にし、`sdf_mid.png` は全面255、`breakwater_mid.png` は全面0です。
- `bake.py osm` の `coast.json` は空の配列です。
- `bake_ocean.py` は「海なしのため不要」と表示して終了します。
- `base.py hires` は全域が陸のマスクを作ります(`aux` に必要なので実行します)。
- `boats` `tetra` の設定は書きません。
