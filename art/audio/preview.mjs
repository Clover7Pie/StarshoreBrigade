// 做出單一檔案、可離線開的試聽頁。
//   node art/audio/preview.mjs [--source <原檔資料夾>] [--out <輸出的 html>]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { createReader, loopable, lufs, SR, sourceDir, write } from './build.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const i = process.argv.indexOf('--out');
const out = resolve(i < 0 ? join(main(), '.scratch/anime-overhaul/shots/26/試聽.html') : process.argv[i + 1]);
const data = (file) => `data:audio/${file.endsWith('.wav') ? 'wav' : 'mpeg'};base64,${readFileSync(file).toString('base64')}`;

// 目前選用的直接拿遊戲裡的成品和登記。
const clips = {};
const record = JSON.parse(readFileSync(join(root, 'art/audio/record.json'), 'utf8'));
for (const key of Object.keys(record.outputs)) {
  const { files, sound } = JSON.parse(readFileSync(join(root, 'src/assets/audio', key, 'asset.json'), 'utf8'));
  const { gainDb, loop, loopStart, loopEnd } = sound;
  clips[key] = { url: data(join(root, 'src/assets/audio', key, files.full.file)), gainDb, loop, loopStart, loopEnd };
}

// 另一種風格只放在試聽頁，壓得小一點。
const alternatives = [
  { key: 'title-alt', refs: [['fantasy-orchestral-theme', 'FantasyOrchestralTheme_1.mp3']], cut: [.35, 189] },
  { key: 'port-alt', refs: [['ocean-music-pack', '02_seaside_village.wav']] },
  { key: 'battle-alt', refs: [['ocean-music-pack', '07_ready_cannons_and_fire.wav']] },
  { key: 'battle-phase4-alt', refs: [['ocean-music-pack', '06_the_kraken_intro.wav'], ['ocean-music-pack', '06_the_kraken_loop.wav']] },
];
const reader = createReader(sourceDir());
try {
  for (const { key, refs, cut } of alternatives) {
    const parts = refs.map(ref => reader.read(ref, 2));
    let tracks = [0, 1].map(c => {
      const all = new Float32Array(parts.reduce((sum, part) => sum + part[c].length, 0));
      parts.reduce((at, part) => { all.set(part[c], at); return at + part[c].length; }, 0);
      return all;
    });
    if (cut) tracks = tracks.map(t => t.slice(Math.round(cut[0] * SR), Math.round(cut[1] * SR)));
    const from = parts.length > 1 ? parts[0][0].length / SR : 0, to = tracks[0].length / SR, file = join(reader.temp, key + '.mp3');
    write(loopable(tracks, from, to), file, ['-c:a', 'libmp3lame', '-b:a', '64k']);
    const at = v => (Math.round(v * SR) + Math.round(.25 * SR)) / SR;
    clips['music-' + key] = { url: data(file), gainDb: -18 - lufs(file).integrated, loop: true, loopStart: at(from), loopEnd: at(to) };
  }
} finally { reader.close(); }

const [bundle] = await build({ configFile: false, root, logLevel: 'error',
  build: { write: false, lib: { entry: join(root, 'art/audio/preview-page.ts'), formats: ['iife'], name: 'Preview' } } });
const code = bundle.output[0].code;

const scenes = [
  ['標題', 'title', 'Exploring the Ocean（海上啟航）', 'title-alt', 'Fantasy Orchestral（管弦、慢熱）'],
  ['港口', 'port', 'Quaint Town（輕快小鎮）', 'port-alt', 'Seaside Village（海邊管弦）'],
  ['一般戰鬥', 'battle', 'JRPG Epic Rock Battle（日式搖滾）', 'battle-alt', 'Ready Cannons and Fire（海戰管弦）'],
  ['第四階', 'battle-phase4', 'Boss Battle Theme（搖滾管弦）', 'battle-phase4-alt', 'The Kraken（海怪管弦）'],
  ['勝利', 'victory', 'Victory Fanfare Short'],
];
const sounds = [['select', '選牌'], ['match', '配對'], ['slash', '揮劍'], ['guard', '守住'], ['hurt', '受傷'], ['skill', '技能'],
  ['ward', '潮汐護符'], ['aid', '援護'], ['phase', '首領換階'], ['forge', '鍛造'], ['button', '按鈕']];
const music = (name, label, tag) => `<button data-music="${name}" aria-pressed="false"><small>${tag}</small>${label}</button>`;

const html = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>聲音試聽</title>
<style>
  :root { color-scheme: dark; font-family: system-ui, sans-serif; }
  body { margin: 0 auto; max-width: 720px; padding: 12px 16px 96px; background: #161c46; color: #fff; }
  h1 { font-size: 22px; } h2 { font-size: 17px; margin: 24px 0 8px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  button { min-height: 52px; min-width: 88px; padding: 8px 14px; border: 2px solid #7f8cff; border-radius: 12px; background: #26307a; color: #fff; font: inherit; cursor: pointer; }
  button small { display: block; opacity: .75; font-size: 12px; }
  button[aria-pressed=true] { background: #ffd34d; color: #161c46; border-color: #fff; }
  .row > [data-music] { flex: 1 1 240px; }
  footer { position: fixed; left: 0; right: 0; bottom: 0; padding: 8px 16px; background: #0d1130; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: center; }
  footer label { display: flex; gap: 6px; align-items: center; } footer input { width: 90px; }
</style>
</head>
<body>
<h1>聲音試聽</h1>
<p>點任何按鈕就開始出聲。手機請關掉靜音模式。第一下音效可能還在載入，再點一次即可。</p>
${scenes.map(([scene, name, label, alt, altLabel]) => `<h2>${scene}</h2>
<div class="row">${music(name, label, '目前選用')}${alt ? music(alt, altLabel, '另一種風格') : ''}</div>`).join('\n')}
<p class="row">${music('', '停止音樂', '')}</p>
<h2>音效</h2>
<div class="row">${sounds.map(([name, label]) => `<button data-sound="${name}">${label}</button>`).join('')}</div>
<h2>連數</h2>
<div class="row"><button id="combo">連放 1 到 8 連</button>${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<button data-sound="match" data-chain="${n}">${n} 連</button>`).join('')}</div>
<footer>
  <span id="now" role="status">尚未播放</span>
  <label>音樂<input type="range" min="0" max="1" step="0.05" data-volume="music"></label>
  <label>音效<input type="range" min="0" max="1" step="0.05" data-volume="sfx"></label>
  <button id="mute">靜音</button>
</footer>
<script>const clips = ${JSON.stringify(clips)};</script>
<script>${code.replaceAll('</script', '<\\/script')}</script>
</body>
</html>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, (statSync(out).size / 1024 / 1024).toFixed(2), 'MB');
