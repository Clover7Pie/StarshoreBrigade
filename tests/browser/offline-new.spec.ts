import type { Page } from '@playwright/test';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { type BattleWindow, canPick } from './battle-hand';
import { arrived, downloaded, expect, go, missing, ready, settled, test } from './offline-new-site';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';

test.describe.configure({ timeout: 150_000, mode: 'parallel' });
const shots = process.env.OFFLINE_SHOTS;
const shot = async (page: Page, name: string, project: string) => { if (shots) await page.waitForTimeout(800); if (shots) await page.screenshot({ path: `${shots}/${name}-${project === '橫向觸控模擬' ? '844' : '1280'}.png` }); };

async function open(page: Page, url: string) {
  await page.goto(url);
  await arrived(page, 'title');
}
/** 出發到打贏結算。血量改低，登場點掉。 */
async function hunt(page: Page) {
  await arrived(page, 'battle');
  await page.evaluate(async () => { const w = window as unknown as BattleWindow; w.battle.rehearse({ boss: 12 }); await w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle;
    session.command({ kind: 'delegate', seat: 0 });
    session.on(() => queueMicrotask(() => { if (session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); }));
  });
  await expect(page.locator('.results.win[data-armed]')).toBeVisible({ timeout: 60_000 });
}

test('下載完斷網、伺服器關掉，重新開頁從標題打到巨蟹結算', async ({ page, context, app }, info) => {
  await settled(page);
  await open(page, app.url);
  await ready(page);
  await expect(page.locator('.off-size')).toContainText('100%');
  await expect(page.locator('.off-parts')).toContainText('第一章首領 3／3');
  await expectTidy(page);
  await shot(page, 'settings-done', info.project.name);
  // 最小的橫向手機：五個分類和「圖解規則」都完整看得到、按得到。
  const full = page.viewportSize()!;
  await page.setViewportSize({ width: 667, height: 375 });
  const dialog = page.getByRole('dialog', { name: '設定' });
  for (const button of [...await dialog.getByRole('tab').all(), dialog.getByRole('button', { name: '圖解規則' })]) {
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.click({ trial: true });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  }
  await expect(dialog.getByRole('tab')).toHaveCount(5);
  await expectTidy(page);
  await shot(page, 'settings-667', info.project.name);
  await page.setViewportSize(full);

  await app.stop();
  await context.setOffline(true);
  const failed: string[] = [];
  page.on('requestfailed', request => failed.push(request.url()));
  await page.reload();
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await hunt(page);
  await shot(page, 'offline-results', info.project.name);
  expect(failed).toEqual([]);
});

test('安裝資訊：名稱、圖示、橫向，瀏覽器認得可以安裝', async ({ page, app }) => {
  await open(page, app.url);
  await downloaded(page);
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href)).json());
  expect(manifest).toMatchObject({ name: '星岸破魔團', orientation: 'landscape', display: 'fullscreen', id: './', start_url: './', scope: './' });
  for (const icon of [...manifest.icons.map((item: { src: string }) => item.src), await page.locator('link[rel=apple-touch-icon]').getAttribute('href')])
    expect((await page.request.get(new URL(icon, app.url).href)).ok()).toBe(true);
  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  // 測試用的無痕情境本來就不能安裝，其餘問題都不該有。
  expect(installabilityErrors.map(error => error.errorId).filter(id => id !== 'in-incognito')).toEqual([]);
  // 範圍是網站根目錄，兩種首頁網址都在裡面。
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration('./'))!.scope)).toBe(new URL('./', app.url).href);
});

test('沒下載完就斷網：首領標示出來、不能出發；連上就恢復', async ({ page, context, app }, info) => {
  await settled(page);
  await open(page, app.url);
  await downloaded(page);
  // 拿掉巨蟹的一張圖，當成還沒下載到。
  await page.evaluate(async () => {
    const worker = (await navigator.serviceWorker.getRegistration('./'))!.active!, channel = new MessageChannel();
    const list = await new Promise<{ files: { url: string; asset?: string }[] }>(done => { channel.port1.onmessage = event => done(event.data); worker.postMessage('manifest', [channel.port2]); });
    await (await caches.open('starshore-offline-files')).delete(new URL(list.files.find(file => file.asset === 'bosses/crab')!.url, location.href).href, { ignoreVary: true });
  });
  await startButton(page).click();
  await arrived(page, 'port');
  await context.setOffline(true);
  await go(page, 'map');
  await arrived(page, 'map');
  const crab = page.locator('.map-node[data-boss=crab]');
  await expect(crab).toContainText('未下載');
  await expect(page.locator('.map-depart')).toBeDisabled();
  await expect(page.locator('.map-missing')).toContainText('連上網路');
  await shot(page, 'map-missing', info.project.name);

  await page.goBack();
  await arrived(page, 'port');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await expect(page.getByRole('alertdialog', { name: '還沒下載完' })).toBeVisible({ timeout: 15_000 });
  await shot(page, 'why', info.project.name);
  await page.getByRole('button', { name: '知道了' }).click();
  await arrived(page, 'port');
  await expect(page.getByRole('button', { name: /^出發討伐/ })).toBeVisible();

  await context.setOffline(false);
  await go(page, 'map');
  await arrived(page, 'map');
  await expect(crab).not.toContainText('未下載');
  await expect(page.locator('.map-depart')).toBeEnabled();
});

/** 假裝伺服器換了一版：入口頁和清單版本都不同。 */
async function release(dir: string) {
  const page = (await readFile(join(dir, 'index.html'), 'utf8')).replace('<head>', '<head>\n  <meta name="edition" content="2">');
  await writeFile(join(dir, 'index.html'), page);
  const worker = await readFile(join(dir, 'sw.js'), 'utf8'), line = worker.slice(0, worker.indexOf('\n'));
  const build = JSON.parse(line.slice('const BUILD = '.length, -1));
  build.version += '2';
  Object.assign(build.shell[0], { bytes: Buffer.byteLength(page), sha: createHash('sha256').update(page).digest('hex') });
  await writeFile(join(dir, 'sw.js'), `const BUILD = ${JSON.stringify(build)};${worker.slice(line.length)}`);
}
const check = (page: Page) => page.evaluate(async () => {
  const registration = (await navigator.serviceWorker.getRegistration('./'))!;
  await registration.update();
});
const waiting = (page: Page) => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration('./'))?.waiting);
const edition = (page: Page) => page.locator('meta[name=edition]');

test('新版下載好只在標題和港口提示，按了才換；舊分頁照常能用', async ({ page, context, app }, info) => {
  await settled(page);
  await open(page, app.url);
  await downloaded(page);
  const older = await context.newPage();
  await open(older, app.url);
  await startButton(page).click();
  await arrived(page, 'port');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await arrived(page, 'battle');

  await release(app.dir);
  await check(page);
  await expect.poll(() => waiting(page), { timeout: 30_000 }).toBe(true);
  const prompt = page.locator('.off-update');
  // 給它時間出現：戰鬥中就是不該出現。
  await page.waitForTimeout(1500);
  await expect(prompt).toHaveCount(0);
  await expect(edition(page)).toHaveCount(0);

  await page.goBack();
  await arrived(page, 'port');
  // 剛離開戰鬥，港口會先問要不要接著打。
  await page.getByRole('button', { name: '不打了' }).click();
  await expect(prompt).toBeVisible({ timeout: 30_000 });
  await shot(page, 'update-port', info.project.name);
  await go(page, 'settings');
  await arrived(page, 'settings');
  await expect(prompt).toHaveCount(0);
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
  const before = await page.evaluate(async () => (await (await caches.open('starshore-offline-files')).keys()).length);
  await prompt.getByRole('button', { name: '更新' }).click();
  await expect(edition(page)).toHaveCount(1, { timeout: 30_000 });
  await arrived(page, 'port');
  // 另一個分頁還開著：一個檔案都不刪，它繼續能開新畫面。
  expect(await page.evaluate(async () => (await (await caches.open('starshore-offline-files')).keys()).length)).toBe(before);
  await expect(edition(older)).toHaveCount(0);
  await go(older, 'settings');
  await arrived(older, 'settings');
  // 這個分頁沒按過更新：新版已經被另一個分頁換上，它按「更新」也要真的重新整理。
  await older.keyboard.press('Escape');
  await arrived(older, 'title');
  await older.locator('.off-update').getByRole('button', { name: '更新' }).click();
  await expect(edition(older)).toHaveCount(1, { timeout: 15_000 });
});

/** 首頁的兩種網址。 */
const homes = (url: string) => ['./', './index.html'].map(path => new URL(path + new URL(url).search, url).href);

test('斷網、伺服器關掉後，兩種首頁網址都開得起來、都能打到戰鬥', async ({ page, context, app }) => {
  await settled(page);
  await open(page, app.url);
  await downloaded(page);
  await app.stop();
  await context.setOffline(true);
  for (const url of homes(app.url)) {
    await page.goto('about:blank');
    await open(page, url);
    await toBattle(page);
  }
});

for (const [mine, theirs] of [[0, 1], [1, 0]] as const) {
  const names = ['./', './index.html'];
  test(`另一個分頁用 ${names[theirs]} 開著時，在 ${names[mine]} 連換兩版也不刪它在用的檔案`, async ({ page, context, app }) => {
    const cachedFiles = () => page.evaluate(async () => (await (await caches.open('starshore-offline-files')).keys()).map(request => request.url));
    await settled(page);
    await open(page, homes(app.url)[mine]!);
    await downloaded(page);
    const older = await context.newPage();
    await open(older, homes(app.url)[theirs]!);
    const used = await cachedFiles();
    // 上一版本來就多留一輪，要換兩版才看得出有沒有把另一個分頁的檔案刪掉。
    for (const edition_ of [1, 2]) {
      await rebuild(app.dir);
      await check(page);
      await expect.poll(() => waiting(page), { timeout: 60_000 }).toBe(true);
      await page.locator('.off-update').getByRole('button', { name: '更新' }).click();
      await expect(edition(page)).toHaveCount(edition_, { timeout: 30_000 });
      await arrived(page, 'title');
      await downloaded(page);
    }
    const kept = new Set(await cachedFiles());
    expect(used.filter(url => !kept.has(url))).toEqual([]);
    await go(older, 'settings');
    await arrived(older, 'settings');
  });
}

test('快取壞掉或少了檔案，重新整理就修好', async ({ page, app }) => {
  await settled(page);
  await open(page, app.url);
  await downloaded(page);
  await page.reload();
  await arrived(page, 'title');
  const broken = await page.evaluate(async () => {
    const files = await caches.open('starshore-offline-files'), keys = (await files.keys()).map(request => request.url);
    const entry = document.querySelector<HTMLScriptElement>('script[type=module]')!.src, shared = keys.find(url => /\/assets\/app-[\w-]+\.js$/.test(url))!;
    await files.put(entry, new Response('壞掉', { headers: { 'content-type': 'text/javascript' } }));
    await files.delete(shared, { ignoreVary: true });
    const name = (await caches.keys()).find(name => name.startsWith('starshore-offline-page-'))!;
    await (await caches.open(name)).put(new URL('index.html', location.href).href, new Response('<p>壞掉', { headers: { 'content-type': 'text/html' } }));
    return entry;
  });
  await page.reload();
  await arrived(page, 'title');
  await downloaded(page);
  expect(await page.evaluate(async url => (await (await (await caches.open('starshore-offline-files')).match(url, { ignoreVary: true }))!.text()).length, broken)).toBeGreaterThan(1000);
});

test('省流量模式不自己下載，按了才抓', async ({ page, app }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }));
  await open(page, app.url);
  await go(page, 'settings');
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '離線' }).click();
  await expect(page.locator('.off-state')).toContainText('省流量', { timeout: 30_000 });
  expect((await missing(page))!.length).toBeGreaterThan(50);
  await page.getByRole('button', { name: /現在下載/ }).click();
  await downloaded(page);
  await expect(page.locator('.off-state')).toContainText('下載好了');
});

test('空間不夠時照常能玩，清出空間可以再試', async ({ page, app }, info) => {
  await page.addInitScript(() => {
    const put = Cache.prototype.put;
    Cache.prototype.put = function (this: Cache, ...args) {
      return (window as unknown as { roomy?: boolean }).roomy ? put.apply(this, args) : Promise.reject(new DOMException('滿了', 'QuotaExceededError'));
    };
  });
  await open(page, app.url);
  await go(page, 'settings');
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '離線' }).click();
  await expect(page.locator('.off-state')).toContainText('空間不夠', { timeout: 30_000 });
  await expectTidy(page);
  await shot(page, 'settings-full', info.project.name);
  await page.evaluate(() => { (window as unknown as { roomy: boolean }).roomy = true; });
  await page.getByRole('button', { name: '再試一次' }).click();
  await downloaded(page);
});

// 網頁退出全螢幕後，Chromium 的視窗有時仍是全螢幕，這時無法用 setViewportSize 轉換尺寸。
async function windowed(page: Page) {
  await page.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : undefined);
  const session = await page.context().newCDPSession(page);
  try {
    const { windowId, bounds } = await session.send('Browser.getWindowForTarget');
    if (bounds.windowState !== 'normal') {
      await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
      await expect.poll(async () => (await session.send('Browser.getWindowBounds', { windowId })).bounds.windowState).toBe('normal');
    }
  } finally { await session.detach(); }
}

test.describe('iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', hasTouch: true });
  const guide = (page: Page) => page.getByRole('dialog', { name: '加到主畫面' });

  test('開始前先引導；選瀏覽器後直接開始，不再問', async ({ page, app }, info) => {
    await settled(page);
    await open(page, app.url);
    await shot(page, 'ios-title', info.project.name);
    await startButton(page).click();
    await arrived(page, 'install');
    await expect(guide(page)).toContainText('存檔是分開的');
    await expect(guide(page)).toContainText('可能被清掉');
    await expect(guide(page)).toContainText('先匯出進度');
    await expectTidy(page);
    await shot(page, 'guide', info.project.name);
    await windowed(page);
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 667, height: 375 });
    await expectTidy(page);
    await shot(page, 'guide-667', info.project.name);
    await page.setViewportSize(size);
    await guide(page).getByRole('button', { name: '匯出進度' }).click();
    await arrived(page, 'transfer');
    await page.keyboard.press('Escape');
    await arrived(page, 'install');
    await guide(page).getByRole('button', { name: '先用瀏覽器玩' }).click();
    await arrived(page, 'port');
    await page.reload();
    await arrived(page, 'title');
    await startButton(page).click();
    await arrived(page, 'port');
  });

  test('打贏新首領後在港口提醒備份，可以關掉', async ({ page, app }, info) => {
    await page.addInitScript(text => {
      localStorage.setItem('starshore.install.browser', '1');
      if (!localStorage.getItem('starshore.hunt.port.26')) localStorage.setItem('starshore.hunt.port.26', text);
    }, whole({ team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab', 'after:crab'], crab: { seen: true, wins: 1 } }));
    await open(page, app.url);
    await expect(page.locator('.off-backup')).toHaveCount(0);
    await startButton(page).click();
    await arrived(page, 'port');
    const note = page.locator('.off-backup');
    await expect(note).toBeVisible();
    const chapter = (await page.getByRole('heading', { level: 1 }).boundingBox())!, box = (await note.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(chapter.x + chapter.width);
    await shot(page, 'backup', info.project.name);
    // 不蓋住章節牌，也不蓋住右上角的喇叭、返回和設定。窄的手機往下移一排。
    await windowed(page);
    const size = page.viewportSize()!;
    for (const [width, height] of [[667, 375], [844, 390]] as const) {
      await page.setViewportSize({ width, height });
      await expectTidy(page);
      const [top, tools, card] = (await Promise.all([note, page.locator('.port-tools'), page.locator('.port-chapter')].map(one => one.boundingBox()))) as { x: number; y: number; width: number; height: number }[];
      for (const other of [tools!, card!]) expect(top!.y >= other.y + other.height || top!.x >= other.x + other.width || top!.x + top!.width <= other.x, `${width}`).toBe(true);
      await shot(page, 'backup-' + width, info.project.name);
    }
    await page.setViewportSize(size);
    await note.getByRole('button', { name: '不再提醒' }).click();
    await expect(note).toHaveCount(0);
    await go(page, 'settings');
    await arrived(page, 'settings');
    await page.getByRole('tab', { name: '離線' }).click();
    await expect(page.getByRole('button', { name: '備份提醒：關' })).toBeVisible();
    await expectTidy(page);
    await shot(page, 'settings-ios', info.project.name);
  });

  test('從主畫面打開就不引導，沒有進度時提醒匯入', async ({ page, app }, info) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await open(page, app.url);
    await expect(page.locator('.title-moved')).toContainText('匯入');
    await expect(page.getByRole('button', { name: '加到主畫面' })).toHaveCount(0);
    await shot(page, 'ios-standalone', info.project.name);
    await startButton(page).click();
    await arrived(page, 'story');
  });
});

test('下載到一半斷掉，按再試一次會接著抓完', async ({ page, app }) => {
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    window.fetch = (input, init) => !(window as unknown as { back?: boolean }).back && /\.mp3$/.test(String(input)) ? Promise.reject(new TypeError('斷線')) : real(input, init);
  });
  await open(page, app.url);
  await go(page, 'settings');
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '離線' }).click();
  await expect(page.locator('.off-state')).toContainText('下載中斷', { timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { back: boolean }).back = true; });
  await page.getByRole('button', { name: '再試一次' }).click();
  await downloaded(page);
  await expect(page.locator('.off-state')).toContainText('下載好了');
});

/** 假裝伺服器換了一版，程式和圖的檔名都變了（內容也變）。回傳新檔裡屬於某個素材的那些。 */
async function rebuild(dir: string) {
  const worker = await readFile(join(dir, 'sw.js'), 'utf8'), line = worker.slice(0, worker.indexOf('\n'));
  const build = JSON.parse(line.slice('const BUILD = '.length, -1)) as { version: string; shell: { url: string; bytes: number; sha: string }[]; files: { url: string; bytes: number; asset?: string }[] };
  const renamed = build.files.map(file => file.url.slice('assets/'.length)).filter(name => /\.(js|css|webp|png)$/.test(name))
    .map(name => [name, name.replace(/\.(\w+)$/, '-v2.$1')] as const);
  const swap = (text: string) => renamed.reduce((out, [from, to]) => out.split(from).join(to), text);
  for (const file of build.files) {
    const name = file.url.slice('assets/'.length), to = renamed.find(([from]) => from === name)?.[1];
    if (!to) continue;
    const data = await readFile(join(dir, file.url));
    const next = /\.(js|css)$/.test(name) ? Buffer.from(swap(data.toString('utf8'))) : Buffer.concat([data, Buffer.alloc(1)]);
    await rm(join(dir, file.url));
    file.url = 'assets/' + to;
    file.bytes = next.length;
    await writeFile(join(dir, file.url), next);
  }
  for (const file of build.shell) {
    let text = swap(await readFile(join(dir, file.url), 'utf8'));
    if (file.url === 'index.html') text = text.replace('<head>', '<head>\n  <meta name="edition" content="2">');
    await writeFile(join(dir, file.url), text);
    Object.assign(file, { bytes: Buffer.byteLength(text), sha: createHash('sha256').update(text).digest('hex') });
  }
  build.version += '2';
  await writeFile(join(dir, 'sw.js'), `const BUILD = ${JSON.stringify(build)};${worker.slice(line.length)}`);
  return build.files.filter(file => file.asset === 'scenes/harbor-town').map(file => file.url);
}
const settledDown = (page: Page) => page.evaluate(async () => !(await navigator.serviceWorker.getRegistration('./'))!.installing);
async function toBattle(page: Page) {
  await startButton(page).click();
  await arrived(page, 'port');
  // 上一次離開時打到一半，港口會先問要不要接著打。
  const drop = page.getByRole('button', { name: '不打了' });
  await page.waitForTimeout(800);
  if (await drop.isVisible()) await drop.click();
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await arrived(page, 'battle');
}

test('換版時圖沒抓完就維持舊版；抓完後自己啟用，離線仍能玩到戰鬥', async ({ page, context, app }) => {
  await settled(page);
  await open(page, app.url);
  await downloaded(page);
  await page.goto('about:blank');
  const hidden = await rebuild(app.dir);
  expect(hidden.length).toBeGreaterThan(0);
  for (const url of hidden) await rename(join(app.dir, url), join(app.dir, url + '.later'));

  // 下載到一半就全部關掉。
  await open(page, app.url);
  await check(page).catch(() => {});
  await page.waitForTimeout(1000);
  await expect.poll(() => settledDown(page), { timeout: 30_000 }).toBe(true);
  expect(await waiting(page)).toBe(false);
  await page.goto('about:blank');
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await open(page, app.url);
  await expect(edition(page)).toHaveCount(0);
  await toBattle(page);

  // 有網路了：接著抓完，全部關掉後新版自己啟用。
  await page.goto('about:blank');
  await context.setOffline(false);
  for (const url of hidden) await rename(join(app.dir, url + '.later'), join(app.dir, url));
  await open(page, app.url);
  await check(page);
  await expect.poll(() => waiting(page), { timeout: 60_000 }).toBe(true);
  await page.goto('about:blank');
  await page.waitForTimeout(2000);
  await app.stop();
  await context.setOffline(true);
  await open(page, app.url);
  await expect(edition(page)).toHaveCount(1);
  await toBattle(page);
});

test('沒有外網時按「再試一次」不會把離線資料清掉', async ({ page, app }) => {
  await page.addInitScript(() => {
    const real = history.replaceState.bind(history);
    history.replaceState = (...args) => {
      if (sessionStorage.getItem('boom')) { sessionStorage.removeItem('boom'); throw Error('開機失敗'); }
      real(...args);
    };
  });
  await open(page, app.url);
  await downloaded(page);
  // 伺服器關掉，但瀏覽器仍以為有網路。
  await app.stop();
  await page.evaluate(() => sessionStorage.setItem('boom', '1'));
  await page.reload();
  await page.locator('.loading-retry').click();
  await arrived(page, 'title');
});

const offlineTab = async (page: Page) => {
  await go(page, 'settings');
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '離線' }).click();
};

test('第一次安裝失敗，按「再試一次」會重新安裝', async ({ page, app }) => {
  await rename(join(app.dir, 'manifest.webmanifest'), join(app.dir, 'later'));
  await open(page, app.url);
  await offlineTab(page);
  await expect(page.locator('.off-state')).toContainText('下載中斷', { timeout: 30_000 });
  await rename(join(app.dir, 'later'), join(app.dir, 'manifest.webmanifest'));
  await page.getByRole('button', { name: '再試一次' }).click();
  await downloaded(page);
  await expect(page.locator('.off-state')).toContainText('下載好了');
});

test('安裝時空間不足會說空間不足', async ({ page, app }) => {
  const worker = await readFile(join(app.dir, 'sw.js'), 'utf8');
  await writeFile(join(app.dir, 'sw.js'), `${worker}\nCache.prototype.put = () => Promise.reject(new DOMException('滿了', 'QuotaExceededError'));`);
  await open(page, app.url);
  await offlineTab(page);
  await expect(page.locator('.off-state')).toContainText('空間不夠', { timeout: 30_000 });
  await writeFile(join(app.dir, 'sw.js'), worker);
  await page.getByRole('button', { name: '再試一次' }).click();
  await downloaded(page);
});

test('瀏覽器封鎖儲存時仍能開始冒險', async ({ page, app }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('封鎖', 'SecurityError'); } }));
  await open(page, app.url);
  // 存不了進度要先說，按掉就能玩。
  await expect(page.getByRole('alertdialog')).toContainText('瀏覽器不讓遊戲讀取進度');
  await page.getByRole('button', { name: '先不用' }).click();
  await startButton(page).click();
  await arrived(page, 'story');
});

test('瀏覽器說可以安裝時，設定才有「安裝到手機」，標題不放', async ({ page, app }, info) => {
  await settled(page);
  await open(page, app.url);
  await go(page, 'settings');
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '離線' }).click();
  const add = page.getByRole('button', { name: /^安裝到/ });
  await expect(add).toHaveCount(0);
  // 假裝瀏覽器給了安裝的機會，不會真的裝。
  const offer = (outcome: string) => page.evaluate(outcome => {
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => { Object.assign(window, { asked: ((window as { asked?: number }).asked ?? 0) + 1 }); return Promise.resolve(); }, userChoice: Promise.resolve({ outcome }),
    });
    dispatchEvent(event);
    return event.defaultPrevented;
  }, outcome);
  expect(await offer('dismissed')).toBe(true);
  await expect(add).toHaveText(info.project.name === '橫向觸控模擬' ? '安裝到手機' : '安裝到電腦');
  const full = page.viewportSize()!;
  for (const [width, height] of [[667, 375], [844, 390], [1280, 720]] as const) { await page.setViewportSize({ width, height }); await expectTidy(page); await shot(page, 'install-' + width, info.project.name); }
  await page.setViewportSize(full);
  await add.click();
  await expect(page.locator('.off-installed')).toContainText('沒有安裝');
  await expect(add).toHaveCount(0);
  await offer('accepted');
  await add.click();
  await expect(page.locator('.off-installed')).toContainText('裝好了');
  expect(await page.evaluate(() => (window as { asked?: number }).asked)).toBe(2);
  await offer('accepted');
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  await expect(add).toHaveCount(0);
});
