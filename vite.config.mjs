import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// 首頁使用本地戰鬥裁決，單招練習保留離線示意的操作與數值。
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
writeFileSync(resolve(root, 'demo.html'), page.replace('<div class="options">',
  '<div class="options"><a href="./index.html" style="color:inherit;padding-block:12px">返回戰鬥</a>'));
const symbols = demo.match(/<svg aria-hidden="true" width="0"[\s\S]*?<\/svg>/)?.[0];
if (!symbols) throw Error('找不到示意頁的共用圖示');
const arena = readFileSync('src/ui/arena.html', 'utf8');
writeFileSync(resolve(root, 'index.html'), arena.replace('<!-- icons -->', symbols));

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  server: { fs: { allow: [root, 'src', 'node_modules', 'docs/checks/payment.js'] } },
  build: {
    rolldownOptions: { input: [resolve(root, 'index.html'), resolve(root, 'demo.html')] },
    outDir: resolve('dist'),
    emptyOutDir: true,
    sourcemap: false,
    license: { fileName: 'licenses.txt' },
  },
});
