import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// 公會與討伐各自載入樣式。舊版單人戰鬥和單招練習保留獨立入口。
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
  '<div class="options"><a href="./classic.html" style="color:inherit;padding-block:12px">返回戰鬥</a>'));
const symbols = demo.match(/<svg aria-hidden="true" width="0"[\s\S]*?<\/svg>/)?.[0];
if (!symbols) throw Error('找不到示意頁的共用圖示');
const arena = readFileSync('src/ui/arena.html', 'utf8');
writeFileSync(resolve(root, 'classic.html'), arena.replace('<!-- icons -->', symbols));
writeFileSync(resolve(root, 'index.html'), readFileSync('src/hunt/port.html'));
writeFileSync(resolve(root, 'hunt.html'), readFileSync('src/hunt/battle.html'));

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  server: { fs: { allow: [root, resolve('src'), resolve('node_modules'),
    resolve('docs/checks/payment.js'), resolve('docs/art/lobby.png')] } },
  build: {
    rolldownOptions: { input: ['index', 'hunt', 'classic', 'demo'].map(name => resolve(root, name + '.html')) },
    outDir: resolve('dist'),
    emptyOutDir: true,
    sourcemap: false,
    license: { fileName: 'licenses.txt' },
  },
});
