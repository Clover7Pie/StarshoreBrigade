import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { build } from 'vite';

// 直接開啟 file:// 時無法靠模組請求載入相鄰檔案。沿用網站的兩份入口，
// 把樣式、插圖和程式內嵌，進入討伐時才建立內頁。
async function inline(page, script, extra = '') {
  const html = readFileSync(page, 'utf8');
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      write: false,
      lib: { entry: script, formats: ['iife'], name: 'Starshore' },
    },
  });
  const js = bundle.output.find(file => file.type === 'chunk');
  const css = bundle.output.find(file => file.fileName.endsWith('.css'));
  assert(js && css && bundle.output.length === 2, '離線版必須內嵌所有資源');
  const tag = `<script type="module">import '../${script}';</script>`;
  assert(html.includes(tag), '找不到入口 ' + script);
  return html.replace('</head>', () => '<style>' + css.source + '</style></head>')
    .replace(tag, () => extra + '<script>' + js.code.replaceAll('</script', '<\\/script') + '</script>');
}

const escaped = html => JSON.stringify(html).replaceAll('<', '\\u003c');
const battle = escaped(await inline('src/hunt/battle.html', 'src/hunt/battle.js'));
// 設定了大廳網址的建置才有連線入口；離線檔把連線頁面也內嵌，進入時原地換成連線頁，戰鬥畫面沿用上面那份。
const room = process.env.VITE_LOBBY_URL
  ? '<script type="application/json" id="embeddedRoom">'
    + escaped(await inline('src/online/room.html', 'src/online/page.ts', '<!--battle-->')) + '</script>'
  : '';
const port = await inline('src/hunt/port.html', 'src/hunt/port.js',
  '<script type="application/json" id="embeddedBattle">' + battle + '</script>' + room);
const file = process.env.OFFLINE_OUT || '.preview/星岸港（離線試玩版）.html';
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, port);
console.log('已產生 ' + file);
