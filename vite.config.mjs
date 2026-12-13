import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// 共用離線示意的畫面及事件。只把這個入口和它匯入的模組交給 Vite。
const root = resolve('.preview');
const demo = readFileSync('docs/payment.html', 'utf8');
const page = demo.replace(
  /<script src="checks\/payment\.js"><\/script>\s*<script>/,
  `<script type="module">
import '../docs/checks/payment.js';
import '../src/main.ts';`
);
if (page === demo) throw Error('找不到單招示意的程式入口');
mkdirSync(root, { recursive: true });
writeFileSync(resolve(root, 'index.html'), page);

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  server: { fs: { allow: [root, 'src', 'node_modules', 'docs/checks/payment.js'] } },
  build: {
    outDir: resolve('dist'),
    emptyOutDir: true,
    sourcemap: false,
    license: { fileName: 'licenses.txt' },
  },
});
