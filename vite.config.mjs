import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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

// 離線與加到主畫面，只給新版入口：建置完照實際輸出的檔案寫出 manifest.webmanifest 和 sw.js。
function offline() {
  const tags = new Map(), boss = path => /\/src\/(?:game|assets)\/bosses\/([a-z]+)(?:-show)?\/[^?]/.exec('/' + path.replaceAll('\\', '/'))?.[1];
  // 目前每一場都在赤礁淺灘打，戰場算本體；其他寫了 boss 的素材只有打那隻首領才用。
  const tagged = path => {
    const found = /src\/assets\/([\w-]+\/[\w-]+)\//.exec(path.replaceAll('\\', '/'));
    if (!found) return { boss: boss(path) };
    const entry = JSON.parse(readFileSync(resolve('src/assets', found[1], 'asset.json'), 'utf8'));
    return { asset: found[1], boss: boss(path) ?? (entry.scene.startsWith('reef') ? undefined : entry.boss) };
  };
  const sha = data => createHash('sha256').update(data).digest('hex');
  let icons = {};
  return {
    name: 'starshore-offline',
    apply: 'build',
    generateBundle(_, bundle) {
      for (const [file, item] of Object.entries(bundle)) {
        const sources = item.type === 'chunk' ? item.moduleIds.filter(id => !id.startsWith('\0')) : item.originalFileNames;
        const found = sources.map(source => item.type === 'chunk' ? { boss: boss(source) } : tagged(source));
        // 好幾個地方都用到的算本體。
        const owner = found.length && found.every(tag => tag.boss === found[0].boss) ? found[0].boss : undefined;
        // 換版時靠原始檔路徑認出「同一個檔案的新版」，雜湊檔名認不出來。
        const key = item.type === 'asset' ? [...sources].sort()[0]?.replaceAll('\\', '/') : undefined;
        tags.set(file, { boss: owner, asset: found.find(tag => tag.asset)?.asset, key });
        for (const source of sources) {
          const icon = /src\/assets\/install\/icons\/([\w-]+)\.png$/.exec(source.replaceAll('\\', '/'));
          if (icon) icons[icon[1]] = file;
        }
      }
    },
    transformIndexHtml: { order: 'post', handler: () => [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' }] },
    writeBundle({ dir }) {
      const icon = (name, size, purpose) => ({ src: './' + icons[name], sizes: `${size}x${size}`, type: 'image/png', purpose });
      writeFileSync(resolve(dir, 'manifest.webmanifest'), JSON.stringify({
        id: './game.html', start_url: './game.html', scope: './', lang: 'zh-Hant',
        name: '星岸破魔團', short_name: '星岸破魔團',
        display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'landscape',
        theme_color: '#161c46', background_color: '#161c46',
        icons: [icon('icon-192', 192, 'any'), icon('icon-512', 512, 'any'), icon('maskable-512', 512, 'maskable')],
      }, null, 2));
      const entry = url => ({ url, bytes: readFileSync(resolve(dir, url)).length });
      // 啟動畫面是蘋果裝置安裝時自己拿的，不必存進離線資料。
      const files = readdirSync(resolve(dir, 'assets')).map(name => 'assets/' + name)
        .filter(url => !tags.get(url)?.asset?.startsWith('install/splash'))
        .map(url => ({ ...entry(url), ...tags.get(url) }));
      const shell = ['game.html', 'manifest.webmanifest'].map(url => ({ ...entry(url), sha: sha(readFileSync(resolve(dir, url))) }));
      const worker = readFileSync('src/game/offline/sw.js', 'utf8');
      const version = sha(JSON.stringify([files, shell, worker])).slice(0, 16);
      writeFileSync(resolve(dir, 'sw.js'), `const BUILD = ${JSON.stringify({ version, shell, files })};\n${worker}`);
    },
  };
}

export default defineConfig({
  plugins: game ? [offline()] : [],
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
