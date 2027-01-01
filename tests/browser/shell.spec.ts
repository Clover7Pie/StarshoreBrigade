import { bossIds } from '../../src/hunt/roster';
import { auditContrast, auditScreen } from '../../src/game/ui/audit';
import { startButton, whole } from './player';
import { expectReadable, expectTidy } from './shell-audit';
import { arrived, expect, settled, stats, test } from './shell-site';

const phone = (project: string) => project === '橫向觸控模擬';
type App = { starshore: { nav: { path: string[] }; stage: { hold(why: string): void }; rebuild(): Promise<{ textures: number; geometries: number }> } };

// 雲端用軟體繪圖，一格可能要零點幾秒，時間放寬；測試只等狀態，不等秒數。
test.describe.configure({ timeout: 120_000 });
test.beforeEach(({ page }) => settled(page));

test('載入有進度，標題只有一個主要按鈕，下載量在 4 MB 內', async ({ page, site }, info) => {
  await page.addInitScript(() => {
    const seen: number[] = Object.assign(window, { seen: [] as number[] }).seen;
    new MutationObserver(() => {
      const value = Number(document.querySelector('#loading')?.getAttribute('aria-valuenow'));
      if (value > (seen.at(-1) ?? 0)) seen.push(value);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-valuenow'] });
  });
  const sizes: number[] = [], names: string[] = [];
  page.on('response', async response => { names.push(response.url()); sizes.push((await response.body().catch(() => Buffer.alloc(0))).length); });
  await page.goto(site);
  await arrived(page, 'title');
  await expect(page.locator('#loading')).toBeHidden();
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(3);
  expect(seen.at(-1)).toBe(100);
  expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(4 * 1024 * 1024);
  expect(names.some(name => /\/full-[\w-]+\.webp/.test(name))).toBe(!phone(info.project.name));
  expect(names.some(name => /\/small-[\w-]+\.webp/.test(name))).toBe(phone(info.project.name));

  await expect(page.getByRole('heading', { name: '星岸破魔團' })).toBeVisible();
  await expect(page.locator('.go:visible')).toHaveCount(1);
  await expect(page.getByRole('button')).toHaveText(['設定', '進度轉移', '製作名單', '', '繼續冒險']);
  await expectTidy(page);
});

const beaten = (...ids: string[]) => Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1 }]));
for (const [who, save, name, where] of [
  ['新玩家', null, '開始冒險', null],
  ['打完教學戰', { scene: 'port', story: ['prologue', 'before:crab'] }, '繼續冒險', '第一章　潮甲巨蟹'],
  ['打贏最後一戰、結局還沒演', { scene: 'port', story: ['prologue'], pending: ['ending'], ...beaten(...bossIds) }, '繼續冒險', '第三章　蝕日魔狼'],
  ['打完結局', { scene: 'port', story: ['prologue'], ...beaten(...bossIds) }, '繼續冒險', '自由討伐'],
] as const) test(`標題的主按鈕：${who}`, async ({ page, site }) => {
  // beforeEach 放的是打完教學戰的存檔，這裡蓋掉。
  await page.addInitScript(([key, text]) => { if (text) localStorage.setItem(key!, text); else localStorage.removeItem(key!); }, ['starshore.hunt.port.26', save && whole({ team: 2, maxTeam: 4, ...save })]);
  await page.goto(site);
  await arrived(page, 'title');
  await expect(startButton(page)).toHaveText(name);
  if (where) { await expect(page.locator('.title-where')).toHaveText(where); await expect(startButton(page)).toHaveAccessibleDescription(where); } else await expect(page.locator('.title-where')).toHaveCount(0);
  for (const [width, height] of [[667, 375], [844, 390], [568, 320]] as const) { await page.setViewportSize({ width, height }); await expectTidy(page); }
  await expectReadable(page);
});

test('走到港口不重新載入頁面，返回一層一層回去，在標題返回也不離開', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  await page.evaluate(() => Object.assign(window, { sameCanvas: document.querySelector('canvas') }));
  const same = () => page.evaluate(() => (window as unknown as { sameCanvas: Element }).sameCanvas === document.querySelector('canvas') && document.querySelectorAll('canvas').length === 1);
  const before = await stats(page);
  await startButton(page).click();
  await arrived(page, 'port');
  expect(await same()).toBe(true);
  await expect(page.locator('.screen')).toHaveCount(1);
  await expectTidy(page);

  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await expect(page.getByRole('dialog', { name: '設定' })).toBeVisible();
  await page.goBack();
  await arrived(page, 'port');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goBack();
  await arrived(page, 'title');
  // 港口的人物和小圖都要收乾淨，回到標題原本的數量。
  await expect.poll(async () => (await stats(page)).textures).toBe(before.textures);
  // 最底層再按兩次返回，還在遊戲裡，也還能操作
  for (let i = 0; i < 2; i++) { await page.evaluate(() => history.back()); await page.waitForTimeout(200); }
  expect(await same()).toBe(true);
  expect(await page.evaluate(() => document.documentElement.dataset.screen)).toBe('title');
  await startButton(page).click();
  await arrived(page, 'port');
});

test('音樂等第一次點擊才開始，換到港口就換曲；製作名單有完整署名', async ({ page, site }) => {
  const sound = () => page.evaluate(() => (window as unknown as { audio: { status(): { context: string | null; music: string | null; wanted: string | null } } }).audio.status());
  await page.goto(site);
  await arrived(page, 'title');
  expect(await sound()).toMatchObject({ context: null, wanted: 'music-title' });
  await page.getByRole('button', { name: '製作名單' }).click();
  await arrived(page, 'credits');
  await expect.poll(sound, { timeout: 15_000 }).toMatchObject({ context: 'running', music: 'music-ending' });
  const row = page.locator('.credits dd', { hasText: 'Exploring the Ocean' });
  await expect(row).toContainText('Leonardo Paz');
  await expect(row).toContainText('CC BY 4.0');
  await expect(row).toContainText('經剪輯、轉檔');
  await expect(row.getByRole('link', { name: '授權條款' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  await expect(row.getByRole('link', { name: '作品頁' })).toHaveAttribute('href', 'https://opengameart.org/content/ocean-music-pack');
  await page.getByRole('button', { name: '關閉' }).click();
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await expect.poll(sound, { timeout: 15_000 }).toMatchObject({ music: 'music-port' });
});

test('標題的三個面板都能開關', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  // 面板和 3D 無關，停下繪圖讓慢的機器也很快跑完
  await page.evaluate(() => (window as unknown as App).starshore.stage.hold('test'));
  for (const [name, id] of [['設定', 'settings'], ['進度轉移', 'transfer'], ['製作名單', 'credits']] as const) {
    await page.getByRole('button', { name }).click();
    await arrived(page, id);
    await expectTidy(page);
    if (id === 'transfer') await page.keyboard.press('Escape');
    else await page.getByRole('button', { name: '關閉' }).click();
    await arrived(page, 'title');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('直拿時提示轉橫並暫停，轉回來接著玩', async ({ page, site }, info) => {
  test.skip(!phone(info.project.name), '只有手機需要轉橫');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // 真的進了全螢幕就不能改視窗大小，這裡先關掉。
  await page.addInitScript(() => Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined }));
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('alertdialog', { name: '請把手機轉橫' })).toContainText('自動旋轉');
  await expectTidy(page);
  expect((await stats(page)).paused).toBe(true);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#rotate')).toBeHidden();
  await arrived(page, 'port');
  expect((await stats(page)).paused).toBe(false);
  await expectTidy(page);
});

for (const [name, setup, calls] of [
  ['支援時進全螢幕並鎖橫向', 'ok', ['full', 'lock landscape']],
  ['拒絕時照常開始', 'reject', ['full']],
  ['沒有這些功能時照常開始', 'missing', []],
] as const) test(`按開始：${name}`, async ({ page, site }, info) => {
  test.skip(!phone(info.project.name), '只有觸控裝置會進全螢幕');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(setup => {
    const log: string[] = Object.assign(window, { calls: [] as string[] }).calls, fail = () => Promise.reject(new TypeError('不允許'));
    const define = (target: object, key: string, value: unknown) => Object.defineProperty(target, key, { configurable: true, value });
    define(Element.prototype, 'requestFullscreen', setup === 'missing' ? undefined : () => { log.push('full'); return setup === 'ok' ? Promise.resolve() : fail(); });
    define(ScreenOrientation.prototype, 'lock', setup === 'missing' ? undefined : (to: string) => { log.push('lock ' + to); return Promise.resolve(); });
  }, setup);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).tap();
  await arrived(page, 'port');
  expect(await page.evaluate(() => (window as unknown as { calls: string[] }).calls)).toEqual(calls);
});

test('切到背景停止繪圖，回來接著走', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  const hide = (hidden: boolean) => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await hide(true);
  const stopped = await stats(page);
  expect(stopped.paused).toBe(true);
  await page.waitForTimeout(400);
  expect((await stats(page)).time).toBe(stopped.time);
  await hide(false);
  await expect.poll(async () => (await stats(page)).time).toBeGreaterThan(stopped.time);
  expect((await stats(page)).time - stopped.time).toBeLessThan(3);
});

test('來回換場景不累積，離開場景貼圖全部釋放', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site);
  await arrived(page, 'title');
  const first = await stats(page);
  for (let i = 0; i < 5; i++) {
    await page.locator('.title-start').click();
    await arrived(page, 'port');
    await page.goBack();
    await arrived(page, 'title');
  }
  // 立繪要等下一格才送進顯示卡，所以用等的。
  await expect.poll(async () => { const { textures, geometries } = await stats(page); return [textures, geometries]; }).toEqual([first.textures, first.geometries]);
  const empty = await page.evaluate(() => (window as unknown as App).starshore.rebuild());
  expect([empty.textures, empty.geometries]).toEqual([0, 0]);
  await arrived(page, 'title');
  await expect.poll(async () => (await stats(page)).textures).toBe(first.textures);
});

test('不支援 3D 時說明原因和建議', async ({ page, site }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto(site);
  await expect(page.getByRole('alert')).toContainText('WebGL 2');
  await expect(page.getByRole('alert').getByRole('listitem')).toHaveCount(3);
  await expect(page.locator('#loading')).toBeHidden();
  await expectTidy(page);
});

test('素材載入失敗可以重試', async ({ page, site }) => {
  let broken = true;
  await page.route(/\.webp$/, route => broken ? route.abort() : route.continue());
  await page.goto(site);
  const retry = page.getByRole('button', { name: '再試一次' });
  await expect(retry).toBeVisible();
  await expectTidy(page);
  broken = false;
  await retry.click();
  await arrived(page, 'title');
});

test('走回標題時斷線，重試或改回港口都能繼續玩', async ({ page, site }) => {
  // 圖片會留在瀏覽器的記憶體裡，攔網路攔不到，改成讓圖片網址失效。
  await page.addInitScript(() => {
    const { set, get } = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
    Object.defineProperty(HTMLImageElement.prototype, 'src', { get, set(url: string) { set!.call(this, 'offline' in window ? url + '.missing' : url); } });
  });
  const network = (on: boolean) => page.evaluate(on => { if (on) delete (window as { offline?: true }).offline; else Object.assign(window, { offline: true }); }, on);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  const retry = page.getByRole('button', { name: '再試一次' }), loading = page.locator('#loading');

  await network(false);
  await page.goBack();
  await expect(retry).toBeVisible();
  // 沒有重試，直接用瀏覽器的下一頁回到港口
  await page.goForward();
  await arrived(page, 'port');
  await expect(loading).toBeHidden();
  await expect(page.locator('.screen[data-state=shown]')).toHaveCount(1);
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await page.goBack();
  await arrived(page, 'port');

  await page.goBack();
  await expect(retry).toBeVisible();
  await network(true);
  await retry.click();
  await arrived(page, 'title');
  await expect(loading).toBeHidden();
  await expect(page.locator('.screen')).toHaveCount(1);
  await expectTidy(page);
});

test('場景程式沒載到時，重試會重新整理再載入', async ({ page, site }) => {
  let broken = true;
  await page.route(/\/set-[\w-]+\.js$/, route => broken ? route.abort() : route.continue());
  await page.goto(site);
  const retry = page.getByRole('button', { name: '再試一次' });
  await expect(retry).toBeVisible();
  broken = false;
  await retry.click();
  await arrived(page, 'title');
});

test('顯示卡資源被收回又還回來，影子重畫、畫面繼續動', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  const drawn = await page.evaluate(async () => {
    const { stage } = (window as unknown as { starshore: { stage: { set: { body: { enter(renderer: unknown): void } } } } }).starshore;
    const { body } = stage.set, enter = body.enter, canvas = document.querySelector('canvas')!;
    let count = 0;
    body.enter = renderer => { count++; enter(renderer); };
    const tool = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    const heard = (name: string) => new Promise(done => canvas.addEventListener(name, done, { once: true }));
    const lost = heard('webglcontextlost');
    tool.loseContext(); await lost;
    await new Promise(done => setTimeout(done, 50));
    const back = heard('webglcontextrestored');
    tool.restoreContext(); await back;
    return count;
  });
  expect(drawn).toBe(1);
  const { time, paused } = await stats(page);
  expect(paused).toBe(false);
  await expect.poll(async () => (await stats(page)).time).toBeGreaterThan(time);
});

test('很窄的手機上按鈕不互相蓋住', async ({ page, site }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(site);
  await arrived(page, 'title');
  await expectTidy(page);
});

test('畫面檢查抓得到太小、超出和被蓋住的東西', async ({ page }) => {
  await page.setContent(`<style>* { margin: 0 } body > * { position: fixed; width: 60px; height: 60px; font-size: 16px }</style>
    <button style="left:0;top:0;width:30px">小鈕</button><button style="right:-20px;top:0">外面</button>
    <button style="left:200px;top:0;width:100px">底下</button><div style="left:260px;top:0;background:red">上面</div>
    <p style="left:0;top:100px;font-size:10px">小字</p><p style="left:0;top:200px;scale:.5;font-size:20px">縮小</p>
    <button style="left:0;top:260px" inert>不算</button>`);
  const found = (await page.evaluate(auditScreen, {})).join('\n');
  for (const problem of [/「小鈕」只有 30/, /「外面」超出/, /「底下」被「上面」蓋住/, /「小字」只有 10/, /「縮小」只有 10/]) expect(found).toMatch(problem);
  expect(found).not.toContain('不算');
});

test('對比檢查抓得到太淡的字和直接壓在場景上的字', async ({ page }) => {
  await page.setContent(`<div id="ui" style="font:700 14px sans-serif"><p style="color:#999;background:#fff">太淡</p><p style="color:#fff">沒底</p>
    <p style="color:#fff;-webkit-text-stroke:3px #161c46">描邊</p><p style="color:#161c46;background:linear-gradient(#fff9e8,#f1dfb8)">清楚</p></div>`);
  const found = (await page.evaluate(auditContrast, {})).join('\n');
  expect(found).toMatch(/「太淡」對比只有 2\.8/);
  expect(found).toContain('「沒底」直接壓在場景上');
  expect(found).not.toMatch(/描邊」|清楚」/);
});

test('標題、港口、設定、編成的字都看得清楚', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site);
  await arrived(page, 'title');
  await expectReadable(page);
  const open = (id: string) => page.evaluate(id => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open(id), id);
  await startButton(page).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle');
  // 驚嘆號晚一點才貼上，等它出現再量
  await expect(page.locator('.port-new').first()).toBeVisible();
  await expectReadable(page);
  await open('settings');
  await arrived(page, 'settings');
  for (const tab of await page.getByRole('tab').all()) { await tab.click(); await expectReadable(page); }
  await page.goBack();
  await arrived(page, 'port');
  await open('formation');
  await arrived(page, 'formation');
  for (const tab of await page.locator('.fm-tabs button').all()) { await tab.click(); await expectReadable(page); }
});
