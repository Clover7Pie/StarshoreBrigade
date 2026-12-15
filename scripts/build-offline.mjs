import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

// 直接開啟 file:// 時無法靠模組請求載入相鄰檔案。沿用網站的兩份入口，
// 把樣式、插圖和程式內嵌，進入討伐時才建立內頁。
async function inline(entry, extra = '') {
  const source = 'src/hunt/' + entry;
  const html = readFileSync(source + '.html', 'utf8');
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    build: {
      write: false,
      lib: { entry: source + '.js', formats: ['iife'], name: 'Starshore' },
    },
  });
  const js = bundle.output.find(file => file.type === 'chunk');
  const css = bundle.output.find(file => file.fileName.endsWith('.css'));
  assert(js && css && bundle.output.length === 2, '離線版必須內嵌所有資源');
  const tag = `<script type="module">import '../${source}.js';</script>`;
  assert(html.includes(tag), '找不到入口 ' + entry);
  return html.replace('</head>', () => '<style>' + css.source + '</style></head>')
    .replace(tag, () => extra + '<script>' + js.code.replaceAll('</script', '<\\/script') + '</script>');
}

const battle = JSON.stringify(await inline('battle')).replaceAll('<', '\\u003c');
const port = await inline('port', '<script type="application/json" id="embeddedBattle">' + battle + '</script>');
const file = '.preview/22-星岸港（公會討伐與武器工坊）.html';
mkdirSync('.preview', { recursive: true });
writeFileSync(file, port);
console.log('已產生 ' + file);
