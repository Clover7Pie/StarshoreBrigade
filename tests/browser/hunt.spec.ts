import { expect, type Locator } from '@playwright/test';
import { test } from './site';
import { cascade, resolveMove } from '../../src/hunt/rules';

test.use({ reducedMotion: 'reduce' });
const pressWith = (touch = false) => (target: Locator) => touch ? target.tap() : target.click();
const colors = (cards: Locator) => cards.evaluateAll(nodes =>
  nodes.map(node => Number(node.getAttribute('data-c'))));

test('同牌試劍可以試用未鍛造的劍，切換劍技不換手牌或消耗素材', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.goto('/');
  await expect(page.locator('[data-n="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.locator('#town').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  const before = await page.evaluate(() => localStorage.getItem('starshore.hunt.port.21'));
  await press(page.locator('#forge'));
  await press(page.locator('[data-go="trial"]'));
  const cards = page.locator('#practiceHand .card');
  const row = await colors(cards);
  await expect(page.locator('#lastHand')).toBeHidden();
  for (const [id, a, b, chain, power] of [
    ['basic', 3, 10, 3, 18], ['crab', 4, 5, 5, 30], ['dragon', 11, 13, 5, 33],
  ] as const) {
    const sword = page.locator('[data-trial="' + id + '"]');
    await press(sword);
    expect(await colors(cards)).toEqual(row);
    await press(page.locator('#clue'));
    await expect(page.locator('.suggest')).toHaveCount(2);
    await expect(cards.nth(a)).toHaveClass(/suggest/);
    await expect(cards.nth(b)).toHaveClass(/suggest/);
    await press(cards.nth(a));
    await press(cards.nth(b));
    await expect(sword.locator('small')).toHaveText(chain + ' 連　' + power + ' 點');
  }
  await press(page.locator('#back'));
  expect(await page.evaluate(() => localStorage.getItem('starshore.hunt.port.21'))).toBe(before);
});

test('四人白龍手動局回港，試劍還原 1P 真正的起手和連消', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.goto('/');
  await press(page.locator('.bossCard[data-kind="dragon"]'));
  await press(page.locator('[data-n="4"]'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  await press(battle.locator('#skipCast'));
  await expect(battle.locator('#training')).toBeEnabled();
  await expect(battle.locator('.lane')).toHaveCount(4);
  await expect(battle.locator('html')).toHaveAttribute('data-boss', 'dragon');
  const cards = battle.locator('#lane0 .card');
  const row = await colors(cards);
  const b = row.findIndex((color, i) => row.indexOf(color) < i);
  const a = row.indexOf(row[b]);
  const move = resolveMove(row, cascade(row, a, b));
  await press(cards.nth(a));
  await press(cards.nth(b));
  await expect(cards).toHaveCount(row.length - move.count);
  await press(battle.locator('#training'));
  await press(battle.locator('#leave'));
  await press(page.locator('[data-go="review"]'));
  const practice = page.locator('#practiceHand .card');
  expect(await colors(practice)).toEqual(row);
  await expect(page.locator('#trialHint')).toContainText('當時');
  await expect(practice.nth(a)).toHaveClass(/suggest/);
  await expect(practice.nth(b)).toHaveClass(/suggest/);
  await press(practice.nth(a));
  await press(practice.nth(b));
  await expect(page.locator('[data-trial="basic"] small')).toHaveText(move.hits.length + ' 連　' + move.power + ' 點');
  await press(page.locator('#newHand'));
  await press(page.locator('#lastHand'));
  await press(page.locator('[data-trial="dragon"]'));
  expect(await colors(practice)).toEqual(row);
  await press(page.locator('#back'));
  await expect(page.locator('.recap')).toContainText('已回港');
});

test('雙人巨蟹四階討伐，重試不重領，回港試劍與鍛造後帶劍再出發', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  // 只固定測試頁的亂數。全火手牌在中間開縫後恰好清空，第四階必定抽到潮牌。
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(0) });
    Math.random = () => 0.1;
  });
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  const pair = async (id: number) => {
    const cards = battle.locator('#lane' + id + ' .card');
    await press(cards.nth(1));
    await press(cards.nth(2));
    await expect(cards).toHaveCount(0);
  };
  for (let stage = 0; stage < 4; stage++) {
    await press(battle.locator('#skipCast'));
    await expect(battle.locator('#training')).toBeEnabled();
    await expect(battle.locator('#stage')).toHaveAttribute('data-form', String(stage));
    const cards = battle.locator('#lane0 .card');
    expect(new Set(await colors(cards))).toEqual(new Set([stage === 3 ? 4 : 0]));
    await pair(0);
    if (stage !== 3) await pair(1);
    await expect(battle.locator('#advance')).toBeVisible();
    if (stage === 0) {
      await press(battle.locator('#retry'));
      await pair(0);
      await pair(1);
    }
    await press(battle.locator('#advance'));
  }
  await expect(page.locator('.recap h2')).toHaveText('討伐成功');
  await press(page.locator('[data-go="review"]'));
  await expect(page.locator('#handType')).toContainText('第 4 波');
  await expect(page.locator('#practiceHand .card[data-c="4"]')).toHaveCount(28);
  await press(page.locator('#back'));
  await press(page.locator('.primary[data-go="recipe"]'));
  await press(page.locator('[data-go="make"]'));
  await expect(page.locator('.recipe b')).toHaveText(['0', '0']);
  await page.reload();
  await expect(page.locator('#worn')).toContainText('赤潮劍');
  await press(page.locator('[data-go="start"]'));
  await expect(battle.locator('html')).toHaveAttribute('data-skin', 'crab');
});
