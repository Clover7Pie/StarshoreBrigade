import { expect } from '@playwright/test';
import { test } from './site';

const current = 'starshore.hunt.port.25';
const backup = current + '.backup';
const old = 'starshore.hunt.port.21';
const original = JSON.stringify({
  crab: { ore: 5, core: 2, owned: true, wins: 3, skips: 1, best: 8 },
  dragon: { owned: true, best: 7 }, wear: 'dragon', target: 'crab', skill: 'frost',
  team: 3, maxTeam: 4, manual: '24', party: ['yozuki', 'homura', 'unknown', 'chidori'], sound: false,
}, null, 2);

test('四姬集結首次升版保留原檔與初始編成，重開不覆寫備份', async ({ page }) => {
  await page.addInitScript(({ old, original }) => {
    if (!localStorage.getItem(old)) localStorage.setItem(old, original);
  }, { old, original });
  await page.goto('/');
  await expect(page.locator('#worn')).toContainText('月華劍');
  await expect(page.locator('.quest h2')).toContainText('討伐 3 次跳階 1 次');
  await expect(page.locator('[data-seat]')).toHaveText([/1P 手動.*夜月/, /2P 手動.*焰華/, /3P 電腦.*雪乃/]);
  const raw = (key: string) => page.evaluate(k => localStorage.getItem(k), key);
  expect(await raw(backup)).toBe(original);
  expect(await raw(old)).toBe(original);
  await page.locator('[data-n="4"]').click();
  await page.reload();
  await expect(page.locator('[data-seat="3"]')).toContainText('4P 手動');
  await page.locator('#school').click();
  await expect(page.locator('.mastery b')).toHaveText('15 點');
  expect(await raw(backup)).toBe(original);
  const save = JSON.parse((await raw(current))!);
  expect(save).toMatchObject({
    crab: { ore: 5, core: 2, owned: true, wins: 3, skips: 1, best: 8, fastest: null, flawless: null },
    dragon: { owned: true, best: 7 }, sound: false, skill: 'frost', team: 4,
  });
  expect(save.presets).toHaveLength(5);
  expect(save.presets[0]).toMatchObject({ team: 3, manual: '24', party: ['yozuki', 'homura', 'yukino', 'chidori'] });
  expect(save.presets[0].loadouts[0].yozuki.weapon).toBe('dragon');
  expect(save.presets[0].loadouts[0].chidori.weapon).toBe('basic');
  expect(save.presets[0].loadouts[1].homura.weapon).toBe('basic');
  expect(save.loadouts[0].yozuki.weapon).toBe('dragon');
  expect(save).not.toHaveProperty('wear');
});

test('本代資料損毀時使用可讀舊檔，保護待救回的原文', async ({ page }) => {
  await page.addInitScript(({ current, old, original }) => {
    localStorage.setItem(current, '{"team":');
    localStorage.setItem(old, original);
  }, { current, old, original });
  await page.goto('/');
  await expect(page.locator('#worn')).toContainText('月華劍');
  await page.locator('[data-n="4"]').click();
  expect(await page.evaluate(key => localStorage.getItem(key), current)).toBe('{"team":');
  await expect(page.locator('#saveState')).toContainText('僅本次有效');
});

test('第 21 版損毀時仍可升版第 20 版，保留兩份原文', async ({ page }) => {
  await page.addInitScript(({ old, original }) => {
    localStorage.setItem(old, '{bad');
    localStorage.setItem('starshore.hunt.port.20', original);
  }, { old, original });
  await page.goto('/');
  await expect(page.locator('#worn')).toContainText('月華劍');
  expect(await page.evaluate(key => localStorage.getItem(key), backup)).toBe(original);
  expect(await page.evaluate(key => localStorage.getItem(key), old)).toBe('{bad');
  await expect(page.locator('#saveState')).toHaveText('本機共用存檔');
});

test('備份遭拒時保留原進度，本次能操作但不寫入轉換結果', async ({ page }) => {
  await page.addInitScript(({ old, original }) => {
    localStorage.setItem(old, original);
    Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  }, { old, original });
  await page.goto('/');
  await expect(page.locator('#worn')).toContainText('月華劍');
  await page.locator('[data-n="4"]').click();
  await expect(page.locator('#saveState')).toContainText('僅本次有效');
  expect(await page.evaluate(key => localStorage.getItem(key), old)).toBe(original);
  expect(await page.evaluate(key => localStorage.getItem(key), current)).toBeNull();
});

test('新進度沒有原檔備份，換人後重開仍保留編成', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-n="2"]').click();
  await page.reload();
  await expect(page.locator('[data-seat]')).toHaveCount(2);
  expect(await page.evaluate(key => localStorage.getItem(key), backup)).toBeNull();
});
