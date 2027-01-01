import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { brief } from './src/game/screens/credits/data.ts';

const root = resolve('.preview');
mkdirSync(root, { recursive: true });
// 多個測試站同時啟動時，內容沒變就不重寫，避免讀到寫到一半的檔案。
const write = (file, text) => {
  const path = resolve(root, file);
  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text);
};
write('index.html', readFileSync('index.html', 'utf8'));

// 公開試玩頁以前發布過的網址：帶到首頁，? 和 # 後面的內容照留。
// hunt.html 以前是舊港口裡的內嵌頁，所以換掉最外層的頁面；room.html 到了首頁再打開連線房間。
const home = "location.replace('./' + location.search + location.hash)";
const redirects = {
  hunt: 'top.' + home,
  classic: home,
  demo: home,
  room: `try { sessionStorage.setItem('starshore.goto', 'room'); } catch { /* 記不住就停在標題 */ }\n    ${home}`,
};
for (const [name, script] of Object.entries(redirects)) write(name + '.html', `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>星岸破魔團</title>
  <script>
    ${script};
  </script>
  <noscript><meta http-equiv="refresh" content="0;url=./"></noscript>
</head>
<body>
  <a href="./">前往星岸破魔團</a>
</body>
</html>
`);
const pages = ['index', ...Object.keys(redirects)];

// 離線與加到主畫面：建置完照實際輸出的檔案寫出 manifest.webmanifest 和 sw.js。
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
    // 只有首頁掛安裝資訊，轉址頁不用。
    transformIndexHtml: { order: 'post', handler: (_, { filename }) => filename.endsWith('index.html') ? [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' }] : [] },
    writeBundle({ dir }) {
      const icon = (name, size, purpose) => ({ src: './' + icons[name], sizes: `${size}x${size}`, type: 'image/png', purpose });
      writeFileSync(resolve(dir, 'manifest.webmanifest'), JSON.stringify({
        id: './', start_url: './', scope: './', lang: 'zh-Hant',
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
      const shell = ['index.html', 'manifest.webmanifest'].map(url => ({ ...entry(url), sha: sha(readFileSync(resolve(dir, url))) }));
      const worker = readFileSync('src/game/offline/sw.js', 'utf8');
      const version = sha(JSON.stringify([files, shell, worker])).slice(0, 16);
      writeFileSync(resolve(dir, 'sw.js'), `const BUILD = ${JSON.stringify({ version, shell, files })};\n${worker}`);
    },
  };
}

// 素材登記會跟著標題一起下載，打包時拿掉遊戲用不到的說明文字。
const registry = { name: 'starshore-registry', apply: 'build', enforce: 'pre', transform: { filter: { id: /\/src\/assets\/[^?]+\/asset\.json$/ }, handler: code => ({ code: JSON.stringify(brief(JSON.parse(code))), map: null }) } };

export default defineConfig({
  plugins: [registry, offline()],
  root,
  base: './',
  publicDir: false,
  server: { fs: { allow: [root, resolve('src'), resolve('art/ui'), resolve('node_modules')] } },
  build: {
    rolldownOptions: { input: pages.map(name => resolve(root, name + '.html')) },
    outDir: resolve('dist'),
    emptyOutDir: true,
    sourcemap: false,
    license: { fileName: 'licenses.txt' },
  },
});
