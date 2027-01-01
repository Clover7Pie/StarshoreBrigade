import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './shell-site';

// 只等狀態，不等秒數；雲端用軟體繪圖，時間放寬。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type App = { starshore: { nav: { path: string[]; listeners: Set<unknown> } } };

const won = (...ids: string[]) => Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1 }]));
const node = (page: Page, id: string) => page.locator(`.map-node[data-boss=${id}]`);
const title = (page: Page) => page.locator('.map-panel h2');
const depart = (page: Page) => page.getByRole('button', { name: /用上次的隊伍出發/ });
const path = (page: Page) => page.evaluate(() => (window as unknown as App).starshore.nav.path);
const save = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as { target: string; hints: string[] }, key);

/** 帶著一份存檔，從港口公會走進地圖。 */
async function enter(page: Page, site: string, data: object = {}, calm = true) {
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); },
    [key, whole({ team: 2, maxTeam: 4, scene: 'port', story: ['prologue', 'before:crab'], ...data })]);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 30_000 });
  await openGuild(page);
}
async function openGuild(page: Page) {
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /公會/ }).click();
  await arrived(page, 'map');
}

for (const [width, height] of [[844, 390], [1280, 720], [667, 375], [568, 320]] as const) test(`地圖在 ${width}×${height}：地點和首領頁都放得下`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await enter(page, site, { team: 4, ...won('crab', 'stone') });
  await expect(page.locator('.map-node')).toHaveCount(10);
  // 左上角的標題不能蓋到魔狼島
  expect(await page.evaluate(() => { const t = document.querySelector('.map-title')!.getBoundingClientRect(); return [...document.querySelectorAll<HTMLElement>('.map-node')].filter(el => { const r = el.getBoundingClientRect(); return r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top; }).map(el => el.dataset.boss); })).toEqual([]);
  await expectTidy(page, { text: 12 });
  await expect(depart(page)).toBeInViewport({ ratio: 1 });
  await node(page, 'eclipse').click();
  await expect(page.locator('.map-locked')).toHaveText('打贏白龍後開放');
  await expectTidy(page, { text: 12 });
});

test('選首領、看資料、出發開戰，返回停在同一隻；回港口正常', async ({ page, site }) => {
  await enter(page, site, { ...won('crab', 'stone', 'forest'), story: ['prologue', 'before:crab', 'before:stone'], crab: { seen: true, wins: 3, ore: 3, core: 1, best: 12, fastest: 5, flawless: 2 } });
  // 一開始是下一站
  await expect(title(page)).toHaveText('熔獄炎蜥');
  await node(page, 'crab').click();
  await expect(title(page)).toHaveText('潮甲巨蟹');
  await expect(page.locator('.map-affinity')).toContainText('弱點　雷');
  await expect(page.locator('.map-affinity')).toContainText('抗性　火');
  await expect(page.locator('.map-records dd')).toHaveText(['3次', '12連', '5波', '2次']);
  await expect(page.getByRole('group', { name: '戰利品' })).toContainText('赤潮劍');
  // 可以先去調整隊伍
  await expect(page.getByRole('button', { name: '調整隊伍' })).toBeVisible();
  await node(page, 'stone').click();
  const listeners = () => page.evaluate(() => (window as unknown as App).starshore.nav.listeners.size), before = await listeners();
  await depart(page).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await arrived(page, 'battle');
  expect(await path(page)).toEqual(['title', 'port', 'map', 'battle']);
  expect((await save(page)).target).toBe('stone');
  await page.evaluate(() => history.back());
  await arrived(page, 'map');
  await expect(title(page)).toHaveText('蒼岩玄龜');
  // 打一場回來，盯著路徑的不會越來越多
  expect(await listeners()).toBe(before);
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 30_000 });
});

test('未開放的首領只給條件，可以跳到下一站；Esc 回港口', async ({ page, site }) => {
  await enter(page, site);
  await node(page, 'dragon').click();
  await expect(page.locator('.map-locked')).toHaveText('打贏天鵬、蛛后後開放');
  await expect(page.locator('.map-affinity, .map-records, .map-depart')).toHaveCount(0);
  await page.getByRole('button', { name: '看下一站：巨蟹' }).click();
  await expect(title(page)).toHaveText('潮甲巨蟹');
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
});

test('新開放的首領同時亮起，可以跳過，第二次進來不再播', async ({ page, site }) => {
  await enter(page, site, { ...won('crab', 'stone', 'forest'), hints: ['map:lit:crab'] }, false);
  const skip = page.locator('.map-skip');
  await expect(skip).toContainText('炎蜥、九尾狐、帝蠍');
  await expect(page.locator('.map-node.lighting')).toHaveCount(3);
  await skip.click();
  await expect(skip).toBeHidden();
  await expect(page.locator('.map-node.lighting, .map-node.veiled')).toHaveCount(0);
  await expect(depart(page)).toBeVisible();
  expect((await save(page)).hints).toEqual(expect.arrayContaining(['map:lit:lava', 'map:lit:frost', 'map:lit:sand']));
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  await expect(page.locator('.port')).toHaveAttribute('data-mode', 'idle', { timeout: 30_000 });
  await openGuild(page);
  await expect(skip).toBeHidden();
});

test('減少動態時直接亮起', async ({ page, site }) => {
  await enter(page, site, won('crab'));
  await expect(page.locator('.map-skip')).toBeHidden();
  await expect(node(page, 'stone')).toHaveAttribute('data-state', 'open');
  await expect(title(page)).toHaveText('蒼岩玄龜');
});

test('十隻首領在地圖上都有圖；最後一隻也從地圖打得起來', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await enter(page, site, { ...won('eclipse'), story: ['prologue', 'before:eclipse'] });
  await expect(page.locator('.map-skip')).toBeHidden();
  await expect.poll(() => page.locator('.map-node .map-figure img').evaluateAll(list => list.filter(img => (img as HTMLImageElement).naturalWidth > 100).length)).toBe(10);
  await node(page, 'eclipse').click();
  await depart(page).click();
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('蝕日魔狼');
});
