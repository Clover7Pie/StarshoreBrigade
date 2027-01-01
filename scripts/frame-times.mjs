// 量每個場景和每隻首領的每格時間，印成表格。只給開發時比較用，不影響建置和發布。
//
// 用法：npx vite build 之後，node scripts/frame-times.mjs [輸出檔.md] [只量哪幾個，例如 港口,crab,dragon]
//   環境變數 SLOW=4（CPU 降速幾倍）、SOFT=1（不用顯示卡，全部用軟體畫）、SECONDS=4（每段量幾秒）
//
// 這是無頭瀏覽器在電腦上跑的數字，降速只降主執行緒，顯示卡和記憶體都不像手機。只能拿來互相比較，不能代表手機。
import { appendFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const [out, only] = process.argv.slice(2), slow = Number(process.env.SLOW ?? 4), seconds = Number(process.env.SECONDS ?? 4), soft = !!process.env.SOFT;
const bosses = { crab: '巨蟹', stone: '玄龜', forest: '巨鹿', lava: '炎蜥', frost: '九尾狐', sand: '帝蠍', thunder: '天鵬', silk: '蛛后', dragon: '白龍', eclipse: '魔狼' };
const ids = Object.keys(bosses), everyone = ['chidori', 'homura', 'yukino', 'yozuki'];
const places = [['標題'], ['港口'], ['地圖', /公會/, 'map'], ['工坊', /工坊/, 'forge'], ['編成', null, 'formation'], ['圖鑑', /圖鑑館/, 'codex'], ['劇情', null, 'story']];
const wanted = name => !only || only.split(',').includes(name);
const print = text => { console.log(text); if (out) appendFileSync(out, text + '\n'); };

const server = await preview({ configFile: false, build: { outDir: 'dist' }, preview: { host: '127.0.0.1', port: 0 } }), site = server.resolvedUrls.local[0] + '?debug';
const gpu = process.platform === 'win32' && !soft ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args: gpu });
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.addInitScript(save => { if (location.protocol !== 'about:' && !localStorage.getItem('starshore.hunt.port.26')) localStorage.setItem('starshore.hunt.port.26', save); }, JSON.stringify({
    version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, ...Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1 }])),
    story: ['prologue', 'ending', ...ids.flatMap(id => ['before:' + id, 'after:' + id])], hints: ids.map(id => 'map:lit:' + id) }));
  const arrived = id => page.waitForFunction(id => document.documentElement.dataset.screen === id, id, { timeout: 90_000 });
  const throttle = rate => cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find(one => one.name === 'TaskDuration').value;
  async function measure(name, part) {
    await page.evaluate(() => { starshore.stage.quality = 'high'; });
    // 剛進畫面還在載入和編譯，先全速跑一陣子再降速，量的才是穩定之後的樣子。
    await page.waitForTimeout(3000); await throttle(slow); await page.waitForTimeout(1500);
    const before = await busy();
    const gaps = await page.evaluate(ms => new Promise(done => {
      const list = []; let last = 0, start = 0;
      requestAnimationFrame(function frame(now) { if (last) list.push(now - last); last = now; start ||= now; if (now - start < ms) requestAnimationFrame(frame); else done(list); });
    }), seconds * 1000);
    const work = (await busy() - before) * 1000 / gaps.length, sorted = gaps.toSorted((a, b) => a - b), at = part => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))].toFixed(1);
    const { calls, textures, level } = await page.evaluate(() => starshore.stage.stats());
    await throttle(1);
    print(`| ${name} | ${part} | ${at(.5)} | ${at(.95)} | ${sorted.at(-1).toFixed(0)} | ${work.toFixed(1)} | ${calls} | ${textures} | ${level} |`);
  }
  await page.goto(site); await arrived('title');
  const card = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER); });
  print(`\n畫圖：${card}　｜　844×390、像素比 2　｜　CPU 降速 ${slow} 倍　｜　每段 ${seconds} 秒　｜　單位毫秒\n`);
  print('| 場景 | 狀況 | 中位數 | 95% | 最慢 | 每格主執行緒 | 繪製次數 | 貼圖 | 畫質 |\n|---|---|---|---|---|---|---|---|---|');
  const port = async () => { await page.goto(site); await arrived('title'); await page.locator('.title-start').click(); await arrived('port'); await page.waitForSelector('.port[data-mode=idle][data-crew=ready]'); };
  for (const [name, door, screen] of places) {
    if (!wanted(name)) continue;
    if (name === '標題') { await page.goto(site); await arrived('title'); } else await port();
    if (screen === 'story') { await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /圖鑑館/ }).click(); await arrived('codex'); await page.getByRole('button', { name: '劇情回顧' }).click(); await page.locator('.codex-card[data-tale="after-crab"]').click(); } else if (door) await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: door }).click();
    else if (screen) await page.getByRole('button', { name: /^編成/ }).click();
    if (screen) await arrived(screen);
    await measure(name, '靜置');
  }
  for (const id of ids) {
    if (!wanted(id)) continue;
    await page.goto(`${site}&battle=${id}&seed=7`); await arrived('battle');
    await page.mouse.click(300, 60); await page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
    await measure(bosses[id], '等玩家');
    await page.evaluate(() => { const { session } = battle; session.command({ kind: 'delegate', seat: 0 }); });
    await measure(bosses[id], '自動打');
  }
} finally { await browser.close(); await server.close(); }
