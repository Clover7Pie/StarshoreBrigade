import type { Page } from '@playwright/test';
import { expectTidy } from './shell-audit';
import { arrived, expect, stats, test } from './shell-site';

// 只等狀態，不等秒數；雲端用軟體繪圖，時間放寬。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type Save = { crab: { owned: boolean; ore: number; core: number }; party: string[]; loadouts: Record<string, { weapon: string }>[] };
type App = { starshore: { nav: { path: string[]; open(id: string): void; backTo(id: string): void }; stage: { standees: Set<unknown> } } };

const rich = { seen: true, wins: 1, ore: 5, core: 2 };
const save = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Save, key);
const phase = (page: Page, to: string) => expect(page.locator('.forge')).toHaveAttribute('data-phase', to, { timeout: 30_000 });
const mode = (page: Page, to: string) => expect(page.locator('.port')).toHaveAttribute('data-mode', to, { timeout: 20_000 });
const held = async (page: Page, hero: string) => { const data = await save(page); return data.loadouts[data.party.indexOf(hero)]![hero]!.weapon; };
const rail = (page: Page, name: RegExp) => page.getByRole('group', { name: '劍的清單' }).getByRole('button', { name });

/** 帶著一份存檔走進工坊。 */
async function enter(page: Page, site: string, data: object = { crab: rich }, calm = true) {
  if (calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [key, JSON.stringify({ version: 26, team: 2, maxTeam: 4, ...data })]);
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await mode(page, 'idle');
  await walkIn(page);
}
async function walkIn(page: Page) {
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /工坊/ }).click();
  await arrived(page, 'forge');
}
const make = (page: Page) => page.getByRole('button', { name: '打造', exact: true });

for (const [width, height] of [[844, 390], [1280, 720], [667, 375], [568, 320]] as const) test(`工坊在 ${width}×${height}：四種狀態和成品都放得下`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await enter(page, site, { crab: rich, stone: { seen: true, ore: 1, core: 0 } });
  await expect(page.locator('.forge-rail button')).toHaveCount(11);
  for (const [name, state] of [[/赤潮劍，可打造/, '可打造'], [/玄武劍，差素材/, '差素材'], [/天雷劍，未解鎖/, '未解鎖'], [/星岸旅劍，已擁有/, '已擁有']] as const) {
    await rail(page, name).click();
    await expect(page.locator('.forge-state')).toHaveText(state);
    await expectTidy(page);
    // 面板的內容不能擠出面板
    expect(await page.locator('.forge-info').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
  await rail(page, /赤潮劍/).click();
  await make(page).click();
  await phase(page, 'result');
  await expectTidy(page);
});

test('打造只扣一次素材，演出中點一下跳過，裝備後港口和戰鬥都是新劍', async ({ page, site }) => {
  await enter(page, site, { crab: rich }, false);
  await expect(page.locator('.forge-state')).toHaveText('可打造');
  // 同一瞬間連按兩下
  await make(page).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await phase(page, 'forging');
  expect((await save(page)).crab).toMatchObject({ owned: true, ore: 2, core: 1 });
  await page.getByRole('button', { name: '跳過打造演出' }).click();
  await phase(page, 'result');
  await expect(page.getByRole('dialog').getByRole('heading', { name: '赤潮劍' })).toBeVisible();
  await page.locator('.forge-result').getByRole('button', { name: /裝備給焰華/ }).click();
  await phase(page, 'idle');
  expect(await held(page, 'homura')).toBe('crab');
  expect((await save(page)).crab).toMatchObject({ ore: 2, core: 1 });
  await expect(page.locator('.forge-info [data-hero=homura]')).toHaveAttribute('aria-pressed', 'true');
  // 換千鳥：走出來拿給你看
  await page.locator('.forge-info [data-hero=chidori]').click();
  await expect(page.locator('.forge')).toHaveClass(/showcasing/);
  expect(await page.evaluate(() => (window as unknown as App).starshore.stage.standees.size)).toBe(2);
  expect(await held(page, 'chidori')).toBe('crab');
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  await mode(page, 'idle');
  expect(await page.evaluate(() => (window as unknown as App).starshore.nav.path)).toEqual(['title', 'port']);
  await page.evaluate(() => (window as unknown as App).starshore.nav.open('battle'));
  await arrived(page, 'battle');
});

test('不跳過的話自己演完，敲三下', async ({ page, site }) => {
  await enter(page, site, { crab: rich }, false);
  await make(page).click();
  await expect(page.locator('.forge')).toHaveAttribute('data-hits', '3', { timeout: 30_000 });
  await phase(page, 'result');
  await page.getByRole('button', { name: '先收著' }).click();
  await phase(page, 'idle');
  await expect(rail(page, /赤潮劍/)).toHaveAccessibleName('赤潮劍，已擁有');
  await expect(rail(page, /赤潮劍/)).toBeFocused();
});

test('演出中重新整理：素材扣一次，劍一定拿得到', async ({ page, site }) => {
  await enter(page, site, { crab: rich }, false);
  await make(page).click();
  await phase(page, 'forging');
  await page.reload();
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await mode(page, 'idle');
  await walkIn(page);
  expect((await save(page)).crab).toMatchObject({ owned: true, ore: 2, core: 1 });
  await expect(rail(page, /赤潮劍/)).toHaveAccessibleName('赤潮劍，已擁有');
});

test('返回鍵一層一層退：演出、工坊、港口、標題', async ({ page, site }) => {
  await enter(page, site);
  await make(page).click();
  await phase(page, 'result');
  await page.goBack();
  await phase(page, 'idle');
  expect((await save(page)).crab.owned).toBe(true);
  // 瀏覽器的下一頁不能讓返回失靈
  await page.evaluate(() => history.forward());
  await expect.poll(() => page.evaluate(() => (history.state as { forge?: number }).forge ?? null)).toBe(null);
  await page.waitForTimeout(200);
  await page.goBack();
  await arrived(page, 'port');
  await mode(page, 'idle');
  await page.goBack();
  await arrived(page, 'title');
});

test('舊版存檔打好的劍顯示為已擁有，可以換人', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('starshore.hunt.port.25', JSON.stringify({ version: 25, team: 2, maxTeam: 2, party: ['chidori', 'homura', 'yukino', 'yozuki'], lava: { owned: true, wins: 2 }, wear: 'lava' })));
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '開始冒險' }).click();
  await mode(page, 'idle');
  await walkIn(page);
  await rail(page, /煉獄劍/).click();
  await expect(page.locator('.forge-state')).toHaveText('已擁有');
  await expect(page.locator('.forge-info [data-hero=chidori]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.forge-info [data-hero=yozuki]').click();
  expect(await held(page, 'yozuki')).toBe('lava');
});

test('素材不足可以直接去打那隻首領；沒解鎖的只說條件', async ({ page, site }) => {
  await enter(page, site, { crab: { seen: true, ore: 1 } });
  await rail(page, /玄武劍/).click();
  await expect(page.locator('.forge-locked')).toHaveText('打倒巨蟹後解鎖');
  await expect(page.locator('.forge-info button')).toHaveCount(0);
  await rail(page, /赤潮劍/).click();
  await expect(page.getByRole('img', { name: '潮甲，已有 1，需要 3' })).toBeVisible();
  await page.getByRole('button', { name: '去討伐巨蟹' }).click();
  await arrived(page, 'battle');
  await page.evaluate(() => history.back());
  await arrived(page, 'forge');
});

test('只用鍵盤：選劍、打造、裝備、回港口', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  await rail(page, /赤潮劍/).focus();
  await page.keyboard.press('ArrowRight');
  await expect(rail(page, /玄武劍/)).toBeFocused();
  await expect(rail(page, /玄武劍/)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await make(page).focus();
  await page.keyboard.press('Enter');
  await phase(page, 'result');
  await expect(page.getByRole('button', { name: '先收著' })).toBeFocused();
  await page.locator('.forge-result [data-hero=homura]').focus();
  await page.keyboard.press('Enter');
  await phase(page, 'idle');
  expect(await held(page, 'homura')).toBe('crab');
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
});

test('減少動態時不震動、不閃白光', async ({ page, site }) => {
  await enter(page, site);
  await make(page).click();
  await phase(page, 'result');
  await expect(page.locator('.forge')).not.toHaveClass(/flashing/);
});

test('進出工坊十次，資源不會越用越多', async ({ page, site }) => {
  await enter(page, site);
  const used = async () => { const { textures, geometries } = await stats(page); return [textures, geometries]; };
  const leave = async () => { await page.getByRole('button', { name: '回港口' }).click(); await arrived(page, 'port'); await mode(page, 'idle'); };
  const frames = () => page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); });
  await frames();
  const first = await used();
  for (let i = 0; i < 10; i++) { await leave(); await walkIn(page); }
  await frames();
  await expect.poll(used).toEqual(first);
});
