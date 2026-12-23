// 各代舊存檔樣本的錄製程式：開啟當年發布的網頁，照按鈕操作，再原樣抄下它寫進瀏覽器的內容。
// 樣本已隨專案保存，平常不需重錄，也不要為了配合新程式而修改。
//
// 用法：node tests/fixtures/saves/record.mjs <各版網頁所在資料夾>
//   20       第 20 版原型單檔（.preview/20-港口公會（討伐與外觀鍛造）.html），改名為 20/index.html
//   16fed6e  第 21 版，只有外觀劍；用 git archive 取出這個發布提交
//   a6d14d7  第 21 版，加上道場技能
//   c93284b  第 21 版，加上四位角色與席位
//   4cd1492  第 25 版，含道場技能與進度轉移
//   head     第 25 版，票 18 開工時的 anime-overhaul 建置結果
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const builds = resolve(process.argv[2] ?? '');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const body = await readFile(join(builds, path.endsWith('/') ? path + 'index.html' : path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch();

async function record(name, build, play) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', error => { throw error; });
  await page.goto(`http://127.0.0.1:${server.address().port}/${build}/`);
  const go = (action, more = '') => page.locator(`button[data-go="${action}"]${more}`).first().click();
  // 討伐由戰鬥頁回報結果。這裡代替戰鬥頁送出相同訊息，寫入存檔的仍是當年的港口程式。
  async function hunt(boss, { events = [{ won: true, paid: 3 }], prepare } = {}) {
    await page.locator('#quests').click();
    await go('boss', `[data-kind="${boss}"]`);
    await go('start');
    const element = page.locator('#field iframe');
    // 第 20 版沒有 data-options，選項直接寫在內嵌頁面裡。
    const options = new URLSearchParams(await element.getAttribute('data-options') ??
      (await element.getAttribute('srcdoc')).match(/id=[\d-]+&boss=[\w=&]*/)[0]);
    const frame = await (await element.elementHandle()).contentFrame();
    await frame.waitForLoadState();
    if (prepare) await prepare(page.frameLocator('#field iframe'));
    for (const [i, event] of events.entries()) {
      await frame.evaluate(message => parent.postMessage(message, '*'), {
        id: options.get('id'), boss, event: i === events.length - 1 ? 'finish' : 'progress',
        won: false, paid: 0, skip: false, wave: 6, peak: 5, flawless: false, dead: false,
        manual: options.get('manual') ?? '', sound: options.get('mute') !== '1',
        rows: [], life: 0, total: 0, teamHit: 0, ...event,
      });
    }
    await page.locator('#port').waitFor();
  }
  const forge = async boss => {
    await page.locator('#forge').click();
    await go('preview', `[data-kind="${boss}"]`);
    await go('make');
    await page.locator('#quests').click();
  };
  const seat = async (index, hero) => {
    await go('seat', `[data-seat="${index}"]`);
    if (hero) await go('choose', `[data-hero="${hero}"]`);
  };
  let transfer;
  const keep = file => { transfer = file; };
  await play({ page, go, hunt, forge, seat, keep });
  const storage = await page.evaluate(() => Object.fromEntries(
    Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])));
  await writeFile(join(import.meta.dirname, name + '.json'), JSON.stringify(storage, null, 2) + '\n');
  if (transfer) await writeFile(join(import.meta.dirname, name + '.transfer.json'), transfer);
  await page.close();
  console.log(name, Object.keys(storage).join(' '));
}

// 前兩代的共同經歷：巨蟹三勝並鍛劍、白龍打輸但帶回素材。
async function early({ page, go, hunt, forge }) {
  await go('team', '[data-n="4"]');
  await go('partner');
  await hunt('crab', { events: [{ paid: 1, peak: 7 }, { won: true, paid: 3, peak: 9, wave: 5, skip: true }] });
  await hunt('crab');
  await hunt('crab', { events: [{ won: true, paid: 3, sound: false }] });
  await forge('crab');
  await hunt('dragon', { events: [{ paid: 2, peak: 6, wave: 4, dead: true }] });
  await page.locator('#quests').click();
}

// 第 25 版的完整經歷。四席各有劍和被動，編成與兩組預設都含重複角色。
async function veteran({ page, go, hunt, forge, seat, keep }) {
  const equip = async (index, weapon, passive) => {
    await seat(index);
    await page.locator('#forge').click();
    await go('preview', `[data-kind="${weapon}"]`);
    const wear = page.locator('button[data-go="wear"]');
    if (await wear.count()) await wear.click();
    await page.locator('#quests').click();
    if (!passive) return;
    await page.locator('#passiveSlot').click();
    await page.locator(`#passivePicker button[value="${passive}"]`).click();
  };
  const preset = async (slot, name) => {
    await page.locator('#teamPresets').click();
    const form = page.locator(`#teamPresetsDialog form[data-preset="${slot}"]`);
    await form.locator('input').fill(name);
    await form.locator('button[type=submit]').click();
    await page.locator('#teamPresetsDialog [data-close]').click();
  };
  const settings = async battle => {
    await battle.locator('#skipCast').click();
    await battle.locator('#book').click();
    await battle.locator('#effects').selectOption('fast');
    await battle.locator('#autoFollow').click();
  };
  await go('team', '[data-n="4"]');
  await hunt('crab', { prepare: settings, events: [{ paid: 1 }, { won: true, paid: 3, flawless: true, wave: 5, peak: 11 }] });
  await hunt('crab', { events: [{ won: true, paid: 3, skip: true, wave: 4 }] });
  await hunt('crab');
  for (let i = 0; i < 4; i++) await hunt('dragon', { events: [{ won: true, paid: 3, wave: 7 - i, peak: 4 + i, flawless: i > 1 }] });
  await hunt('stone');
  await hunt('lava', { events: [{ won: true, paid: 3, wave: 8 }] });
  await hunt('eclipse', { events: [{ paid: 1, peak: 3, dead: true }] });
  // 出發後空手而回，只留下曾經遭遇的紀錄。
  await hunt('thunder', { events: [{ peak: 0, wave: 1 }] });
  for (const id of ['crab', 'dragon', 'lava']) await forge(id);
  await seat(0, 'yozuki');
  await equip(0, 'dragon', 'dragon');
  await seat(1, 'yukino');
  await equip(1, 'crab', 'crab');
  await page.locator('#cpuStyle').selectOption('guard');
  await seat(2, 'homura');
  await equip(2, 'lava');
  await go('driver');
  await preset(2, '四人齊全');
  await seat(1, 'yozuki');
  await seat(3, 'yozuki');
  await page.locator('#cpuStyle').selectOption('assault');
  await preset(3, '三位夜月');
  await seat(2, 'chidori');
  await go('team', '[data-n="3"]');
  await seat(1, 'chidori');
  await go('boss', '[data-kind="lava"]');
  await go('map');
  await page.locator('#codex').click();
  await page.locator('#saveTransfer').click();
  const download = page.waitForEvent('download');
  await page.locator('#transferExport').click();
  keep(await readFile(await (await download).path(), 'utf8'));
}

try {
  await record('v20', '20', early);
  await record('v21-sword', '16fed6e', early);
  await record('v21-skill', 'a6d14d7', async play => {
    await early(play);
    await play.go('school');
    await play.go('lesson', '[data-skill="frost"]');
    await play.go('learn');
  });
  await record('v21-party', 'c93284b', async play => {
    await early(play);
    await play.seat(0, 'yozuki');
    await play.seat(2, 'yozuki');
    await play.seat(3, 'homura');
    await play.go('team', '[data-n="3"]');
  });
  await record('v25-skill', '4cd1492', veteran);
  await record('v25', 'head', veteran);
} finally {
  await browser.close();
  server.close();
}
