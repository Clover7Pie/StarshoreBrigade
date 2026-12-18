import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './site';
import { formHP } from '../../src/hunt/balance';
import { cascade, resolveMove } from '../../src/hunt/rules';

test.use({ reducedMotion: 'reduce' });
function healthAfter(boss: 'crab' | 'dragon', crew: number, damage: number) {
  const max = formHP(0, crew, boss);
  return Math.max(0, max - damage) + ' / ' + max;
}

const pressWith = (touch = false) => (target: Locator) => touch ? target.tap() : target.click();
const colors = (cards: Locator) => cards.evaluateAll(nodes =>
  nodes.map(node => Number(node.getAttribute('data-c'))));

test('同牌試劍可以試用未鍛造的劍，切換劍技不換手牌或消耗素材', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.goto('/');
  await expect(page.locator('[data-n="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.locator('#town').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  const before = await page.evaluate(() => localStorage.getItem('starshore.hunt.port.25'));
  await press(page.locator('#forge'));
  await press(page.locator('[data-go="trial"]'));
  await expect(page.locator('.dojoNote')).toContainText('潮甲巨蟹・雷 ＋25%、火 −25%');
  const cards = page.locator('#practiceHand .card');
  const row = await colors(cards);
  await expect(page.locator('#lastHand')).toBeHidden();
  for (const [id, a, b, chain, power] of [
    // 巨蟹弱雷抗火。三次原始火／雷各為 4／2、11／4、9／9，各色累計後取整。
    ['basic', 3, 10, 3, 17], ['crab', 4, 5, 5, 28], ['dragon', 11, 13, 5, 32],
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
  expect(await page.evaluate(() => localStorage.getItem('starshore.hunt.port.25'))).toBe(before);
});

test('同牌試招可比較三招，未解鎖仍能試用且不寫入進度', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.goto('/');
  const saved = () => page.evaluate(() => localStorage.getItem('starshore.hunt.port.25'));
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
  // 翼掃發給 1P 的前四張為火雷雷火。雷 2 點受抗性剩 1，合攏後火 4 點打 5。
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      bytes.fill(3);
      if (bytes.length === 120) bytes.set([0, 2, 2, 0], 10);
      return bytes;
    } });
  });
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
  const a = 1, b = 2;
  await press(cards.nth(a));
  await press(cards.nth(b));
  await expect(cards).toHaveCount(14);
  await expect(battle.locator('#dh')).toHaveText(healthAfter('dragon', 4, 6));
  await press(battle.locator('#book'));
  await expect(battle.locator('#report')).toContainText('火 4→5、雷 2→1');
  await press(battle.locator('#guidebook button'));
  await press(battle.locator('#training'));
  await press(battle.locator('#leave'));
  await press(page.locator('[data-go="review"]'));
  const practice = page.locator('#practiceHand .card');
  expect(await colors(practice)).toEqual(row);
  await expect(page.locator('#trialHint')).toContainText('當時');
  await expect(page.locator('.dojoNote')).toContainText('月冠白龍・火 ＋25%、雷 −25%');
  await expect(practice.nth(a)).toHaveClass(/suggest/);
  await expect(practice.nth(b)).toHaveClass(/suggest/);
  await press(practice.nth(a));
  await press(practice.nth(b));
  await expect(page.locator('[data-trial="basic"] small')).toHaveText('2 連　6 點');
  await press(page.locator('#newHand'));
  await press(page.locator('#lastHand'));
  await press(page.locator('[data-trial="dragon"]'));
  expect(await colors(practice)).toEqual(row);
  await press(page.locator('#back'));
  await expect(page.locator('.recap')).toContainText('已回港');
});

test('雙人巨蟹四階討伐，重試不重領，回港試劍與鍛造後帶劍再出發', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  // 只固定測試頁的亂數。中性冰牌在中間開縫後恰好清空，第四階必定抽到潮牌。
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(1) });
    Math.random = () => 0.1;
  });
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  // 固定兩排為千鳥，保持四波依序換階的傷害。
  await press(seat(page, 1));
  await press(choice(page, 'chidori'));
  await press(seat(page, 0)); // 鍛造時讓 1P 裝備赤潮劍。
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
    expect(new Set(await colors(cards))).toEqual(new Set([stage === 3 ? 4 : 1]));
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
  await expect(battle.locator('#lane0 .active')).toContainText('迅雷斬');
  await expect(battle.locator('#lane0 .who')).toContainText('千鳥');
});

const seat = (page: Page, index: number) => page.locator('[data-seat="' + index + '"]');
const choice = (page: Page, hero: string) => page.locator('[data-hero="' + hero + '"]');
async function equipOwned(page: Page, id: string, touch = false) {
  const press = pressWith(touch);
  await expect(page.locator('#worn')).toContainText('星岸旅劍');
  await press(page.locator('#worn'));
  await press(page.locator('[data-go="preview"][data-kind="' + id + '"]'));
  await press(page.locator('[data-go="wear"]'));
  await press(page.locator('#quests'));
}

test('新進度四人可同選夜月，手牌、生命、護符和充能按席位計算', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(3) });
  });
  await page.goto('/');
  await press(page.locator('.bossCard[data-kind="dragon"]'));
  await press(page.locator('[data-n="4"]'));
  await expect(page.locator('[data-seat]')).toHaveText([/1P.*千鳥/, /2P.*焰華/, /3P.*雪乃/, /4P.*夜月/]);
  for (const [id, job, active, passive] of [
    ['homura', '狂戰士', '爆炎斬', '燃燒'], ['yukino', '守護騎士', '冰晶護盾', '冰晶反擊'],
    ['chidori', '疾風劍士', '迅雷斬', '引雷'], ['yozuki', '血月魔劍士', '狂暴', '吸血'],
  ]) {
    await press(choice(page, id));
    for (const label of [job, active, passive]) await expect(page.locator('#profile')).toContainText(label);
  }
  await expect(page.locator('#profile')).toContainText('暗牌充能');
  await expect(page.locator('#profile')).toContainText('本波後續暗傷加倍');
  await expect(page.getByRole('img', { name: '夜月・血月魔劍士' })).toBeVisible();
  await seat(page, 1).press('Enter');
  await choice(page, 'yozuki').press('Space');
  await press(seat(page, 2));
  await press(choice(page, 'yozuki'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  await press(battle.locator('#skipCast'));
  await expect(battle.locator('#training')).toBeEnabled();
  await expect(battle.locator('.who')).toHaveText([/1P.*夜月/, /2P.*夜月/, /3P.*夜月/, /4P.*夜月/]);
  await expect(battle.locator('.passive')).toHaveText(Array(4).fill(/吸血/));
  await expect(battle.locator('.hearts')).toHaveText(Array(4).fill('♥ 12'));
  await expect(battle.locator('.pairs')).toHaveText(Array(4).fill('◆◆'));
  const skills = battle.locator('.active');
  await expect(skills).toHaveText(Array(4).fill(/狂暴.*暗 12 \/ 20/));
  await expect(skills.first()).toBeDisabled();
  const rows = (n: number) => battle.locator('#lane' + n + ' .card');
  await press(rows(0).nth(0));
  await press(rows(0).nth(1));
  await expect(skills.first()).toContainText('14 / 20');
  for (const id of [1, 2, 3]) {
    await press(rows(id).nth(1));
    await press(rows(id).nth(2));
    await expect(rows(id)).toHaveCount(0);
    // 空手仍能施放狂暴。這波先保留充能，直接追擊。
    await press(battle.locator('#lane' + id + ' .accept'));
  }
  await expect(skills).toHaveText([/14 \/ 20/, /20 \/ 20/, /20 \/ 20/, /20 \/ 20/]);
  await press(rows(0).nth(0));
  await press(rows(0).nth(1));
  await press(battle.locator('#lane0 .charm'));
  await expect(battle.locator('#advance')).toBeVisible();
  await expect(battle.locator('.hearts')).toHaveText(['♥ 7', '♥ 12', '♥ 12', '♥ 12']);
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await expect(battle.locator('#training')).toBeEnabled();
  await expect(skills).toHaveText([/16 \/ 20/, /20 \/ 20/, /20 \/ 20/, /20 \/ 20/]);
  await expect(battle.locator('.passive')).toHaveText(['吸血×5 0/15', ...Array(3).fill('吸血×0 0/15')]);
  await press(skills.nth(3));
  await page.keyboard.press('Digit4');
  await page.keyboard.press('Digit3');
  await expect(rows(3)).toHaveCount(await rows(2).count());
  await expect(skills).toHaveText([/16 \/ 20/, /20 \/ 20/, /暗×2 0 \/ 20/, /暗×2 0 \/ 20/]);
  await expect(battle.locator('.hearts')).toHaveText(['♥ 7', '♥ 12', '♥ 10', '♥ 10']);
  await expect(battle.locator('.passive')).toHaveText(['吸血×5 0/15', '吸血×0 0/15', '吸血×2 0/15', '吸血×2 0/15']);
  await press(rows(3).nth(1));
  await press(rows(3).nth(2));
  await expect(battle.locator('.hearts')).toHaveText(['♥ 7', '♥ 12', '♥ 10', '♥ 12']);
  await expect(battle.locator('#lane2 .passive')).toHaveText('吸血×2 0/15');
  await press(battle.locator('#retry'));
  await expect(skills.nth(3)).toContainText('20 / 20');
  await expect(battle.locator('.passive')).toHaveText(['吸血×5 0/15', ...Array(3).fill('吸血×0 0/15')]);
});

for (const [dojo, hero, title, suit, element] of [
  ['flame', 'chidori', '迅雷斬', '雷', 2], ['frost', 'homura', '爆炎斬', '火', 0],
  ['thunder', 'yukino', '冰晶護盾', '冰', 1],
] as const) {
  test('舊道場紀錄不覆蓋' + title + '，一鍵施放後仍可配對與重試', async ({ page }, info) => {
    const press = pressWith(info.project.use.hasTouch);
    await page.addInitScript((color) => {
      if (parent === window) {
        localStorage.setItem('starshore.hunt.port.20', JSON.stringify({
          crab: { owned: true }, dragon: { owned: true }, team: 2, manual: '2', wear: 'crab',
        }));
        return;
      }
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) =>
        bytes.length === 60 ? bytes.fill(color) : bytes.map((_, i) => i % 4) });
      Math.random = () => 0;
    }, element);
    await page.goto('/');
    await press(page.locator('#school'));
    await expect(page.locator('.mastery b')).toHaveText('8 點');
    if (dojo !== 'thunder') {
      await press(page.locator('[data-go="lesson"][data-skill="' + dojo + '"]'));
      await press(page.locator('[data-go="learn"]'));
    }
    await page.reload();
    await expect(page.locator('#currentSkill')).toHaveAttribute('data-skill', dojo);
    await press(choice(page, hero));
    // 舊劍只配給原本 1P 的角色。更換角色時自行裝上已取得的赤潮劍。
    if (hero !== 'chidori') await equipOwned(page, 'crab', info.project.use.hasTouch);
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    const lane = battle.locator('#lane0');
    const cards = lane.locator('.card');
    const skill = lane.locator('.active');
    const ready = async () => {
      await press(battle.locator('#skipCast'));
      await expect(battle.locator('#training')).toBeEnabled();
    };
    await ready();
    await expect(skill).toContainText(suit + ' 12 / 20');
    await expect(battle.locator('#lane1 .active')).toContainText('火 12 / 20');
    for (const player of ['#lane0', '#lane1']) {
      const row = battle.locator(player + ' .card');
      await press(row.nth(1));
      await press(row.nth(2));
      await expect(row).toHaveCount(0);
      if (hero === 'homura') await press(battle.locator(player + ' .accept'));
    }
    await press(battle.locator('#advance'));
    await ready();
    await expect(skill).toContainText(title);
    await expect(skill).toContainText('20 / 20');
    await expect(battle.locator('#lane1 .active')).toContainText(element === 0 ? '20 / 20' : '12 / 20');
    const row = await colors(cards);
    const chained = hero === 'chidori' ? row.findIndex((v, i) => v === element && cascade(row, i).length > 1) : -1;
    const steps = cascade(row, chained >= 0 ? chained : row.indexOf(element));
    const move = resolveMove(row, steps, true);
    if (hero === 'chidori') await skill.press('Enter');
    else await press(skill);
    await page.keyboard.press('Digit1');
    await expect(cards).toHaveCount(hero === 'chidori' ? row.length - move.count : row.length);
    await expect(battle.locator('#training')).toBeEnabled();
    await expect(lane.locator('.pairs')).toHaveText('◆◆');
    const charge = hero === 'chidori' ? steps.flat().filter(i => row[i] === element).length : 0;
    await expect(skill).toContainText(suit + ' ' + charge + ' / 20');
    await press(battle.locator('#book'));
    await expect(battle.locator('#activeRule')).toContainText(title);
    const counts = move.hits.map(hit => hit.count + ' 張').join(' → ');
    await expect(battle.locator('#report')).toContainText(hero === 'homura'
      ? '爆炎斬　燒掉 8 張，首領抽回 8 張　12 點' : hero === 'yukino'
        ? '冰晶護盾　' + row.filter(c => c === element).length + ' 張冰牌'
        : title + '　' + counts + '　11 點');
    await press(battle.locator('#guidebook button'));
    await press(battle.locator('#retry'));
    await expect(skill).toContainText('20 / 20');
    expect(await colors(cards)).toEqual(row);
    await press(cards.nth(0));
    await expect(cards.nth(1)).toHaveClass(/swordLink/);
    await press(cards.nth(1));
    await expect(cards).toHaveCount(row.length - 2);
    await expect(battle.locator('#training')).toBeEnabled();
    const target = lane.locator('.card[data-c="2"]').first();
    await press(target);
    if (hero === 'chidori') await expect(target).toHaveAccessibleName(/引雷/);
    else await expect(target).not.toHaveAccessibleName(/引雷/);
    await press(battle.locator('#training'));
    await press(battle.locator('#leave'));
    await press(page.locator('[data-go="review"]'));
    await expect(page.locator('#handType')).toContainText('第 1 波');
  });
}

for (const boss of ['crab', 'dragon'] as const) {
  test('千鳥優先斬可連消雷牌，四連' + (boss === 'crab' ? '震碎巨蟹牌陣' : '合力破月'), async ({ page }, info) => {
    const press = pressWith(info.project.use.hasTouch);
    // 雙人首波全冰打 104，第二波全雷打 160／96。依第三波牌路回推前兩波的補牌位置，
    // 正數是第二波補牌，負數 -n 是第一波補牌的索引 n。
    const slots = boss === 'crab'
      ? [[40, 41, -18, 30, 31, 50, 7, 51, 20, 21, 60], [80, 81, -21, 19, 22, 59, 8, 62, 9, 12, 69]]
      : [[-83, -84, -9, -85, -86, -91, -81, -92, -93, -94, -95], [6, 7, -11, 8, 9, 10, -82, 11, 12, 13, 14]];
    const opening = [2, 0, 1, 0, 1, 2, 1, 0, 1, 0, 3];
    await page.addInitScript(({ slots, opening, boss }) => {
      if (parent === window) return;
      Math.random = () => 0;
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
        bytes.fill(2);
        if (bytes.length === 60) bytes.forEach((_, i) => {
          const first = boss === 'crab' ? i % 10 < 3 || i % 10 > 6 : i >= 10 && i < 30 && i % 10 < 9 || i >= 40 && i % 10 > 0;
          if (first) bytes[i] = 1;
        });
        for (const row of slots) row.forEach((slot, i) => {
          if (bytes.length === (slot < 0 ? 18 : 22) ** 2 * 2) bytes[Math.abs(slot)] = opening[i];
        });
        return bytes;
      } });
    }, { slots, opening, boss });
    await page.goto('/');
    await press(page.locator('.bossCard[data-kind="' + boss + '"]'));
    await press(page.locator('[data-n="2"]'));
    await press(seat(page, 1));
    await press(choice(page, 'chidori'));
    await expect(page.getByRole('img', { name: '千鳥・疾風劍士' })).toBeVisible();
    await press(page.locator('#teamMode'));
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    const rows = [battle.locator('#lane0'), battle.locator('#lane1')];
    const ready = async () => {
      await press(battle.locator('#skipCast'));
      await expect(battle.locator('#training')).toBeEnabled();
    };
    for (let i = 0; i < 2; i++) {
      await ready();
      for (const row of rows) {
        await press(row.locator('.card').nth(1));
        await press(row.locator('.card').nth(2));
      }
      await press(battle.locator('#advance'));
    }
    await ready();
    const hand = rows[0].locator('.card');
    await expect(rows[0]).toHaveAccessibleName(/1P 千鳥・疾風劍士（電／雷牌）/);
    const before = await colors(hand);
    expect(before.slice(0, opening.length)).toEqual(opening);
    await press(rows[0].locator('.active'));
    await expect(battle.locator('#training')).toBeEnabled();
    expect(await colors(hand)).toEqual([2, ...before.slice(10)]);
    await expect(rows[0].locator('.active')).toContainText('雷 1 / 20');
    await expect(rows[0].locator('.pairs')).toHaveText('◆◆');
    if (boss === 'dragon') {
      await expect(battle.locator('#round')).toContainText('1P 裂月');
      await press(rows[1].locator('.active'));
      await expect(battle.locator('#round')).toContainText('合力破月');
    }
    await press(battle.locator('#book'));
    await expect(battle.locator('#report')).toContainText('迅雷斬　1 張 → 2 張 → 2 張 → 2 張 → 2 張　' + (boss === 'crab' ? 18 : 23) + ' 點');
    await expect(battle.locator('#report')).toContainText(boss === 'crab' ? '震碎 10 張' : '1P 4 連、2P 4 連');
    if (boss === 'crab') await expect(battle.locator('#report')).toContainText(/下招追加(減少|不變)/);
    await press(battle.locator('#guidebook button'));
    await press(battle.locator('#retry'));
    expect(await colors(hand)).toEqual(before);
    await expect(rows[0].locator('.active')).toContainText('雷 20 / 20');
    await expect(battle.locator('#round')).not.toContainText('合力破月');
  });
}

for (const boss of ['crab', 'dragon'] as const) {
  test('雙焰華接招，' + (boss === 'crab' ? '漲潮浪湧' : '滿月咆哮') + '路徑優先，補位後重查並可重試', async ({ page }, info) => {
    const press = pressWith(info.project.use.hasTouch);
    // 第一波兩排全火，每排 52 火傷加追擊 18，套用弱抗各打 52／87。
    // 第二波出招後剩 84／150 張，按下一招（含追加）安排路徑內 5 火、外 6 火。
    const crab = boss === 'crab';
    const inside = crab ? [31, 33, 40, 41, 42] : [31, 33, 42, 47, 51];
    const outside = [24, 25, 26, 27, 28, 29];
    const reserves = crab ? [7, 9, 16, 18, 20] : [8, 11, 20, 25, 29];
    await page.addInitScript(({ crab, reserves }) => {
      if (parent === window) return;
      Math.random = () => 0;
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
        if (bytes.length === 60) return bytes.map((_, i) => {
          const dealt = crab ? i % 10 < 3 || i % 10 > 6 : i >= 10 && i < 30 && i % 10 < 9 || i >= 40 && i % 10 > 0;
          return dealt ? 0 : 1;
        });
        const cards = bytes.map((_, i) => 1 + i % 3);
        if (bytes.length === 18 ** 2 * 2) {
          for (const slot of [...reserves, 0, 1, 2, 3, 4, 5]) cards[slot] = 0;
        }
        return cards;
      } });
    }, { crab, reserves });
    await page.goto('/');
    await press(page.locator('.bossCard[data-kind="' + boss + '"]'));
    await press(page.locator('[data-n="2"]'));
    await press(choice(page, 'homura'));
    await expect(page.getByRole('img', { name: '焰華・狂戰士' })).toBeVisible();
    await expect(page.locator('#profile')).toContainText('火牌充能');
    await press(page.locator('#teamMode'));
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    const ready = async () => {
      await press(battle.locator('#skipCast'));
      await expect(battle.locator('#training')).toBeEnabled();
    };
    const rows = [battle.locator('#lane0'), battle.locator('#lane1')];
    const skills = battle.locator('.active');
    const deck = () => battle.locator('#rivalCards [data-suit]').evaluateAll(nodes =>
      nodes.map(node => Number(node.getAttribute('data-suit'))));
    await ready();
    await expect(rows[0]).toHaveAccessibleName(/焰華・狂戰士（火）/);
    await expect(battle.locator('.passive')).toHaveText(['燃燒', '燃燒']);
    for (const lane of rows) {
      await press(lane.locator('.card').nth(1));
      await press(lane.locator('.card').nth(2));
      await press(lane.locator('.accept'));
    }
    await expect(battle.locator('#advance')).toBeVisible();
    await expect(battle.locator('#dh')).toHaveText(healthAfter(boss, 2, crab ? 104 : 174));
    await press(battle.locator('#book'));
    await expect(battle.locator('#report')).toContainText(crab ? '39 點（倍率前燃燒 ＋18 點），追擊 13 點' : '65 點（倍率前燃燒 ＋18 點），追擊 22 點');
    await press(battle.locator('#guidebook button'));
    await press(battle.locator('#advance'));
    await ready();
    const hand = rows[0].locator('.card'), before = await colors(hand);
    const start = await deck();
    expect(start).toHaveLength(crab ? 84 : 150);
    expect(start.flatMap((v, i) => v === 0 ? [i] : [])).toEqual([...outside, ...inside].sort((a, b) => a - b));
    await press(skills.first());
    await page.keyboard.press('Digit1');
    await expect(skills).toHaveText([/火 0 \/ 20/, /火 20 \/ 20/]);
    const burnt = [...inside, ...outside.slice(0, 3)];
    const fresh = [1, 2, 3, 1, 2, 3, 1, 2];
    expect(await deck()).toEqual([...start.filter((_, i) => !burnt.includes(i)), ...fresh]);
    await expect(battle.locator('#dh')).toHaveText(healthAfter(boss, 2, crab ? 116 : 194));
    await page.keyboard.press('Digit2');
    await expect(battle.locator('#training')).toBeEnabled();
    await expect(battle.locator('#dh')).toHaveText(healthAfter(boss, 2, crab ? 120 : 201));
    await expect(skills).toHaveText([/火 0 \/ 20/, /火 0 \/ 20/]);
    await expect(battle.locator('.pairs')).toHaveText(['◆◆', '◆◆']);
    expect(await colors(hand)).toEqual(before);
    expect(await deck()).toEqual([...start.filter(v => v !== 0), ...fresh, 3, 1, 2]);
    await press(battle.locator('#field'));
    await expect(battle.locator('#zoomNew')).toHaveText('新增留存 11 張');
    await expect(battle.locator('#zoomText')).toContainText('本波新增 11 張，燒掉 11 張');
    await expect(battle.locator('#zoomText')).toContainText(crab ? '漲潮浪湧　每人 22 張（含追加 2 張）' : '滿月咆哮　每人 26 張（含追加 4 張）');
    await press(battle.locator('#gridDialog form button'));
    await press(battle.locator('#book'));
    await expect(battle.locator('#report')).toContainText('爆炎斬　燒掉 3 張，首領抽回 3 張　' + (crab ? 4 : 7) + ' 點');
    await press(battle.locator('#guidebook button'));
    await press(battle.locator('#retry'));
    expect(await deck()).toEqual(start);
    expect(await colors(hand)).toEqual(before);
    await expect(skills).toHaveText([/火 20 \/ 20/, /火 20 \/ 20/]);
    await expect(battle.locator('#dh')).toHaveText(healthAfter(boss, 2, crab ? 104 : 174));
    await press(rows[1].locator('.who'));
    await expect(skills.nth(1)).toContainText('火 0 / 20');
    // 電腦會接著配對，從明細核對第一招，避免讀到下一段傷害後的生命。
    await press(rows[1].locator('.who'));
    await press(battle.locator('#book'));
    await expect(battle.locator('#report .recap + p')).toHaveText([
      crab ? '防禦 6 格，剩牌 22 張，框外 16 張。' : '防禦 6 格，剩牌 24 張，框外 18 張。',
      '爆炎斬　燒掉 8 張，首領抽回 8 張　' + (crab ? 12 : 20) + ' 點',
    ]);
  });
}

test('焰華手上仍有火，首領無火時按鍵不扣充能', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      bytes.fill(1);
      if (bytes.length === 60) for (const i of [0, 10, 20, 30, 40, 50, 1, 11, 28]) bytes[i] = 0;
      return bytes;
    } });
  });
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  await press(choice(page, 'homura'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  await press(battle.locator('#skipCast'));
  const lane = battle.locator('#lane0');
  await press(lane.locator('.card').nth(1));
  await press(lane.locator('.card').nth(2));
  await expect(battle.locator('#training')).toBeEnabled();
  await expect(lane.locator('.active')).toContainText('陣無火牌 20 / 20');
  await expect(lane.locator('.active')).toBeDisabled();
  await page.keyboard.press('Digit1');
  await expect(lane.locator('.card[data-c="0"]')).toHaveCount(1);
  await expect(lane.locator('.active')).toContainText('20 / 20');
  await expect(battle.locator('#rivalCount')).toHaveText('40 張'); // 原始 22 火傷含燃燒，抗性後補 16 張。
});

test('兩次配對後可一鍵施放並另外選牌援護，取消援護不消耗次數', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      bytes.fill(0);
      // 1P 雙鉗：八張暗牌連成一段，第一對消光這段。末十張可再配一對，留一張暗牌。
      const first = [3, 3, 3, 3, 3, 3, 3, 3, 0, 1, 2, 0, 2, 3, 1, 2, 1, 0];
      [0, 10, 20, 30, 40, 50, 1, 11, 21, 9, 19, 29, 39, 49, 59, 8, 18, 28]
        .forEach((id, i) => { bytes[id] = first[i]; });
      return bytes;
    } });
  });
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  await press(choice(page, 'yozuki'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  await press(battle.locator('#skipCast'));
  const lane = battle.locator('#lane0'), cards = lane.locator('.card');
  await expect(battle.locator('#lane1 .pairs')).toHaveText('✓');
  await press(cards.nth(1));
  await press(cards.nth(2));
  await expect(cards).toHaveCount(10);
  await press(cards.first());
  await press(cards.last());
  await expect(lane.locator('.help')).toBeVisible();
  await expect(lane.locator('.pairs')).toHaveText('◇◇');
  const active = lane.locator('.active');
  await expect(active).toBeEnabled();
  await press(lane.locator('.help'));
  await expect(active).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(active).toBeEnabled();
  await page.keyboard.press('Digit1');
  await expect(cards).toHaveCount(8);
  await expect(active).toContainText('暗×2 0 / 20');
  await expect(lane.locator('.pairs')).toHaveText('◇◇');
  await press(lane.locator('.help'));
  await expect(cards).toHaveCount(8);
  const before = await colors(cards);
  await press(lane.locator('.card[data-c="3"]'));
  await expect(cards).toHaveCount(7);
  await expect(lane.locator('.passive')).toHaveText('吸血×1 2/15');
  await press(lane.locator('.accept'));
  await expect(battle.locator('#advance')).toBeVisible();
  expect(await colors(cards)).toEqual(before.filter(c => c !== 3));
  await expect(active).toContainText('1 / 20');
  await expect(lane.locator('.passive')).toHaveText('吸血×2 2/15');
  await press(battle.locator('#book'));
  await expect(battle.locator('#report')).toContainText('狂暴　付 2 血');
  await expect(battle.locator('#report')).toContainText('2P 援護斬　1 張　2 點');
  await expect(battle.locator('#report')).toContainText('有效暗傷 2 點，回復 0 血');
});

test('夜月跨波累積 14 點後以赤潮劍補 1 點，重試開狂暴只加倍暗傷，回港重開歸零', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window) {
      localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
        team: 2, manual: '2', party: ['yozuki', 'chidori'], crab: { owned: true }, wear: 'crab',
      }));
      return;
    }
    // 前兩波雙鉗各發給 1P 八暗，其餘中性冰牌。第三波漲潮浪湧以暗、冰起手。
    const dark = [[0, 10, 20, 30, 40, 50, 1, 11, 3, 25, 53], [6, 16, 26, 8, 36], [68]];
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      bytes.fill(1);
      for (const i of dark.shift() ?? []) bytes[i] = 3;
      return bytes;
    } });
  });
  await page.goto('/');
  const battle = page.frameLocator('iframe'), lane = battle.locator('#lane0');
  const passive = lane.locator('.passive'), life = lane.locator('.hearts'), active = lane.locator('.active');
  const start = async () => {
    await press(battle.locator('#skipCast'));
    await expect(battle.locator('#training')).toBeEnabled();
  };
  const pair = async (id: number, index: number) => {
    const cards = battle.locator('#lane' + id + ' .card');
    await press(cards.nth(index));
    await press(cards.nth(index + 1));
    await expect(battle.locator('#training')).toBeEnabled();
  };
  await press(page.locator('[data-go="start"]'));
  await start();
  for (const wave of [1, 2]) {
    await pair(0, 1);
    await expect(passive).toHaveText(wave === 1 ? '吸血×0 0/15' : '吸血×0 14/15');
    await pair(0, 0);
    await press(lane.locator('.accept'));
    await pair(1, 1);
    await press(battle.locator('#advance'));
    await start();
    await expect(passive).toHaveText(wave === 1 ? '吸血×2 0/15' : '吸血×4 14/15');
  }
  await expect(life).toHaveText('♥ 6');
  await pair(0, 0);
  await expect(battle.locator('#dh')).toHaveText(healthAfter('crab', 2, 144));
  await expect(life).toHaveText('♥ 7');
  await expect(passive).toHaveText('吸血×3 0/15');
  await press(battle.locator('#retry'));
  await expect(life).toHaveText('♥ 6');
  await expect(passive).toHaveText('吸血×4 14/15');
  await press(active);
  await page.keyboard.press('Digit1');
  await expect(life).toHaveText('♥ 4');
  await expect(passive).toHaveText('吸血×6 14/15');
  await expect(active).toContainText('暗×2 0 / 20');
  await pair(0, 0);
  await expect(battle.locator('#dh')).toHaveText(healthAfter('crab', 2, 145));
  await expect(life).toHaveText('♥ 5');
  await expect(passive).toHaveText('吸血×5 1/15');
  await press(battle.locator('#book'));
  await expect(battle.locator('#report')).toContainText('第 1 段 暗傷 2 點（有效，回復 1 血）');
  await press(battle.locator('#guidebook button'));
  await pair(0, 1);
  await pair(1, 1);
  await press(battle.locator('#advance'));
  await start();
  await expect(active).toContainText('暗 1 / 20');
  await expect(passive).toHaveText('吸血×5 1/15');
  await press(battle.locator('#training'));
  await press(battle.locator('#leave'));
  await press(page.locator('#quests'));
  await press(page.locator('[data-go="start"]'));
  await start();
  await expect(life).toHaveText('♥ 12');
  await expect(passive).toHaveText('吸血×0 0/15');
  await expect(active).toContainText('暗 12 / 20');
});

test('滿充能無對應牌保留 20 點，電腦隊友有目標才會出招', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      // 巨蟹首波兩側發全冰，留中間火牌。雙反擊後牌陣 140 張，第二波僅 2P 末張是冰。
      if (bytes.length === 60) return bytes.map((_, i) => i % 10 < 3 || i % 10 > 6 ? 1 : 0);
      bytes.fill(0);
      bytes[85] = 1;
      return bytes;
    } });
  });
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  for (const id of [0, 1]) {
    await press(seat(page, id));
    await press(choice(page, 'yukino'));
  }
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  await press(battle.locator('#skipCast'));
  const cards = battle.locator('#lane0 .card');
  await press(cards.nth(1));
  await press(cards.nth(2));
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await expect(battle.locator('#lane1 .pairs')).toHaveText('✓');
  const skill = battle.locator('#lane0 .active');
  await expect(skill).toBeDisabled();
  await expect(skill).toContainText('無冰牌 20 / 20');
  const row = await colors(cards);
  await page.keyboard.press('Digit1');
  expect(await colors(cards)).toEqual(row);
  await expect(skill).toContainText('20 / 20');
  await expect(battle.locator('#lane1 .active')).toContainText('冰 0 / 20');
  await expect(battle.locator('#lane1 .danger')).toHaveText('守住 7 格');
  await press(battle.locator('#book'));
  await expect(battle.locator('#report .recap + p').last()).toContainText('冰晶護盾　1 張冰牌，防禦 ＋1 格');
});

test('縮編後完成一波並回港，重開換委託仍保留四席的選角與操作方式', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent !== window) Object.defineProperty(crypto, 'getRandomValues', {
      value: (bytes: Uint8Array) => bytes.fill(2),
    });
  });
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-n="4"]'));
  await expect(page.locator('#teamMode')).toHaveText('全員手動');
  await expect(page.locator('#seatMode')).toHaveCount(0);
  for (const [index, id] of ['yukino', 'chidori', 'yozuki', 'chidori'].entries()) {
    await press(seat(page, index));
    await press(choice(page, id));
  }
  const toggle = page.getByRole('button', { name: '將 4P 交給電腦' });
  await expect(toggle).toBeInViewport({ ratio: 1 });
  await press(toggle);
  const seats = page.locator('[data-seat]');
  const expected = [/1P 手動.*雪乃/, /2P 手動.*千鳥/, /3P 手動.*夜月/, /4P 電腦.*千鳥/];
  await expect(seats).toHaveText(expected);
  await expect(page.locator('#teamMode')).toHaveText('混合隊伍');
  await press(page.locator('[data-n="2"]'));
  await expect(page.locator('#teamMode')).toHaveText('全員手動');
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  await press(battle.locator('#skipCast'));
  for (const id of [0, 1]) {
    const cards = battle.locator('#lane' + id + ' .card');
    await press(cards.nth(1));
    await press(cards.nth(2));
  }
  await expect(battle.locator('#advance')).toBeVisible();
  await press(battle.locator('#training'));
  await press(battle.locator('#leave'));
  await press(page.locator('#quests'));
  await page.reload();
  await expect(seats).toHaveText(expected.slice(0, 2));
  await press(page.locator('[data-n="4"]'));
  await press(page.locator('.bossCard[data-kind="dragon"]'));
  await page.reload();
  await expect(seats).toHaveText(expected);
  await press(page.locator('[data-go="start"]'));
  await expect(battle.locator('html')).toHaveAttribute('data-boss', 'dragon');
  await expect(battle.locator('.who')).toHaveText([/1P 雪乃/, /2P 千鳥 手動/, /3P 夜月 手動/, /4P 千鳥 電腦/]);
  await expect(battle.locator('.active')).toHaveText([/冰晶護盾.*12 \/ 20/, /迅雷斬.*12 \/ 20/, /狂暴.*12 \/ 20/, /迅雷斬/]);
});

for (const [version, wear, blade, span] of [
  ['20', 'crab', '赤潮劍', 1], ['21', 'dragon', '月華劍', 2],
] as const) {
  test('第 ' + version + ' 版存檔保留熟練度、討伐紀錄與' + blade + '，只補缺漏或無效席位', async ({ page }, info) => {
    const press = pressWith(info.project.use.hasTouch);
    await page.addInitScript(({ version, wear }) => {
      if (parent !== window) {
        Object.defineProperty(crypto, 'getRandomValues', {
          // 雙鉗自上往下夾入，前三張各異色，測試兩種劍技的距離。
          value: (bytes: Uint8Array) => bytes.map((_, i) => Math.floor(i / 10) % 4),
        });
        return;
      }
      if (localStorage.getItem('starshore.hunt.port.25')) return;
      localStorage.setItem('starshore.hunt.port.' + version, JSON.stringify({
        crab: { ore: 5, core: 2, owned: true, wins: 3, skips: 1, best: 8 },
        dragon: { owned: true }, team: 2, manual: '2', wear, skill: 'frost',
        party: version === '21' ? ['yozuki', 'toString', 'yozuki'] : undefined,
      }));
    }, { version, wear });
    await page.goto('/');
    await press(page.locator('[data-n="4"]'));
    await expect(page.locator('[data-seat]')).toHaveText(version === '21'
      ? [/1P 手動.*夜月/, /2P 手動.*焰華/, /3P 手動.*夜月/, /4P 手動.*夜月/]
      : [/1P 手動.*千鳥/, /2P 手動.*焰華/, /3P 手動.*雪乃/, /4P 手動.*夜月/]);
    await expect(page.locator('#worn')).toContainText(blade);
    await choice(page, 'homura').press('Space');
    await equipOwned(page, wear, info.project.use.hasTouch);
    await page.reload();
    await expect(page.locator('#worn')).toContainText(blade);
    await expect(page.locator('#currentSkill')).toContainText('霜月斬');
    await expect(page.locator('.quest h2')).toContainText('討伐 3 次跳階 1 次');
    await press(page.locator('#forge'));
    await expect(page.locator('.recipe b')).toHaveText(['5', '2']);
    await press(page.locator('#school'));
    await expect(page.locator('.mastery b')).toHaveText('15 點');
    await press(page.locator('#quests'));
    await press(page.locator('[data-go="start"]'));
    const battle = page.frameLocator('iframe');
    await press(battle.locator('#skipCast'));
    await expect(battle.locator('#lane0 .active')).toContainText('爆炎斬');
    const cards = battle.locator('#lane0 .card');
    await press(cards.first());
    await expect(cards.nth(span)).toHaveClass(/swordLink/);
    await expect(cards.nth(3 - span)).not.toHaveClass(/swordLink/);
  });
}

test('無法寫入時提示僅本次有效，照常編成出發', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); };
  });
  await page.goto('/');
  await press(choice(page, 'yozuki'));
  await expect(page.locator('#saveState')).toContainText('僅本次有效');
  await expect(page.locator('#saveState')).toBeInViewport();
  await press(page.locator('[data-go="start"]'));
  await expect(page.frameLocator('iframe').locator('#lane0 .active')).toContainText('狂暴');
});

test('同角接手不補出電腦動作，保留手牌、配對次數、血量、護符和充能，重開沿用操作方式', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent !== window) Object.defineProperty(crypto, 'getRandomValues', {
      value: (bytes: Uint8Array) => bytes.fill(2),
    });
  });
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.goto('/');
  for (const index of [1, 2]) {
    await press(seat(page, index));
    await press(choice(page, 'chidori'));
  }
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  const two = battle.locator('#lane1');
  const cards = two.locator('.card');
  await press(battle.locator('#skipCast'));
  for (const index of [0, 2]) {
    const row = battle.locator('#lane' + index + ' .card');
    await press(row.nth(1));
    await press(row.nth(2));
  }
  for (let i = 0; i < 2; i++) {
    await press(cards.first());
    await press(cards.nth(1));
  }
  await press(two.locator('.charm'));
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await press(cards.first());
  await press(cards.nth(1));
  await expect(battle.locator('#training')).toBeEnabled();
  const hand = await colors(cards);
  const checkPlayer = async () => {
    expect(await colors(cards)).toEqual(hand);
    await expect(two.locator('.pairs')).toHaveText('◆◇');
    await expect(two.locator('.hearts')).toHaveText('♥ 7');
    await expect(two.locator('.active')).toContainText('雷 18 / 20');
    await expect(two.locator('.charm')).toHaveText('已用');
  };
  await checkPlayer();
  // 暫停遊戲時鐘，讓 2P 在電腦還沒出手前接手，3P 繼續由電腦操作。
  await page.clock.pauseAt(new Date(start.getTime() + 60_000));
  await press(battle.locator('#partner'));
  await press(two.locator('.who'));
  await page.clock.runFor(5000);
  await expect(battle.locator('#lane2 .pairs')).toHaveText('✓');
  await checkPlayer();
  await press(battle.locator('#book'));
  await expect(battle.locator('#report p').filter({ hasText: '迅雷斬' })).toHaveCount(1);
  await press(battle.locator('#guidebook button'));
  await page.clock.resume();
  await page.reload();
  await expect(page.locator('[data-seat]')).toHaveText([/1P 手動.*千鳥/, /2P 手動.*千鳥/, /3P 電腦.*千鳥/]);
  await press(page.locator('[data-go="start"]'));
  await expect(battle.locator('#lane1 .hearts')).toHaveText('♥ 12');
  await expect(two.locator('.pairs')).toHaveText('◆◆');
  await expect(two.locator('.active')).toContainText('雷 12 / 20');
  await expect(two.locator('.charm')).toHaveText('護符');
});

test('雪乃以五冰開盾，護符追擊可重試，消冰後仍守 11 格並反擊 7 點', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  const hand = [3, 3, 1, 1, 1, 1, 1, 3, ...Array(10).fill(0), 2, 2, 2, 2];
  await page.addInitScript(hand => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === 60) return bytes.fill(1);
      // 首波剩 24 張，再抽 110 張。按第二波漲潮浪湧含追加兩張排好 1P 手牌。
      bytes.fill(0);
      [106, 107, 108, 109, 96, 97, 17, 98, 99, 100, 101, 102, 103, 104, 57, 105, 86, 87, 88, 89, 90, 91]
        .forEach((slot, index) => { bytes[slot] = hand[index]; });
      return bytes;
    } });
  }, hand);
  await page.goto('/');
  await press(page.locator('[data-n="2"]'));
  await press(choice(page, 'yukino'));
  await expect(page.getByRole('img', { name: '雪乃・守護騎士' })).toBeVisible();
  await expect(page.locator('#profile')).toContainText('冰牌充能');
  await press(seat(page, 1));
  await press(choice(page, 'chidori'));
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  const lane = battle.locator('#lane0'), cards = lane.locator('.card');
  const pair = async (seat: number, index: number) => {
    const row = battle.locator('#lane' + seat + ' .card');
    await press(row.nth(index));
    await press(row.nth(index + 1));
    await expect(battle.locator('#training')).toBeEnabled();
  };
  await press(battle.locator('#skipCast'));
  await pair(0, 1);
  await pair(1, 1);
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await expect(lane).toHaveAccessibleName(/雪乃・守護騎士（冰）/);
  const shield = lane.locator('.active');
  await shield.press('Enter');
  await expect(battle.locator('.danger')).toHaveText(['框外 11 張', '框外 16 張']);
  expect(await colors(cards)).toEqual(hand);
  await pair(0, 3);
  await expect(shield).toContainText('冰 5 / 20');
  await expect(lane.locator('.danger')).toHaveText('框外 3 張');
  await press(lane.locator('.charm'));
  await expect(lane.locator('.danger')).toHaveText('守住 14 格');
  await expect(battle.locator('#dh')).toHaveText(healthAfter('crab', 2, 135));
  await pair(1, 1);
  await press(battle.locator('#retry'));
  await expect(battle.locator('#dh')).toHaveText(healthAfter('crab', 2, 110));
  await expect(lane.locator('.charm')).toHaveText('護符');
  await expect(shield).toContainText('20 / 20');
  await expect(lane.locator('.danger')).toHaveText('框外 16 張');
  expect(await colors(cards)).toEqual(hand);
  await press(shield);
  await pair(0, 9);
  await expect(lane.locator('.danger')).toHaveText('框外 1 張');
  await pair(0, 3);
  await expect(cards).toHaveCount(4);
  await expect(lane.locator('.danger')).toHaveText('守住 11 格');
  await expect(lane.locator('.passive')).toHaveText('冰晶反擊 7');
  await expect(battle.locator('#dh')).toHaveText(healthAfter('crab', 2, 140)); // 18 火傷取 13，加 17 中性傷害。
  await pair(1, 1);
  await expect(battle.locator('#dh')).toHaveText(healthAfter('crab', 2, 195)); // 2P 火傷 64 取 48，反擊 7。
  await press(battle.locator('#book'));
  await expect(battle.locator('#report')).toContainText('防禦 11 格，剩牌 4 張，框外 0 張。冰晶反擊 7 點');
  await press(battle.locator('#guidebook button'));
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await expect(lane.locator('.danger')).toHaveText('框外 20 張');
});

test('雙雪乃開盾入框仍可配對，全員收招才合計反擊，白龍存活才咆哮', async ({ page }, info) => {
  const press = pressWith(info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent !== window) Object.defineProperty(crypto, 'getRandomValues', {
      value: (bytes: Uint8Array) => bytes.fill(1),
    });
  });
  await page.goto('/');
  await press(page.locator('.bossCard[data-kind="dragon"]'));
  await press(page.locator('[data-n="2"]'));
  for (const id of [0, 1]) {
    await press(seat(page, id));
    await press(choice(page, 'yukino'));
  }
  await press(page.locator('#teamMode'));
  await press(page.locator('[data-go="start"]'));
  const battle = page.frameLocator('iframe');
  const pair = async (id: number, index = 1) => {
    const row = battle.locator('#lane' + id + ' .card');
    await press(row.nth(index));
    await press(row.nth(index + 1));
    await expect(battle.locator('#training')).toBeEnabled();
  };
  const life = battle.locator('#dh'), shield = battle.locator('#lane0 .active');
  await press(battle.locator('#skipCast'));
  await pair(0);
  await expect(life).toHaveText(healthAfter('dragon', 2, 52));
  await pair(1);
  await expect(life).toHaveText(healthAfter('dragon', 2, 116));
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await press(shield);
  await expect(battle.locator('.danger')).toHaveText(['守住 30 格', '框外 18 張']);
  await expect(battle.locator('.pairs')).toHaveText(['◆◆', '◆◆']);
  await pair(0, 0);
  await expect(battle.locator('#lane0 .accept')).toHaveText('追擊');
  await pair(0);
  await pair(1);
  await expect(life).toHaveText(healthAfter('dragon', 2, 266));
  await press(battle.locator('#book'));
  await expect(battle.locator('#report')).toContainText('冰晶反擊 30 點');
  await expect(battle.locator('#report')).toContainText('冰晶反擊 6 點');
  await press(battle.locator('#guidebook button'));
  await press(battle.locator('#advance'));
  await press(battle.locator('#skipCast'));
  await pair(0, 0);
  await pair(0);
  // 2P ?????????????????????
  await press(battle.locator('#lane1 .active'));
  await pair(1, 0);
  await press(battle.locator('#lane1 .accept'));
  await expect(battle.locator('#advance')).toBeVisible();
  await expect(life).toHaveText(/^[1-9]\d* \/ /);
  await expect(battle.locator('.hearts')).toHaveText(['♥ 9', '♥ 9']);
  await press(battle.locator('#book'));
  await expect(battle.locator('#report')).toContainText('咆哮每人承受 3 點');
  await press(battle.locator('#guidebook button'));
  await press(battle.locator('#retry'));
  await expect(life).toHaveText(healthAfter('dragon', 2, 266));
  await expect(battle.locator('.hearts')).toHaveText(['♥ 12', '♥ 12']);
  await press(shield);
  await pair(0, 0);
  await pair(0);
  await pair(1);
  await expect(life).toHaveText(healthAfter('dragon', 2, 408));
  await expect(battle.locator('.hearts')).toHaveText(['♥ 12', '♥ 12']);
  await expect(battle.locator('#advance')).toHaveText('回港結算');
});
