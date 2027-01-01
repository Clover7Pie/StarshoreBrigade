import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, buildGame, expect, test } from './gacha-site';

// 抽卡（尚未開放）：只有 VITE_GACHA=1 的建置加上 ?debug&gacha 看得到。
test.describe.configure({ timeout: 150_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26', last = 'starshore.gacha.last';
const shots = process.env.GACHA_SHOTS;
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}-${page.viewportSize()!.width}x${page.viewportSize()!.height}.png` }); };
const path = (page: Page) => page.evaluate(() => (window as unknown as { starshore: { nav: { path: string[] } } }).starshore.nav.path);
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const stored = (page: Page, key: string) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), key);
const resting = (page: Page) => expect(page.locator('.summon')).toHaveAttribute('data-step', 'rest', { timeout: 40_000 });
const open = async (page: Page, site: string, query = 'seed=7') => {
  await page.goto(`${site}?debug&gacha&${query}`);
  await expect(page.locator('.gacha, .gacha-result')).toBeVisible({ timeout: 30_000 });
  await arrived(page, 'gacha');
};
const paid = /付費|儲值|購買|課金|充值|商店|價格|NT\$|\$\d/;
const sizes = [[844, 390], [667, 375], [1280, 720], [568, 320]] as const;
/** 每種尺寸都檢查一次，順便留圖。 */
const everywhere = async (page: Page, name: string, ignore = '') => {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expectTidy(page, { ignore });
    await page.waitForTimeout(400);
    await shot(page, name);
  }
};

test('卡池畫面看得到機率、保底和代幣，沒有付費字樣', async ({ page, site, isMobile }) => {
  await open(page, site);
  await expect(page.locator('.gacha-pity')).toContainText('再 60 次內必出 5 星');
  await expect(page.locator('.gacha-odds')).toContainText('出現機率');
  await expect(page.locator('.gacha-odds [data-rarity="5"] .head td')).toHaveText('3%');
  await expect(page.locator('.gacha-odds [data-rarity="5"]')).toContainText('千鳥・夜間信使服');
  await expect(page.locator('.gacha-odds')).toContainText('換成代幣');
  expect(await page.locator('body').innerText()).not.toMatch(paid);
  await expect(page.locator('.gacha-faces .gacha-art i').first()).toHaveAttribute('style', /url/);
  if (isMobile) await shot(page, 'lobby');
  else await everywhere(page, 'lobby');
  await button(page, '夜間信使').click();
  await expect(page.locator('.gacha-faces figure')).toHaveCount(1);
  await expect(page.locator('.gacha-odds [data-rarity="5"]')).not.toContainText('夜月');
  if (!isMobile) { await page.setViewportSize({ width: 844, height: 390 }); await shot(page, 'lobby-night'); }
});

test('單抽：先存檔再演出，總覽列出結果，返回卡池後保底次數前進', async ({ page, site }) => {
  await open(page, site, 'save&seed=7');
  await button(page, '召喚 1 次').click();
  await arrived(page, 'gacha');
  await expect(page.locator('.summon')).toBeVisible();
  // 演出剛開始，結果已經寫進存檔。
  const drawn = await stored(page, last);
  expect(drawn.results).toHaveLength(1);
  expect((await stored(page, key)).gacha.pity.harbor).toBe(drawn.results[0].rarity === 5 ? 0 : 1);
  await expect(page.locator('.gacha-bar')).toHaveCount(0);
  await page.locator('.summon-tap').click();
  await resting(page);
  await expect(page.locator('.gacha-got')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.summon-tap').click();
  await expect(page.locator('.gacha-result')).toBeVisible();
  await expect(page.locator('.gacha-cards li')).toHaveCount(1);
  await page.waitForTimeout(500);
  await shot(page, 'result-one');
  await button(page, '返回卡池').click();
  await expect(page.locator('.gacha-pity em')).toHaveText(drawn.results[0].rarity === 5 ? '60' : '59');
});

test('十抽：略過單個、快轉、看總覽，再召喚一次', async ({ page, site, isMobile }) => {
  await open(page, site);
  await button(page, '召喚 10 次').click();
  await expect(page.locator('.gacha-count')).toHaveText('第 1／10 個');
  await page.locator('.summon-tap').click();
  await resting(page);
  await page.waitForTimeout(500);
  if (isMobile) await shot(page, 'show'); else await everywhere(page, 'show', '.summon-tap');
  await button(page, '略過').click();
  await expect(page.locator('.gacha-count')).toHaveText('第 2／10 個');
  await button(page, '快轉').click();
  // 快轉會自己往下走；碰到 5 星停下來等玩家。
  await expect.poll(async () => Number((await page.locator('.gacha-count b').textContent()) ?? 10), { timeout: 40_000 }).toBeGreaterThanOrEqual(4);
  await button(page, '看總覽').click();
  await expect(page.locator('.gacha-cards li')).toHaveCount(10);
  await page.waitForTimeout(900);
  if (isMobile) await shot(page, 'result-ten'); else await everywhere(page, 'result-ten');
  expect(await page.locator('body').innerText()).not.toMatch(paid);
  await button(page, '再召喚 10 次').click();
  await expect(page.locator('.gacha-count')).toHaveText('第 1／10 個');
});

test('演到一半關掉頁面，重開後看得到同一批結果，不會重抽', async ({ page, site, context }) => {
  await open(page, site, 'save&seed=7');
  await button(page, '召喚 10 次').click();
  await expect(page.locator('.gacha-count')).toBeVisible();
  const drawn = await stored(page, last), save = await stored(page, key);
  expect(drawn.seen).toBe(false);
  await page.close();
  const again = await context.newPage();
  await open(again, site, 'save&seed=99');
  await expect(again.locator('.gacha-cards li')).toHaveCount(10);
  expect(await again.locator('.gacha-cards li').evaluateAll(all => all.map(li => (li as HTMLElement).dataset.key))).toEqual(drawn.results.map((one: { key: string }) => one.key));
  expect((await stored(again, key)).gacha).toEqual(save.gacha);
  expect((await stored(again, last)).seen).toBe(true);
  // 看過了，下次直接到卡池，保底次數還在。
  await again.reload();
  await expect(again.locator('.gacha')).toBeVisible({ timeout: 30_000 });
  await expect(again.locator('.gacha-pity')).toContainText(`已累積 ${save.gacha.pity.harbor}／60 次`);
});

test('沒加 &save 不碰玩家的存檔；返回手勢離開抽卡', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, site);
  await button(page, '召喚 1 次').click();
  await resting(page);
  expect(await stored(page, key)).toBeNull();
  expect(await stored(page, last)).toBeNull();
  await page.goBack();
  await arrived(page, 'title');
});

test('沒有 ?debug 打不開：網址和重新整理後的指定畫面都一樣', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site + '?gacha');
  await arrived(page, 'title');
  await page.waitForTimeout(1500);
  await expect(page.locator('.gacha')).toHaveCount(0);
  await page.evaluate(() => sessionStorage.setItem('starshore.goto', 'gacha'));
  await page.reload();
  await page.waitForTimeout(3000);
  await expect(page.locator('.gacha, .gacha-result')).toHaveCount(0);
  await arrived(page, 'title');
});

test('公開版：打包的檔案沒有抽卡字樣，加了 ?debug&gacha 也打不開，港口沒有入口', async ({ page, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  const game = await buildGame();
  try {
    const files = await game.text();
    expect(files.length).toBeGreaterThan(5);
    for (const { name, body } of files) expect(body, name).not.toMatch(/抽卡|卡池|保底|召喚 10 次|gacha-/);
    await page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), [key, whole({ team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'] })]);
    await page.goto(game.url + '?debug&gacha');
    await arrived(page, 'title');
    await page.waitForTimeout(1500);
    expect(await path(page)).toEqual(['title']);
    await startButton(page).click();
    await arrived(page, 'port');
    expect(await page.locator('#ui').innerHTML()).not.toMatch(/抽卡|召喚|卡池|gacha/);
  } finally { await game.close(); }
});
