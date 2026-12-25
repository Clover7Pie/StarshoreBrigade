// 做出單一檔案、可離線開的試聽頁。
//   node art/audio/preview.mjs [--source <原檔資料夾>] [--out <輸出的 html>]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const i = process.argv.indexOf('--out');
const out = resolve(i < 0 ? join(main(), '.preview/Q2-全部音樂音效試聽.html') : process.argv[i + 1]);
const data = (file) => `data:audio/${file.endsWith('.wav') ? 'wav' : 'mpeg'};base64,${readFileSync(file).toString('base64')}`;

// 直接拿遊戲裡的成品和登記；第四階的加快版照 library.ts 的做法組出來。
const clips = {}, joins = {};
const record = JSON.parse(readFileSync(join(root, 'art/audio/record.json'), 'utf8'));
let high;
for (const [key, output] of Object.entries(record.outputs)) {
  const { files, sound } = JSON.parse(readFileSync(join(root, 'src/assets/audio', key, 'asset.json'), 'utf8'));
  const { gainDb, loop, loopStart, loopEnd } = sound;
  clips[key] = { url: data(join(root, 'src/assets/audio', key, files.full.file)), gainDb, loop, loopStart, loopEnd };
  if (output.joins?.length) joins[key] = output.joins;
  if (key === 'music-battle-dragon') high = sound.high;
}
clips['music-battle-dragon-phase4'] = { ...clips['music-battle-dragon'], rate: 1.06, from: high, loopStart: high };
clips['music-battle-eclipse-phase4'] = { ...clips['music-battle-eclipse'], rate: 1.06 };

const [bundle] = await build({ configFile: false, root, logLevel: 'error',
  build: { write: false, lib: { entry: join(root, 'art/audio/preview-page.ts'), formats: ['iife'], name: 'Preview' } } });
const code = bundle.output[0].code;

const tracks = [
  ['title', '標題', '打開遊戲的第一個畫面'],
  ['port', '港口', '港口、工坊、地圖等平常的畫面'],
  ['battle', '第一章戰鬥', '巨蟹、玄龜、巨鹿的第一到第三階'],
  ['battle-phase4', '第四階戰鬥', '除了白龍和魔狼，所有首領打到第四階時換成這首'],
  ['battle-ch2', '第二章戰鬥（新）', '炎蜥、九尾狐、帝蠍'],
  ['battle-ch3', '第三章戰鬥（新）', '天鵬、蛛后；兩首曲子輪流播'],
  ['battle-dragon', '白龍（新）', '白龍戰；後半段是同一首升高音調的版本'],
  ['battle-dragon-phase4', '白龍第四階（新）', '從升高音調那段開始，再快一點'],
  ['battle-eclipse', '蝕日魔狼（新）', '最終戰'],
  ['battle-eclipse-phase4', '蝕日魔狼第四階（新）', '同一首，稍微加快、音高一點'],
  ['story-calm', '輕鬆劇情（新）', '大部分的對話場面'],
  ['story-somber', '沉重劇情（新）', '夜月說出故鄉的事，以及最後兩戰前後的對話'],
  ['summon', '召喚（新）', '夥伴登場的召喚演出，播一次不重複'],
  ['ending', '結局（新）', '結局和製作名單'],
  ['victory', '勝利短曲', '打贏首領'],
];
const others = [['summon-omen', '召喚：預兆'], ['summon-burst', '召喚：爆發'], ['summon-appear', '召喚：現身'],
  ['ice-shield', '冰盾張開'], ['ice-counter', '冰晶反擊'], ['map-light', '地圖上新地點亮起'], ['page', '翻頁（圖鑑、規則書）']];

const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>全部音樂和音效試聽</title>
<style>
  :root { color-scheme: dark; font-family: system-ui, sans-serif; }
  body { margin: 0 auto; max-width: 760px; padding: 12px 16px 140px; background: #161c46; color: #fff; }
  h1 { font-size: 22px; } h2 { font-size: 19px; margin: 28px 0 8px; border-bottom: 2px solid #7f8cff; } h3 { font-size: 15px; margin: 14px 0 6px; }
  p { margin: 4px 0 8px; } .use { opacity: .8; font-size: 14px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  button { min-height: 48px; min-width: 88px; padding: 6px 14px; border: 2px solid #7f8cff; border-radius: 12px; background: #26307a; color: #fff; font: inherit; cursor: pointer; }
  button[aria-pressed=true] { background: #ffd34d; color: #161c46; border-color: #fff; }
  footer { position: fixed; left: 0; right: 0; bottom: 0; padding: 8px 16px; background: #0d1130; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: center; }
  footer label { display: flex; gap: 6px; align-items: center; } footer input { width: 90px; }
</style>
</head>
<body>
<h1>全部音樂和音效試聽</h1>
<p>點任何按鈕就會出聲。手機請關掉靜音模式。剛打開時第一下音效可能沒聲音，再點一次就好。</p>
<p>「聽重播接點」會從曲子快結束的地方開始播，幾秒後接回前面，聽聽看有沒有卡一下或突然變大聲。</p>
<h2>音樂</h2>
${tracks.map(([name, label, use]) => `<h3>${label}</h3><p class="use">用在：${use}</p><div class="row" data-track="${name}" data-label="${label}"></div>`).join('\n')}
<p class="row" id="stop"></p>
<h2>首領聲音</h2>
<p class="use">用在：首領登場，以及牠出招的時候。覺得哪一個不像那隻首領，記下名字和第幾階就好。</p>
<div id="bosses"></div>
<h2>其他</h2>
<div class="row"><button id="summon">整段召喚演出（含音樂）</button>${others.map(([name, label]) => `<button data-sound="${name}">${label}</button>`).join('')}</div>
<footer>
  <span id="now" role="status">尚未播放</span>
  <label>音樂<input type="range" min="0" max="1" step="0.05" data-volume="music"></label>
  <label>音效<input type="range" min="0" max="1" step="0.05" data-volume="sfx"></label>
  <button id="mute">靜音</button>
</footer>
<script>const clips = ${JSON.stringify(clips)}, joins = ${JSON.stringify(joins)};</script>
<script>${code.replaceAll('</script', '<\\/script')}</script>
</body>
</html>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, (statSync(out).size / 1024 / 1024).toFixed(2), 'MB');
