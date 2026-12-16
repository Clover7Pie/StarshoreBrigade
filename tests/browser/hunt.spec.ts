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

test('同牌試招可比較三招，未解鎖仍能試用且不寫入進度', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.goto('/');
  const saved = () => page.evaluate(() => localStorage.getItem('starshore.hunt.port.21'));
  const before = await saved();
  await press(page.locator('#school'));
  await expect(page.locator('.mastery b')).toHaveText('0 點');
  await press(page.locator('[data-go="lesson"][data-skill="frost"]'));
  await expect(page.locator('[data-go="learn"]')).toHaveCount(0);
  await press(page.locator('[data-go="practice"]'));
  const cards = page.locator('#practiceHand .card');
  const row = await colors(cards);
  for (const [id, indices, result] of [
    ['thunder', [10], '2 連　11 點'],
    ['flame', [4, 5], '4 連　22 點'],
    ['frost', [13, 11], '4 連　24 點'],
  ] as const) {
    const button = page.locator('[data-trial="' + id + '"]');
    await press(button);
    expect(await colors(cards)).toEqual(row);
    await press(page.locator('#clue'));
    await expect(page.locator('.suggest')).toHaveCount(indices.length);
    for (const index of indices) await expect(cards.nth(index)).toHaveClass(/suggest/);
    for (const index of indices) await press(cards.nth(index));
    await expect(button.locator('small')).toHaveText(result);
  }
  await press(page.locator('#back'));
  await expect(page.locator('#currentSkill')).toContainText('迅雷斬');
  expect(await saved()).toBe(before);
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
  await expect(page.locator('.studyLink')).toContainText('熟練度 ＋4');
  await expect(page.locator('.studyLink')).toContainText('解鎖烈焰斬');
  await press(page.locator('.studyLink'));
  await expect(page.locator('.mastery b')).toHaveText('4 點');
  await press(page.locator('[data-go="learn"]'));
  await press(page.locator('[data-go="report"]'));
  await press(page.locator('[data-go="review"]'));
  await expect(page.locator('#handType')).toContainText('第 4 波');
  await expect(page.locator('#practiceHand .card[data-c="4"]')).toHaveCount(28);
  await press(page.locator('#back'));
  await press(page.locator('.primary[data-go="recipe"]'));
  await press(page.locator('[data-go="make"]'));
  await expect(page.locator('.recipe b')).toHaveText(['0', '0']);
  await page.reload();
  await expect(page.locator('#worn')).toContainText('赤潮劍');
  await expect(page.locator('#currentSkill')).toContainText('烈焰斬');
  await press(page.locator('#currentSkill'));
  await expect(page.locator('.mastery b')).toHaveText('4 點');
  await press(page.locator('#quests'));
  await press(page.locator('[data-go="start"]'));
  await expect(battle.locator('html')).toHaveAttribute('data-skin', 'crab');
  await expect(battle.locator('#lane0 .thunder')).toHaveAttribute('data-skill', 'flame');
});

for (const [id, title, element, span] of [
  ['thunder', '迅雷斬', 2, 0], ['flame', '烈焰斬', 0, 1], ['frost', '霜月斬', 1, 2],
] as const) {
  test('舊存檔帶入' + title + '，取消、施放與重試都保留正確的配對和充能', async ({ page }, info) => {
    const press = pressWith(info.project.use.hasTouch);
    await page.addInitScript((color) => {
      if (parent === window) {
        localStorage.setItem('starshore.hunt.port.20', JSON.stringify({
          crab: { owned: true }, dragon: { owned: true }, team: 2, manual: '2', wear: 'crab',
        }));
        return;
      }
      // 首波發同屬性讓 1P 集滿充能，之後補入輪替牌，供第二波選擇。
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) =>
        bytes.length === 60 ? bytes.fill(color) : bytes.map((_, i) => i % 4) });
    }, element);
    await page.goto('/');
    await press(page.locator('#school'));
    await expect(page.locator('.mastery b')).toHaveText('8 點');
    if (span) {
      await press(page.locator('[data-go="lesson"][data-skill="' + id + '"]'));
      await press(page.locator('[data-go="learn"]'));
    }
    await page.reload();
    await expect(page.locator('#currentSkill')).toContainText(title);
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    const lane = battle.locator('#lane0');
    const cards = lane.locator('.card');
    const skill = lane.locator('.thunder');
    const ready = async () => {
      await press(battle.locator('#skipCast'));
      await expect(battle.locator('#training')).toBeEnabled();
    };
    await ready();
    await expect(skill).toHaveText(['火', '冰', '雷'][element] + ' 12 / 20');
    await expect(battle.locator('#lane1 .thunder')).toHaveText('雷 12 / 20');
    for (const player of ['#lane0', '#lane1']) {
      const row = battle.locator(player + ' .card');
      await press(row.nth(1));
      await press(row.nth(2));
      await expect(row).toHaveCount(0);
    }
    await press(battle.locator('#advance'));
    await ready();
    await expect(skill).toHaveText(title);
    const row = await colors(cards);
    await press(skill);
    if (span) {
      await press(cards.nth(0));
      await expect(cards.nth(span)).toHaveClass(/skillLink/);
      await expect(cards.nth(3)).toHaveClass(/dim/);
      await press(cards.nth(3));
      await expect(cards.nth(3)).toHaveAttribute('aria-pressed', 'true');
    }
    await press(skill);
    await expect(skill).toHaveText(title);
    expect(await colors(cards)).toEqual(row);
    await press(skill);
    const steps = cascade(row, 0, span || undefined);
    const move = resolveMove(row, steps, true);
    if (span && !info.project.use.hasTouch) {
      await cards.nth(span).dragTo(cards.nth(0));
    } else {
      await press(cards.nth(0));
      if (span) await press(cards.nth(span));
    }
    await expect(cards).toHaveCount(row.length - move.count);
    await expect(battle.locator('#training')).toBeEnabled();
    await expect(lane.locator('.pairs')).toHaveText('◆◆');
    const charge = steps.flat().filter(i => row[i] === element).length;
    await expect(skill).toContainText(charge + ' / 20');
    await press(battle.locator('#book'));
    await expect(battle.locator('#activeRule')).toContainText(title);
    const counts = move.hits.map(hit => hit.count + ' 張').join(' → ');
    await expect(battle.locator('#report')).toContainText(title + '　' + counts + '　' + move.power + ' 點');
    await press(battle.locator('#guidebook button'));
    await press(battle.locator('#retry'));
    await expect(skill).toHaveText(title);
    expect(await colors(cards)).toEqual(row);
    if (id === 'frost') {
      // 先消耗兩次配對。等候收招時仍可接技，鍵盤取消不消耗充能。
      for (let i = 0; i < 2; i++) {
        await press(cards.nth(0));
        await press(cards.nth(1));
        await expect(cards).toHaveCount(row.length - 2 * (i + 1));
        await expect(battle.locator('#training')).toBeEnabled();
      }
      await expect(lane.locator('.accept')).toBeVisible();
      await press(skill);
      await expect(skill).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('KeyD');
      await expect(cards.first()).toHaveClass(/keypick/);
      await page.keyboard.press('Space');
      await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await expect(skill).toHaveText(title);
      await press(skill);
      await press(cards.nth(0));
      await press(cards.nth(2));
      await expect(cards).toHaveCount(row.length - 6);
      await expect(battle.locator('#training')).toBeEnabled();
      await expect(lane.locator('.pairs')).toHaveText('◇◇');
      await expect(skill).toBeDisabled();
    }
    await press(battle.locator('#training'));
    await press(battle.locator('#leave'));
    await expect(page.locator('[data-go="review"]')).toHaveCount(1);
    await press(page.locator('[data-go="review"]'));
    await expect(page.locator('#handType')).toContainText('第 1 波');
  });
}
