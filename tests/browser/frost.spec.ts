import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { bosses } from '../../src/hunt/roster';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

async function enter(page: Page, hasTouch: boolean, options: {
  fill?: number; hands?: number[][]; roll?: number; party?: string[]; manual?: string;
} = {}) {
  const { fill = 2, hands, roll = 0, party = ['chidori', 'yukino'], manual = '2' } = options;
  const deck = Array<number>(party.length * 30).fill(fill);
  if (hands) {
    const path = attackPath({ ...bosses.frost.moves[0], size: 18, baseSize: 18, bonus: 0 }, party.length, deck.length);
    path.dest.forEach((slots, seat) => slots.forEach((slot, i) => { deck[slot] = hands[seat][i]; }));
  }
  await page.addInitScript(({ party, manual, fill, deck, roll }) => {
    if (parent !== window) {
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
        if (bytes.length === deck.length) bytes.set(deck);
        else bytes.fill(fill);
        return bytes;
      } });
      Math.random = () => roll;
      return;
    }
    if (!localStorage.getItem('starshore.hunt.port.25')) {
      localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
        team: party.length, party, manual, cpuStyles: ['balanced', 'support'], sound: false,
      }));
    }
  }, { party, manual, fill, deck, roll });
  const press = (button: Locator) => hasTouch ? button.tap() : button.click({ timeout: 5000 });
  const frame = page.frameLocator('iframe');
  const at = (selector: string) => frame.locator(selector);
  const play = (selector: string) => press(at(selector));
  const idle = () => expect(at('#training')).toBeEnabled();
  const openWave = async (skip = true) => { if (skip) await play('#skipCast'); await idle(); };
  const select = (seat: number, selector = '.card') => at('#lane' + seat + ' ' + selector);
  const pair = async (seat: number, first: number, second: number) => {
    const cards = select(seat);
    await press(cards.nth(first));
    await press(cards.nth(second));
    await idle();
  };
  await page.goto('/');
  await press(page.locator('.bossCard[data-kind="frost"]'));
  await expect(page.locator('.quest')).toContainText('永凍雪原');
  await press(page.locator('[data-go="start"]'));
  await openWave();
  return { at, frame, press, play, idle, openWave, select, pair };
}

test('九尾狐禁止直接選取冰封雷牌；可用援護破冰，重試還原凍結與充能', async ({ page }, info) => {
  const hand = [2, 1, 0, 2, 2, 2, 2, 2, 2, 2, 2, 1, 3, 0, 1, 3, 3, 0];
  const { at, press, play, idle, select, pair } = await enter(page, !!info.project.use.hasTouch, {
    hands: [hand, Array(18).fill(3)], fill: 3,
  });
  const frozen = () => select(0, '.card[data-mark]');
  await expect(frozen()).toHaveAccessibleName(/雷，冰封/);
  await expect(frozen()).toHaveAttribute('aria-disabled', 'true');
  await frozen().evaluate((card: HTMLButtonElement) => card.click());
  await expect(frozen()).toHaveAttribute('aria-pressed', 'false');
  const snapshot = await frozen().getAttribute('aria-label');
  await pair(0, 4, 5);
  const thunder = select(0, '.active');
  await expect(thunder).toBeDisabled();
  await expect(thunder).toContainText('20 / 20');
  await expect(frozen()).toHaveCount(1);
  await pair(0, 4, 7);
  await pair(1, 2, 3);
  await play('#lane0 .help');
  await expect(frozen()).toHaveAttribute('aria-disabled', 'false');
  await press(frozen());
  await idle();
  await expect(frozen()).toHaveCount(0);
  await expect(at('#aidState')).toHaveText('援護斬　已使用');
  await expect(thunder).toContainText('20 / 20');
  await play('#retry');
  await idle();
  await expect(frozen()).toHaveAttribute('aria-label', snapshot!);
  await expect(thunder).toContainText('12 / 20');
});

test('正式討伐歷經四階冰封；絕對零度發鏡牌能連消且無充能，回港取得專屬報酬', async ({ page }, info) => {
  test.setTimeout(60_000);
  const { at, frame, play, idle, openWave, select, pair } = await enter(page, !!info.project.use.hasTouch, {
    party: ['homura', 'homura'],
  });
  for (const form of [0, 1, 2, 3]) {
    const move = bosses.frost.moves[form];
    await expect(at('#scene')).toHaveAccessibleName(new RegExp('霜鏡九尾狐.*' + move.title));
    await expect(at('#beastBody .frostTail')).toHaveCount(9);
    await expect(at('#beastBody .frostMirror')).toHaveCount(form + 1);
    await expect(at('#habitat .frostRibbon')).toBeVisible();
    for (const seat of [0, 1]) {
      await expect(select(seat, '.card[data-mark]')).toHaveCount(form + 1);
      const cards = select(seat);
      await expect(select(seat, '.card[data-c="4"]')).toHaveCount(form === 3 ? await cards.count() : 0);
    }
    await play('#book');
    await frame.getByRole('combobox', { name: '演出模式' }).selectOption(['full', 'fast', 'simple', 'simple'][form]);
    await play('#guidebook form button');
    // 在冰封群後面起手，讓同色合攏同時解凍。
    await pair(0, form + 1, form + 2);
    await expect(select(0, '.card[data-mark]')).toHaveCount(0);
    await expect(select(0, '.active')).toContainText('12 / 20');
    if (!(await at('#advance').isVisible())) {
      if (form === 2) {
        // 第二席先消尾端，保留第四階所需的生命。
        const count = await select(1).count();
        await pair(1, count - 2, count - 1);
      }
      await pair(1, form + 1, form + 2);
    }
    await idle();
    if (form === 3) await expect(at('#advance')).toHaveText('回港結算');
    await play('#advance');
    if (form < 3) await openWave(false);
  }
  await expect(page.locator('.recap')).toContainText('討伐成功');
  await expect(page.locator('.recap')).toContainText('冰尾');
  await expect(page.locator('.recap')).toContainText('霜鏡核心');
  await expect(page.locator('[data-go="recipe"].primary')).toContainText('鍛造霜鏡劍');
});

test('火弱點與燃燒能跳過絕對零度，首次勝利後仍開放四階圖鑑', async ({ page }, info) => {
  const { at, press, play, idle, openWave, select, pair } = await enter(page, !!info.project.use.hasTouch, {
    fill: 0, party: ['homura', 'homura'],
  });
  await expect(page.frameLocator('iframe').locator('#stage')).toHaveAttribute('data-form', '0');
  for (let wave = 1; wave < 4; wave++) {
    const before = await at('#stage').getAttribute('data-form');
    expect(Number(before)).toBeLessThan(3);
    for (const seat of [0, 1]) {
      if (await at('#advance').isVisible()) break;
      const lockCount = Number(before) + 1;
      await pair(seat, lockCount, lockCount + 1);
      const flame = select(seat, '.active');
      if (await flame.isEnabled()) {
        await press(flame);
        await idle();
      }
    }
    const returning = (await at('#advance').textContent()) === '回港結算';
    await play('#advance');
    if (returning) break;
    await openWave();
  }
  await expect(page.locator('.recap')).toContainText('跨階擊殺');
  await expect(page.locator('.recap .recipe[data-kind="frost"]')).toContainText('＋3');
  await expect(page.locator('.recap .recipe[data-kind="frost"]')).toContainText('＋1');
  await press(page.getByRole('button', { name: '魔獸圖鑑', exact: true }));
  const codex = page.getByRole('region', { name: '魔獸圖鑑' });
  await press(codex.locator('[data-go="codexBoss"][data-kind="frost"]'));
  const detail = codex.locator('.codexDetail');
  for (const label of ['完整圖鑑', '永凍雪原', '冰鏡會留下旅人', '弱點 火', '抗性 冰', '霜鏡劍', '寒霜結界']) {
    await expect(detail).toContainText(label);
  }
  for (const form of [0, 1, 2, 3]) {
    await press(detail.locator('[data-go="codexForm"][data-form="' + form + '"]'));
    await expect(detail.locator('.codexStage')).toContainText(bosses.frost.moves[form].title);
    await expect(detail.locator('.codexStage')).toContainText('凍結 ' + (form + 1) + ' 張');
    await expect(detail.locator('.frostMirror')).toHaveCount(form + 1);
  }
});

test('選完後僅剩冰封同色時手動能追擊收招，支援電腦能帶走冰封並正常結算', async ({ page }, info) => {
  const human = [2, ...Array(6).fill(3), 0, 0, ...Array(6).fill(3), 1, 0, 2];
  const cpu = [2, 1, 1, 2, ...Array(14).fill(3)];
  const { at, play, idle, pair, select } = await enter(page, !!info.project.use.hasTouch, {
    party: ['homura', 'homura'], manual: '', fill: 3, hands: [human, cpu],
  });
  await pair(0, 7, 8);
  await expect(select(0, '.card[data-mark]')).toHaveCount(1);
  await expect(select(1, '.card[data-mark]')).toHaveCount(0);
  const accept = select(0, '.accept');
  if (await accept.isVisible()) await play('#lane0 .accept');
  await idle();
  await expect(at('#advance')).toBeVisible();
  await expect(at('#teamInfo')).toHaveText('2 / 2 收招');
});
