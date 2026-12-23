import { defineConfig } from 'vite'; import fs from 'node:fs';
// ベイク工程だけで使う入力・中間データは配布物に含めない
let out = 'dist'; const bakeOnly = ['a_near.jpg', 'a_mid.jpg', 'a_far.jpg', 'terrain_houses.json'];
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 2000 }, server: { hmr: false }, plugins: [{ name: 'drop-bake-inputs', apply: 'build', configResolved(c) { out = c.build.outDir; }, closeBundle() { for (const s of fs.readdirSync(out + '/data')) for (const f of bakeOnly) fs.rmSync(`${out}/data/${s}/${f}`, { force: true }); } }] });
