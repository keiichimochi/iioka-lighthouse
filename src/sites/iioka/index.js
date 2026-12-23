// 飯岡灯台・刑部岬: この場所だけのモジュール。[id, 読込率%, 表示文, 読込関数]
export const modules = [
  ['arch', 45, '灯台と展望館を組み立てています', () => import('./arch/index.js')],
  ['park', 62, '公園の木々とススキを植えています', () => import('./park/index.js')],
];
/** 共通の地形モジュールへ渡す、この場所だけの形(舗装・港・崖・溜池など) */
export const terrain = () => import('./terrain.js');
