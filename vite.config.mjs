import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
// 多個測試站同時啟動時，內容沒變就不重寫，避免讀到寫到一半的檔案。
const write = (file, text) => {
  const path = resolve(root, file);
  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text);
};
write('demo.html', page.replace('<div class="options">',
  '<div class="options"><a href="./classic.html" style="color:inherit;padding-block:12px">返回戰鬥</a>'));
const symbols = demo.match(/<svg aria-hidden="true" width="0"[\s\S]*?<\/svg>/)?.[0];
if (!symbols) throw Error('找不到示意頁的共用圖示');
const arena = readFileSync('src/ui/arena.html', 'utf8');
write('classic.html', arena.replace('<!-- icons -->', symbols));
write('index.html', readFileSync('src/hunt/port.html', 'utf8'));
write('hunt.html', readFileSync('src/hunt/battle.html', 'utf8'));
write('room.html', readFileSync('src/online/room.html', 'utf8'));
// 新版入口：開發站直接開 /game.html。正式建置不含這一頁，公開試玩頁維持舊版；
// 設定 STARSHORE_GAME=1 才會建置，而且只建這一頁、放在另一個目錄，不會混進 dist/。
write('game.html', readFileSync('game.html', 'utf8'));
const game = process.env.STARSHORE_GAME === '1';
// 連線共鬥在設定大廳網址前不進公開建置。
const pages = game ? ['game'] : ['index', 'hunt', 'classic', 'demo', ...(process.env.VITE_LOBBY_URL ? ['room'] : [])];

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  server: { fs: { allow: [root, resolve('src'), resolve('art/ui'), resolve('node_modules'),
    resolve('docs/checks/payment.js'), resolve('docs/art/lobby.png')] } },
  build: {
    rolldownOptions: { input: pages.map(name => resolve(root, name + '.html')) },
    outDir: resolve(game ? '.preview/game' : 'dist'),
    emptyOutDir: true,
    sourcemap: false,
    license: { fileName: 'licenses.txt' },
  },
});
