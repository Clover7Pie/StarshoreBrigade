import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './site';
import { formHP } from '../../src/hunt/balance';
import { attackPath } from '../../src/hunt/attack-path';

test.use({ reducedMotion: 'reduce' });
function healthAfter(boss: 'crab' | 'dragon', crew: number, damage: number) {
  const max = formHP(0, crew, boss);
  return Math.max(0, max - damage) + ' / ' + max;
}


const fill = (n: number, color: number) => Array<number>(n).fill(color);
const values = (cards: Locator, attribute = 'data-c') =>
  cards.evaluateAll((nodes, attr) => nodes.map(n => Number(n.getAttribute(attr))), attribute);

// 僅固定測試頁的發牌和抽選。依首領取牌順序反推開局牌陣，操作與驗證都從玩家畫面進行。
async function opening(page: Page, boss: 'crab' | 'dragon', hands: number[][], extra: number | number[] = 1, random = .82) {
  const pattern = Array.isArray(extra) ? extra : [extra];
  const deck = Array.from({ length: 30 * hands.length }, (_, i) => pattern[i % pattern.length]);
  const id = boss === 'crab' ? 'pincer' : 'wind';
  const { dest } = attackPath({ id, size: 18, baseSize: 18, bonus: 0 }, hands.length, deck.length);
  dest.forEach((slots, i) => slots.forEach((slot, j) => deck[slot] = hands[i][j]));
  await page.addInitScript(({ deck, pattern, random }) => {
    if (parent === window) return;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck.length) bytes.set(deck);
      else bytes.forEach((_, i) => bytes[i] = pattern[i % pattern.length]);
      return bytes;
    } });
    Math.random = () => random;
  }, { deck, pattern, random });
  await page.goto('/');
}

function party(page: Page, touch = false) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const port = (selector: string) => press(page.locator(selector));
  const at = (selector: string) => page.frameLocator('iframe').locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, i: number) => {
    await press(cards(seat).nth(i));
    await press(cards(seat).nth(i + 1));
    await idle();
  };
  const launch = async () => {
    await port('[data-go="start"]');
    await play('#skipCast');
    await idle();
  };
  const leave = async () => {
    await play('#training');
    await play('#leave');
    await expect(page.locator('.recap')).toBeVisible();
  };
  return { port, at, play, cards, idle, pair, launch, leave };
}

test('同波重試保留迅雷斬的抽選，改變配法後按現有雷牌判定', async ({ page }, info) => {
  const { port, at, play, cards, pair, idle, launch } = party(page, info.project.use.hasTouch);
  const tail = [0, 2, 0, 3, 1, 2, 1, 0, 1, 0];
  await opening(page, 'crab', [[...fill(8, 2), ...tail], fill(18, 1)], 1, 0);
  await port('[data-n="2"]');
  await port('#teamMode');
  await launch();
  const cast = async () => {
    await play('#lane0 .active');
    await idle();
    return values(cards(0));
  };
  await pair(0, 1);
  const remaining = await cast();
  expect(remaining).toEqual([3, 1, 2, 1, 0, 1, 0]);
  const life = await at('#dh').textContent();
  // 將下一次新抽選指向最後一張，重試這波仍要重現第一張。
  await at('#stage').evaluate(() => { Math.random = () => .99; });
  await play('#retry');
  await pair(0, 1);
  expect(await cast()).toEqual(remaining);
  await expect(at('#dh')).toHaveText(life!);

  // 改用引雷消除第一個雷牌組合，只剩第二張可接出連消。
  await play('#retry');
  await pair(0, 1);
  await pair(0, 0);
  expect(await cast()).toEqual([0, 3, 0, 1, 0]);
});

test('同波重試重現爆炎斬的八張目標與補牌次序', async ({ page }, info) => {
  const { port, at, play, pair, idle, launch } = party(page, info.project.use.hasTouch);
  // 火冰交錯使不同火牌被移除後的牌陣可辨認。
  await opening(page, 'crab', [[...fill(8, 0), ...fill(10, 1)], fill(18, 1)], [0, 1], 0);
  await port('[data-n="2"]');
  await port('#teamMode');
  await port('[data-hero="homura"]');
  await launch();
  const cast = async () => {
    await pair(0, 1);
    await play('#lane0 .active');
    await idle();
    return values(at('#rivalCards [data-suit]'), 'data-suit');
  };
  const first = await cast();
  const life = await at('#dh').textContent();
  await play('#book');
  await expect(at('#report')).toContainText('燒掉 8 張');
  await play('#guidebook button');
  await at('#stage').evaluate(() => { Math.random = () => .99; });
  await play('#retry');
  expect(await cast()).toEqual(first);
  await expect(at('#dh')).toHaveText(life!);
});

test('同波重試保留 2P 的操作交接，電腦從波初手牌重新出招', async ({ page }, info) => {
  const { port, at, play, cards, pair, launch } = party(page, info.project.use.hasTouch);
  await opening(page, 'crab', [fill(18, 0), fill(18, 1)]);
  await port('[data-n="2"]');
  await port('#teamMode');
  await launch();

  const control = at('#lane1 .who');
  await expect(control).toContainText('手動');
  await pair(1, 0);
  await expect(cards(1)).toHaveCount(16);
  await play('#lane1 .who');
  await expect(control).toContainText('電腦');
  await expect(at('#lane1 .pairs')).toHaveText('✓');

  await play('#retry');
  await expect(control).toContainText('電腦');
  await expect(at('#lane1 .pairs')).toHaveText('✓');
  await expect(cards(1)).toHaveCount(0);
  await expect(at('#lane0 .pairs')).toHaveText('◆◆');
});

test('重試撤回舊起手，實戰試劍還原焰華的新第一對與燃燒傷害', async ({ page }, info) => {
  const { port, play, pair, launch, leave } = party(page, info.project.use.hasTouch);
  await opening(page, 'crab', [fill(18, 0), fill(18, 1)]);
  await port('[data-n="2"]');
  await port('#teamMode');
  await page.locator('[data-hero="homura"]').press('Enter');
  await launch();
  await pair(0, 1); // 兩連清空，重試後不應再出現在試劍紀錄。
  await play('#retry');
  await pair(0, 0);
  await leave();
  await port('[data-go="review"]');
  await expect(page.locator('#trialResult')).toContainText('1 連　3 點');
  const first = page.locator('#practiceHand .suggest');
  expect(await values(first, 'data-at')).toEqual([0, 1]);
  for (const i of [0, 1]) await port('#practiceHand [data-at="' + i + '"]');
  await expect(page.locator('[data-trial="basic"] small')).toHaveText('1 連　3 點');
});

test('回港戰況顯示實戰配裝，實戰試劍只重播起手與固定追加，追擊另列', async ({ page }, info) => {
  const { port, at, play, pair, launch, leave } = party(page, info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window && !localStorage.getItem('starshore.hunt.port.25')) {
      localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
        team: 2, manual: '2', party: ['homura', 'yukino'], crab: { owned: true, wins: 1 },
        lava: { wins: 3 }, loadouts: [{ homura: { weapon: 'crab', passive: 'lava' } }],
      }));
    }
  });
  await opening(page, 'crab', [fill(18, 0), fill(18, 1)]);
  await launch();
  await pair(0, 1);
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await leave();
  const first = page.locator('.waveRows tbody tr').first();
  await expect(first).toContainText('焰華');
  await expect(first).toContainText('赤潮劍');
  await expect(first).toContainText('熔岩之心');
  await expect(first).toContainText('追擊');
  await expect(first).toContainText('追加 4');
  await expect(page.locator('.waveRows tbody tr').nth(1)).toContainText('星岸旅劍');
  const saved = () => page.evaluate(() => localStorage.getItem('starshore.hunt.port.25'));
  const before = await saved();
  await port('[data-go="review"]');
  await expect(page.locator('#trialResult')).toContainText(/赤潮劍.*2 連.*43 點.*追擊另計/);
  for (const i of [2, 1]) await port('#practiceHand [data-at="' + i + '"]');
  await expect(page.locator('[data-trial="crab"] small')).toHaveText('2 連　43 點');
  expect(await saved()).toBe(before);
});

for (const boss of ['crab', 'dragon'] as const) {
  test(boss + ' 四職同場連按技能，核對本波明細、回港戰況及再次出發', async ({ page }, info) => {
    // 巨蟹保留完整特效，特效結束可立即接續配對。
    if (boss === 'crab') {
      test.slow();
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    }
    const { port, at, play, cards, pair, idle, launch, leave } = party(page, info.project.use.hasTouch);
    const tails = [
      [3, 2, 0, 3, 0, 1, 2, 1, 0, 2], fill(10, 1),
      [0, 3, 1, 1, 1, 1, 1, 0, 2, 3], [0, 3, 3, 1, 2, 2, 1, 3, 3, 0],
    ];
    const hands = tails.map((tail, i) => [...fill(8, [2, 0, 1, 3][i]), ...tail]);
    await opening(page, boss, hands, 0);
    await port('[data-n="4"]');
    await port('.bossCard[data-kind="' + boss + '"]');
    await port('#teamMode');
    await launch();
    const fresh = async () => {
      await expect(at('#dh')).toHaveText(healthAfter(boss, 4, 0));
      await expect(at('.hearts')).toHaveText(Array(4).fill('♥ 12'));
      await expect(at('.active')).toHaveText(Array(4).fill(/12 \/ 20/));
      await expect(at('.charm')).toHaveText(Array(4).fill('護符'));
      await expect(at('.passive')).toHaveText(['引雷', '燃燒', '冰晶反擊 0', '吸血×0 0/15']);
      expect(await values(at('#rivalCards [data-suit]'), 'data-suit')).toEqual(fill(48, 0));
      for (const i of hands.keys()) expect(await values(cards(i))).toEqual(hands[i]);
    };
    await fresh();
    for (const i of hands.keys()) await pair(i, 1);
    await expect(at('.active')).toHaveText(Array(4).fill(/20 \/ 20/));
    await at('.active').evaluateAll(buttons => {
      for (let k = 0; k < 2; k++) buttons.forEach(b => (b as HTMLButtonElement).click());
    });
    await idle();
    // 千鳥 24 雷、10 火、8 冰（含追擊），焰華 38 火，雪乃與夜月各 14。
    const crab = boss === 'crab';
    await expect(at('#dh')).toHaveText(healthAfter(boss, 4, crab ? 101 : 113));
    await expect(at('.hearts')).toHaveText(['♥ 12', '♥ 12', '♥ 12', '♥ 10']);
    for (const i of [1, 2, 3]) expect(await values(cards(i))).toEqual(tails[i]);
    await pair(3, 4);
    await pair(2, 3);
    await pair(1, 1);
    await expect(at('#advance')).toBeVisible();
    // 焰華再打 18 冰，雪乃共 28。夜月 38 暗、8 火、2 雷、4 冰。
    await expect(at('#dh')).toHaveText(healthAfter(boss, 4, crab ? 169 : 184));
    await expect(at('.active')).toHaveText([/雷 1 \//, /火 0 \//, /冰 5 \//, /暗 4 \//]);
    await play('#book');
    const report = at('#report');
    for (const text of [crab ? '隊伍威力 169' : '隊伍威力 184', '迅雷斬', '爆炎斬', '冰晶護盾', '冰晶反擊 6', '狂暴', '有效暗傷 24']) {
      await expect(report).toContainText(text);
    }
    await expect(report).toContainText(boss === 'crab' ? '下招 漲潮浪湧' : '下招 星霜吐息');
    await expect(at('#report .recap')).toHaveText(crab
      ? [/千鳥.*45 點/, /焰華.*46 點/, /雪乃.*28 點/, /夜月.*50 點/]
      : [/千鳥.*38 點/, /焰華.*65 點/, /雪乃.*28 點/, /夜月.*53 點/]);
    await play('#guidebook button');
    if (boss === 'crab') {
      await play('#retry');
      await fresh();
    }
    await leave();
    const rows = page.locator('#formation tbody tr');
    if (boss === 'dragon') {
      await expect(rows).toHaveText([/1P.*千鳥.*38.*12/, /2P.*焰華.*65.*12/, /3P.*雪乃.*28.*12/, /4P.*夜月.*53.*11/]);
      await expect(rows.nth(2)).toContainText('反擊 6');
    } else {
      await expect(page.locator('[data-go="review"]')).toHaveCount(0);
      await expect(rows).toHaveCount(4);
    }
    await launch();
    await fresh();
  });
}

for (const boss of ['crab', 'dragon'] as const) {
  test(boss + ' 三人混合隊伍中途接管九連，跨階擊殺後保留控制權與單份獎勵', async ({ page }, info) => {
    const { port, at, play, pair, idle, launch } = party(page, info.project.use.hasTouch);
    const crab = boss === 'crab';
    const half = crab ? [2, 0, 2, 0, 2, 0, 2, 0, 2] : [0, 1, 0, 1, 0, 1, 0, 1, 0];
    const hand = [...half, ...half];
    // 連續震碎清掉存牌及最早補的火牌，第二波改由雷牌打穿巨蟹。
    await opening(page, boss, [hand, hand, hand], crab ? [...fill(140, 0), ...fill(500, 2)] : 0);
    await port('.bossCard[data-kind="' + boss + '"]');
    for (const seat of [0, 2]) {
      await port('[data-seat="' + seat + '"]');
      await port('[data-hero="homura"]');
    }
    await port('#teamMode');
    await launch();
    // 只在看到電腦已經開始出招後才接管，保留尚未使用的第二對。
    await play('#lane2 .who');
    await expect(at('#lane2 .message.live')).toBeVisible();
    await play('#lane2 .who');
    await idle();
    await expect(at('#lane2 .who')).toContainText('手動');
    await expect(at('#lane2 .active')).toBeEnabled();
    await expect(at('#lane2 .pairs')).toHaveText('◆◇');
    await expect(at('#dh')).toHaveText(healthAfter(boss, 3, crab ? 98 : 115)); // 48 火＋50 雷或 60 火＋40 冰。
    await play('#lane2 .who');
    await expect(at('#lane2 .pairs')).toHaveText('✓');
    await expect(at('#dh')).toHaveText(healthAfter(boss, 3, crab ? 129 : 155)); // 電腦開爆炎斬後追擊。
    for (const seat of [0, 1]) {
      await pair(seat, 8);
      if (crab && seat === 0) {
        await expect(at('#lane0 .active')).toBeEnabled();
        await play('#lane0 .active');
        await idle();
      }
      if (!crab) await play('#lane' + seat + ' .accept');
      await idle();
    }
    await expect(at('#dh')).toHaveText(healthAfter(boss, 3, crab ? 375 : 425));
    await expect(at('#cargo')).toContainText('2/3');
    await expect(at('#round')).toContainText(boss === 'crab' ? '深海漩渦' : '滿月咆哮');
    await play('#advance');
    await play('#skipCast');
    await expect(at('#lane2 .pairs')).toHaveText('✓');
    await pair(0, 1);
    if (crab) {
      // 24 張雷牌配對與合攏打 57，接著自動追擊打 30。
      await expect(at('#lane0 .pairs')).toHaveText('✓');
      await expect(at('#dh')).toHaveText(healthAfter(boss, 3, 549));
      await pair(1, 1);
      await expect(at('#dh')).toHaveText(healthAfter(boss, 3, 606));
      await play('#lane1 .accept');
    }
    await expect(at('#dh')).toHaveText(healthAfter(boss, 3, formHP(0, 3, boss)));
    await expect(at('#tip')).toContainText('跳過第四階');
    await play('#advance');
    await expect(page.locator('.recap')).toContainText('跨階擊殺');
    await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
    await expect(page.locator('#formation tbody tr')).toHaveText([/1P.*手動/, /2P.*手動/, /3P.*電腦/]);
    await port('#quests');
    await expect(page.locator('#teamMode')).toHaveText('混合隊伍');
    await expect(page.locator('.quest h2')).toContainText('跳階 1 次');
    await port('#codex');
    const entry = page.locator('.codexDetail');
    await expect(entry.locator('header span')).toHaveText('完整圖鑑');
    await expect(entry.locator('.codexRecords dd')).toHaveText(['1 次', '2 波', '9 連', '1 次', '1 次']);
    await port('[data-go="codexForm"][data-form="3"]');
    await expect(entry.locator('.codexStage figcaption b')).toHaveText(crab ? '怒潮崩岸' : '月蝕咆哮');
    await expect(entry.locator('.codexStage .beast')).toBeVisible();
  });
}

test('白龍終階星牌重試不重抽，兩人破月後回港保留月華核心', async ({ page }, info) => {
  const { port, at, play, cards, pair, launch } = party(page, info.project.use.hasTouch);
  // 中性冰牌讓四階依次出招，不讓白龍的火弱點提前結束戰鬥。
  await opening(page, 'dragon', [fill(18, 1), fill(18, 1)], 1, .1);
  await port('.bossCard[data-kind="dragon"]');
  await port('[data-n="2"]');
  await port('[data-seat="1"]');
  await port('[data-hero="chidori"]');
  await port('#teamMode');
  await launch();
  for (const n of [18, 22, 26]) {
    await expect(cards(0)).toHaveCount(n);
    await pair(0, 1);
    // 第一波 2P 先從邊緣起手，讓終階首領仍能接下星牌的第一段。
    if (n === 18) await pair(1, 0);
    await pair(1, 1);
    if (n === 26) {
      await expect(at('#tip')).toContainText('「星」牌');
      await play('#book');
      await expect(at('#report')).toContainText('1P 追擊、2P 追擊');
      await play('#guidebook button');
    }
    await play('#advance');
    await play('#skipCast');
  }
  await expect(at('#dh')).toHaveText(healthAfter('dragon', 2, 364));
  await expect(at('.card[data-c="4"]')).toHaveCount(56);
  await pair(1, 0);
  await play('#retry');
  await expect(at('.card[data-c="4"]')).toHaveCount(56);
  await pair(0, 1);
  await play('#advance');
  await expect(page.locator('.recap')).toContainText('成功取得月華核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await port('[data-go="review"]');
  await expect(page.locator('#practiceHand .card[data-c="4"]')).toHaveCount(28);
});

test('兩位焰華同時開招只燒僅有三火，電腦保留充能仍能收招，隊友倒下不換階', async ({ page }, info) => {
  const { port, at, play, cards, pair, launch } = party(page, info.project.use.hasTouch);
  await page.addInitScript(() => {
    if (parent === window) return;
    // 雙鉗取走兩側各三欄，中央只留下三火。後續補牌都是雷，讓 2P 打過換階血線。
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      bytes.fill(2);
      if (bytes.length === 60) bytes.forEach((_, i) => {
        if (i % 10 < 3 || i % 10 > 6 || i < 6) bytes[i] = 0;
      });
      return bytes;
    } });
    Math.random = () => .5;
  });
  await page.goto('/');
  await port('[data-n="2"]');
  await port('[data-hero="homura"]');
  await port('#teamMode');
  await launch();
  await pair(0, 1);
  await pair(1, 1);
  await expect(at('#rivalCards [data-suit="0"]')).toHaveCount(3);
  await at('.active').evaluateAll(buttons => buttons.forEach(b => (b as HTMLButtonElement).click()));
  await expect(at('.active')).toHaveText([/火 0 \/ 20/, /陣無火牌 20 \/ 20/]);
  await play('#lane1 .who');
  await expect(at('#advance')).toBeVisible();
  await expect(at('#dh')).toHaveText(healthAfter('crab', 2, 109)); // 1P 含爆炎斬共 76 火傷，2P 為 70。
  await play('#advance');
  await play('#skipCast');
  await expect(at('#lane1 .pairs')).toHaveText('✓');
  await expect(at('#lane1 .active')).toContainText('20 / 20');
  await expect(cards(0)).toHaveCount(22);
  await pair(0, 0);
  await pair(0, 0);
  await play('#lane0 .accept');
  await expect(at('#advance')).toHaveText('回港結算');
  await expect(at('#dh')).toHaveText(healthAfter('crab', 2, 194)); // 2P 清空 22 雷牌打 80，1P 兩對打 5。
  await expect(at('#stage')).toHaveAttribute('data-form', '1');
  await play('#book');
  await expect(at('#report')).toContainText('隊員倒下');
  await expect(at('#report')).toContainText('防禦 6 格，剩牌 18 張，框外 12 張');
  await expect(at('#report')).not.toContainText('下招');
  await play('#guidebook button');
  await play('#advance');
  await expect(page.locator('.recap h2')).toHaveText('討伐失敗');
  await expect(page.locator('#formation tbody tr')).toHaveText([/1P.*倒下/, /2P.*電腦/]);
  await launch();
  await expect(at('#lane0 .hearts')).toHaveText('♥ 12');
  await expect(at('#lane0 .active')).toContainText('12 / 20');
});

test('交給電腦後，有連消才用迅雷斬，保留充能的千鳥與開狂暴的夜月都會收招', async ({ page }, info) => {
  const { port, at, play, pair, launch } = party(page, info.project.use.hasTouch);
  await opening(page, 'crab', [
    fill(18, 1),
    [...fill(8, 2), 3, 2, 0, 3, 0, 1, 2, 1, 0, 2],
    [...fill(8, 2), ...fill(9, 0), 2],
    [...fill(8, 3), 0, 3, 3, 1, 2, 2, 1, 3, 3, 0],
  ]);
  await port('[data-n="4"]');
  await port('#teamMode');
  for (const i of [1, 2]) {
    await port('[data-seat="' + i + '"]');
    await port('[data-hero="chidori"]');
  }
  await launch();
  for (const i of [0, 1, 2, 3]) await pair(i, 1);
  await expect(at('.active')).toHaveText([/12 \//, /20 \//, /20 \//, /20 \//]);
  await expect(at('#lane2 .active')).toBeEnabled();
  await expect(at('#lane2 .card[data-c="2"]')).toHaveCount(1);
  await play('#partner');
  await expect(at('#advance')).toBeVisible();
  // 3P 不花充能斬掉孤雷，改在第二對用引雷把它配掉。
  await expect(at('.active')).toHaveText([/雷 12 \//, /雷 1 \//, /無雷牌 20 \//, /暗 4 \//]);
  await expect(at('#lane3 .hearts')).toHaveText('♥ 11');
  await play('#book');
  await expect(at('#report p').filter({ hasText: '迅雷斬' })).toHaveCount(1);
  await expect(at('#report')).toContainText('引雷・');
  await expect(at('#report p').filter({ hasText: /^狂暴\s+付 / })).toHaveCount(1);
  await expect(at('#report')).toContainText('有效暗傷 24 點，回復 1 血');
});
