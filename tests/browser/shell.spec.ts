import { expectTidy } from './shell-audit';
import { arrived, expect, stats, test } from './shell-site';

const phone = (project: string) => project === '橫向觸控模擬';
type App = { starshore: { nav: { path: string[] }; stage: { hold(why: string): void }; rebuild(): Promise<{ textures: number; geometries: number }> } };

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
  await expect(page.getByRole('button')).toHaveText(['設定', '進度轉移', '製作名單', '開始冒險']);
  await expectTidy(page);
});

test('走到港口不重新載入頁面，返回一層一層回去，在標題返回也不離開', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  await page.evaluate(() => Object.assign(window, { sameCanvas: document.querySelector('canvas') }));
  const same = () => page.evaluate(() => (window as unknown as { sameCanvas: Element }).sameCanvas === document.querySelector('canvas') && document.querySelectorAll('canvas').length === 1);
  const before = await stats(page);
  await page.getByRole('button', { name: '開始冒險' }).click();
  await arrived(page, 'port');
  expect(await same()).toBe(true);
  expect((await stats(page)).textures).toBe(before.textures - 1);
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
  // 最底層再按兩次返回，還在遊戲裡，也還能操作
  for (let i = 0; i < 2; i++) { await page.evaluate(() => history.back()); await page.waitForTimeout(200); }
  expect(await same()).toBe(true);
  expect(await page.evaluate(() => document.documentElement.dataset.screen)).toBe('title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await arrived(page, 'port');
});

test('標題的三個面板都能開關', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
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
  await page.getByRole('button', { name: '開始冒險' }).click();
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
  await page.getByRole('button', { name: '開始冒險' }).tap();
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
