# 刑部岬・飯岡灯台 3D景観シミュレーション

Three.js（WebGL2）で動く、千葉県旭市・刑部岬の一人称景観シミュレーションです。

**ブラウザで見る: https://keiichimochi.github.io/iioka-lighthouse/**（WebGL2対応のPC推奨、初回は約25MBを読み込みます）

## 起動

```bash
npm install
```

```bash
npm run dev
```

表示されたURLをブラウザで開きます。配布用は `npm run build`（`dist/`）です。`file://` では動かないので、HTTPで配信してください。
シェーダーのキャッシュがない初回は、起動に時間がかかることがあります。

`main` へプッシュすると、GitHub Actionsがビルドして GitHub Pages へ公開します。

## 操作

| 入力 | 動作 |
|---|---|
| クリック＋マウス | 視点（Escで解除） |
| WASD / 矢印 | 歩く（Shiftで早足） |
| ホイール / Z | 望遠 |
| 右上パネル | プリセット、時刻、視程、濡れ、望遠、日付、画質、視点ワープ |

URLでも指定できます。例: `/?preset=blue&warp=deck`、`/?t=17.1&vis=240&warp=fuji&ui=0`

## 構成

- `src/core/` 大気散乱、海、ポスト処理（SSGI・SSR・空気遠近・自動露出）、歩行、UI
- `src/kit/` どの場所でも使う部品　`src/terrain/` 地形、植生、市街、夜景
- `src/sites/<id>/` 場所ごとの設定と固有の形。`iioka` は灯台、展望館、公園、漁港
- `src/main.js` 統合、実行時プローブGI（L2球面調和・多重バウンス）、画質調整
- `tools/new-site.mjs` 新しい場所のひな形、`tools/shoot.mjs` 静止画の撮影、`tools/verify.mjs` 歩行・UI・性能の自動検証
- `docs/CONTRACT.md` 座標系・単位・モジュールの取り決め　`docs/BAKING.md` 地理データの加工　`docs/LOCATION_PIPELINE.md` 他の地域を作る手法

座標は北=-Z、東=+X、南=+Z、西=-X、1単位=1m、原点は場所ごとに決めます（飯岡は灯台の基部）。

## 実物との違い

- 灯台と展望館の配置、地形、海岸線、主な建物は地理データに基づきます。展望館の屋根高など、資料に寸法がない部分は写真からの推定です。
- 2階南面の全面ガラスは制作要件を優先したもので、実物とは異なります。
- 希望の鐘と石像の位置は構図を優先しています。石像は独自の造形です。
- 市街の一部の家屋は、建物データの欠けを補う合成です。

## 出典

- 地形・空中写真: 国土地理院タイル（標高タイル、写真）を加工して作成
- 建物・道路・海岸線: © OpenStreetMap contributors（ODbL）
