import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { startButton } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, settled, test } from './shell-site';

type Hooks = {
  starshore: {
    nav: { open(id: string): void };
    stage: { calm: boolean; level: string; quality: string; slow: { feed(gap: number): boolean }; stats(): { programs: number } };
  };
  audio: { settings: { music: number; sfx: number; muted: boolean } };
};
const campaignKey = 'starshore.hunt.port.26';
const phone = (project: string) => project === '橫向觸控模擬';

test.describe.configure({ timeout: 120_000 });

async function start(page: Page, site: string) {
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
}
const dialog = (page: Page) => page.getByRole('dialog', { name: '設定' });
const tab = (page: Page, name: string) => dialog(page).getByRole('tab', { name }).click();
const option = (page: Page, group: string, name: string) => dialog(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true });
const stage = (page: Page) => page.evaluate(() => { const { calm, level, quality } = (window as unknown as Hooks).starshore.stage; return { calm, level, quality }; });
const heard = (page: Page) => page.evaluate(() => (window as unknown as Hooks).audio.settings);
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), campaignKey);

test('四塊都整齊、有名稱，返回鍵和 Esc 關閉', async ({ page, site }, info) => {
  await start(page, site);
  const sizes = phone(info.project.name) ? [[844, 390], [568, 320]] : [[1280, 720], [1024, 768]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! });
    for (const name of ['聲音', '戰鬥', '畫面', '進度']) {
      await tab(page, name);
      await expect(dialog(page).getByRole('tabpanel', { name })).toBeVisible();
      await expectTidy(page);
    }
  }
  // 面板蓋在底下畫面上面，四個角落點下去都是面板自己的東西。
  expect(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.screen.panel'))).toBe(true);
  await tab(page, '聲音');
  await expect(dialog(page).getByRole('slider', { name: '音樂音量' })).toBeVisible();
  await expect(dialog(page).getByRole('slider', { name: '音效音量' })).toBeVisible();
  await dialog(page).getByRole('tab', { name: '聲音' }).press('ArrowDown');
  await expect(dialog(page).getByRole('tab', { name: '戰鬥' })).toBeFocused();
  await expect(dialog(page).getByRole('tab', { name: '戰鬥' })).toHaveAttribute('aria-selected', 'true');
  // 還沒做好的功能不放按鈕。
  await tab(page, '進度');
  await expect(dialog(page).getByRole('button', { name: /重看/ })).toHaveText(['重看教學']);
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await page.goBack();
  await arrived(page, 'title');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('立即生效，重新整理後還在', async ({ page, site }) => {
  await start(page, site);
  const music = dialog(page).getByRole('slider', { name: '音樂音量' });
  await music.focus();
  await music.press('Home');
  await music.press('ArrowRight');
  expect((await heard(page)).music).toBeCloseTo(.05);
  await dialog(page).getByRole('button', { name: '全部靜音' }).click();
  expect((await heard(page)).muted).toBe(true);
  // 靜音中拖滑桿就是想聽聲音。
  await dialog(page).getByRole('slider', { name: '音效音量' }).fill('30');
  expect(await heard(page)).toMatchObject({ sfx: .3, muted: false });
  await dialog(page).getByRole('button', { name: '全部靜音' }).click();

  await tab(page, '戰鬥');
  await option(page, '戰鬥速度', '2 倍').click();
  await option(page, '第一對守住時', '自己選').click();
  await tab(page, '畫面');
  await option(page, '演出', '簡化').click();
  await option(page, '畫質', '低').click();
  expect(await stage(page)).toEqual({ calm: true, level: 'low', quality: 'low' });
  await expect(page.locator('html')).toHaveAttribute('data-calm', '');
  await expect(dialog(page)).toContainText('目前：低');
  expect((await saved(page)).preferences).toMatchObject({ speed: 2, autoFollow: false, effects: 'simple', quality: 'low' });

  await page.reload();
  await arrived(page, 'title');
  expect(await stage(page)).toEqual({ calm: true, level: 'low', quality: 'low' });
  expect(await heard(page)).toMatchObject({ music: .05, sfx: .3, muted: true });
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await tab(page, '聲音');
  await expect(dialog(page).getByRole('button', { name: '靜音中' })).toHaveAttribute('aria-pressed', 'true');
  await tab(page, '戰鬥');
  await expect(option(page, '戰鬥速度', '2 倍')).toHaveAttribute('aria-pressed', 'true');
  await expect(option(page, '第一對守住時', '自己選')).toHaveAttribute('aria-pressed', 'true');
});

test('沿用舊版偏好；系統要求減少動態時預設簡化、仍可改', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => { localStorage.setItem('starshore.hunt.autoFollow', 'false'); });
  await start(page, site);
  await tab(page, '畫面');
  await expect(option(page, '演出', '簡化')).toHaveAttribute('aria-pressed', 'true');
  expect((await stage(page)).calm).toBe(true);
  await option(page, '演出', '完整').click();
  expect((await stage(page)).calm).toBe(false);
  await tab(page, '戰鬥');
  await expect(option(page, '第一對守住時', '自己選')).toHaveAttribute('aria-pressed', 'true');
});

const incoming = { team: 4, maxTeam: 4, party: ['yozuki', 'yukino', 'homura', 'chidori'], crab: { wins: 6, ore: 9, core: 4, owned: true, seen: true } };
const choose = (page: Page, text: string) => page.locator('.move input[type=file]').setInputFiles({ name: '進度.json', mimeType: 'application/json', buffer: Buffer.from(text) });

test('匯出、預覽、取消、確認覆蓋後回到港口', async ({ page, site }) => {
  await start(page, site);
  await tab(page, '進度');
  await choose(page, JSON.stringify(incoming));
  const preview = dialog(page).getByRole('group', { name: '匯入預覽' });
  await expect(preview).toContainText('檔案的進度比較多');
  await expect(preview.getByRole('row', { name: /討伐勝利/ })).toContainText('6 次較多');
  await expect(preview.getByRole('row', { name: /潮甲巨蟹/ })).toContainText('勝 6');
  await expectTidy(page);
  await preview.getByRole('button', { name: '不匯入' }).click();
  await expect(preview).toBeHidden();
  expect(await saved(page)).toBeNull();

  await choose(page, JSON.stringify(incoming));
  await preview.getByRole('button', { name: '覆蓋目前進度' }).click();
  await arrived(page, 'port');
  expect((await saved(page)).crab).toMatchObject({ wins: 6, ore: 9 });

  // 匯出的檔案可以原樣匯入回去。
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await tab(page, '進度');
  const download = page.waitForEvent('download');
  await dialog(page).getByRole('button', { name: /匯出進度/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('星岸破魔團進度.json');
  const text = await readFile(await file.path(), 'utf8');
  expect(JSON.parse(text).progress.crab.wins).toBe(6);
  await choose(page, text);
  await expect(preview).toContainText('兩邊打到的地方差不多');
});

test('壞檔和較新版本說明原因，進度不變', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '進度轉移' }).click();
  await arrived(page, 'transfer');
  const status = page.getByRole('dialog', { name: '進度轉移' }).getByRole('status');
  for (const [text, message] of [['', '空的'], ['{壞', '讀不懂'], ['{"team":9}', '壞掉'], ['{"format":"starshore.hunt.progress","version":9,"progress":{}}', '更新版']] as const) {
    await choose(page, text);
    await expect(status).toContainText(message);
    await expect(page.getByRole('group', { name: '匯入預覽' })).toBeHidden();
  }
  expect(await saved(page)).toBeNull();
  await expectTidy(page);
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
});

test('換畫質不用當場編新的著色器', async ({ page, site }) => {
  await page.goto(site);
  await arrived(page, 'title');
  await page.evaluate(() => (window as unknown as Hooks).starshore.nav.open('battle'));
  await arrived(page, 'battle');
  // 場上的東西都畫過一輪後，切過去不能多出新的程式。
  await page.waitForTimeout(3000);
  const count = () => page.evaluate(() => (window as unknown as Hooks).starshore.stage.stats().programs);
  const sea = () => page.evaluate(async () => {
    const { stage } = (window as unknown as { starshore: { stage: { set: { body: { scene: { children: { material?: { defines?: { LEVEL?: number } } }[] } } }; renderer: { properties: { get(item: object): { programs?: Map<string, unknown> } } } } } }).starshore;
    const material = stage.set.body.scene.children.find(child => child.material?.defines?.LEVEL !== undefined)!.material!;
    return stage.renderer.properties.get(material).programs!.size;
  });
  // 進場時三種畫質的海面就都編好了。
  expect(await sea()).toBe(3);
  const before = await count();
  for (const level of ['low', 'mid', 'high']) await page.evaluate(level => { (window as unknown as Hooks).starshore.stage.quality = level; }, level);
  expect(await sea()).toBe(3);
  expect(await count()).toBeLessThanOrEqual(before + 1);
});

test('太慢時降級並提示一次，改回後不再自動改', async ({ page, site }) => {
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  // 讓舞台每一格都覺得太慢。
  await page.evaluate(() => { (window as unknown as Hooks).starshore.stage.slow.feed = () => true; });
  const notice = page.locator('.slow-note');
  await expect(notice).toContainText('已自動調低畫質');
  await expect.poll(async () => (await stage(page)).level).toBe('low');
  await expect(notice).toHaveCount(1);
  await expectTidy(page);
  // 不擋操作：其他按鈕照常能按。
  await page.getByRole('button', { name: '回標題' }).click({ trial: true });
  await notice.getByRole('button', { name: '改回高畫質' }).click();
  await expect(notice).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(await stage(page)).toMatchObject({ level: 'high', quality: 'high' });
  expect((await saved(page)).preferences.quality).toBe('high');
});

test('內部測速頁走完四個場景並能複製', async ({ page, site, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(site + '&perf&seconds=0.5');
  const result = page.getByRole('dialog', { name: '測速結果' });
  await expect(result).toBeVisible({ timeout: 100_000 });
  await expect(result.locator('tbody tr')).toHaveCount(4);
  await result.getByRole('button', { name: '複製結果' }).click();
  await expect(result).toContainText('已複製');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  for (const part of ['顯示卡：', '標題｜', '港口｜', '工坊｜', '戰鬥｜', '最慢 5%']) expect(text).toContain(part);
  await expectTidy(page, { ignore: '#ui' });
  await result.getByRole('button', { name: '關閉' }).click();
  await expect(result).toHaveCount(0);
});

test('在港口改完設定直接出發，這一場就照新的來', async ({ page, site }) => {
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await tab(page, '戰鬥');
  await option(page, '第一對守住時', '自己選').click();
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await arrived(page, 'battle');
  expect(await page.evaluate(() => (window as unknown as { battle: { session: { battle: { checkpoint(): string } } } }).battle.session.battle.checkpoint())).toContain('"autoFollow":false');
});

test('存檔損毀又救不回來時不匯出空白進度', async ({ page, site }) => {
  await page.addInitScript(key => localStorage.setItem(key, '{壞掉'), campaignKey);
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '知道了' }).click();
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await tab(page, '進度');
  let saved = false;
  page.on('download', () => { saved = true; });
  await dialog(page).getByRole('button', { name: /匯出進度/ }).click();
  await expect(dialog(page).getByText(/^沒有匯出。/)).toBeVisible();
  expect(saved).toBe(false);
});

test('一鍵靜音：標題、港口、暫停選單和設定是同一個狀態，重新整理還在', async ({ page, site }) => {
  const off = (name = '關掉聲音') => page.getByRole('button', { name, exact: true }), on = (name = '靜音中，按一下打開聲音') => page.getByRole('button', { name, exact: true });
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await off().click();
  await expect(on()).toBeVisible();
  expect((await heard(page)).muted).toBe(true);
  await page.reload();
  await arrived(page, 'title');
  await expect(on()).toBeVisible();
  await startButton(page).click();
  await arrived(page, 'port');
  await on().click();
  await expect(off()).toBeVisible();
  // 在設定裡關，港口的喇叭跟著變。
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await tab(page, '聲音');
  await dialog(page).getByRole('button', { name: '全部靜音' }).click();
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
  await expect(on()).toBeVisible();
  await page.evaluate(() => (window as unknown as Hooks).starshore.nav.open('battle'));
  await arrived(page, 'battle');
  await page.evaluate(() => (window as unknown as Hooks).starshore.nav.open('pause'));
  await arrived(page, 'pause');
  await page.locator('.pause').getByRole('button', { name: '靜音中' }).click();
  await expect(page.locator('.pause').getByRole('button', { name: '關掉聲音' })).toBeVisible();
  expect((await heard(page)).muted).toBe(false);
  await expectTidy(page);
});
