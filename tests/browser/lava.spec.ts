import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

const fill = (n: number, color: number) => Array<number>(n).fill(color);
const finalNames = ['火星飛濺', '熔岩吐息', '火山噴發', '煉獄大爆發'];

type Opening = {
  random: number;
  hero?: 'homura';
  cpu?: boolean;
  deck?: number[];
  reserve?: number[];
};

async function opening(page: Page, options: Opening) {
  await page.addInitScript(({ deck, reserve, random, hero, cpu }) => {
    if (parent === window) {
      if (!localStorage.getItem('starshore.hunt.port.21')) {
        localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
          team: 2, manual: cpu ? '' : '2', party: [hero ?? 'chidori', 'chidori'], cpuStyles: ['balanced', 'support'],
        }));
      }
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck?.length) bytes.set(deck);
      else if (bytes.length === reserve?.length) bytes.set(reserve);
      else bytes.fill(hero === 'homura' ? 0 : 2);
      return bytes;
    } });
    Math.random = () => random;
  }, options);
  await page.goto('/');
}

function battleControls(page: Page, touch = false) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const battle = page.frameLocator('iframe');
  const at = (selector: string) => battle.locator(selector);
  const play = (selector: string) => press(at(selector));
  const hand = (seat: number) => at('#lane' + seat + ' .card');
  const settled = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, i = 1) => {
    await press(hand(seat).nth(i));
    await press(hand(seat).nth(i + 1));
    await settled();
  };
  const start = async () => {
    await press(page.getByRole('button', { name: /^熔獄炎蜥/ }));
    await expect(page.locator('.quest')).toContainText('弱點 冰　抗性 火');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName('熔獄炎蜥討伐戰');
  };
  const ready = async (form: number) => {
    await expect(at('#stage [data-lava-form]')).toHaveAttribute('data-lava-form', String(form));
    await expect(at('#round')).toContainText(finalNames[form]);
    await settled();
  };
  const next = async () => {
    await expect(at('#advance')).toBeVisible();
    await play('#advance');
  };
  return { press, at, play, hand, pair, settled, start, ready, next };
}

test('炎蜥四階炸彈與熔牌逐波可辨，重試不改牌、換演出不改判定，首勝帶回炎蜥報酬', async ({ page }, info) => {
  test.setTimeout(60_000);
  const { at, play, hand, pair, start, ready, next } = battleControls(page, info.project.use.hasTouch);
  await opening(page, { random: .1 });
  await start();
  for (let form = 0; form < 4; form++) {
    await ready(form);
    const types = await hand(0).evaluateAll(cards => cards.map(card => card.getAttribute('data-c')));
    expect(new Set(types)).toEqual(new Set([form === 3 ? '4' : '2']));
    for (const i of [0, 1]) {
      const bombs = at('#lane' + i + ' .card[data-mark]');
      await expect(bombs).toHaveCount(form + 1);
      await expect(bombs.first()).toHaveAccessibleName(/爆裂印記/);
    }
    if (form < 3) {
      await play('#book');
      const mode = ['fast', 'full', 'simple'][form];
      await at('#effects').selectOption(mode);
      await expect(at('html')).toHaveAttribute('data-effects', mode);
      await play('#guidebook button');
    }
    const ids = () => at('#lane0 .card[data-mark]').evaluateAll(cards => cards.map(card => card.getAttribute('data-card-id')));
    const before = await ids();
    await pair(0);
    if (form === 2) {
      // 第二席先消邊緣兩張，再消內部，留下生命給第四階的熔牌。
      await pair(1, 0);
      await pair(1);
    } else if (form < 2) await pair(1);
    await expect(at('#advance')).toBeVisible();
    if (form === 0) {
      await play('#retry');
      await ready(0);
      expect(await ids()).toEqual(before);
      await pair(0);
      await pair(1);
      await expect(at('#cargo')).toHaveText('熔晶 1/3');
    }
    if (form === 3) await expect(at('#lane0 .active')).toContainText('20 / 20');
    await next();
  }
  await expect(page.locator('.recap h2')).toHaveText('討伐成功');
  await expect(page.locator('.recipe')).toContainText('熔晶');
  await expect(page.locator('.recipe')).toContainText('煉獄核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

function thirdWaveReserve() {
  // 前兩波全雷兩人共打 104、128。第三波牌陣有 84 張留牌與 128 張第二波補牌。
  const path = attackPath({ id: 'lava3', size: 26, baseSize: 22, bonus: 4 }, 2, 212);
  const reserve = fill(22 * 22 * 2, 2);
  for (const seats of path.dest) {
    for (let i = 0; i < seats.length / 2; i++) {
      const a = seats[i], b = seats[seats.length - 1 - i];
      const color = a < 84 || b < 84 ? 2 : i % 2 ? 1 : 3;
      if (a >= 84) reserve[a - 84] = color;
      if (b >= 84) reserve[b - 84] = color;
    }
  }
  return reserve;
}

test('第三階提前擊殺仍領齊報酬，炎蜥圖鑑可讀故事和四種外觀', async ({ page }, info) => {
  const { press, at, hand, pair, start, ready, next } = battleControls(page, info.project.use.hasTouch);
  await opening(page, { random: .6, reserve: thirdWaveReserve() });
  await start();
  for (const form of [0, 1]) {
    await ready(form);
    await pair(0);
    await pair(1);
    await next();
  }
  await ready(2);
  const center = Math.floor((await hand(0).count()) / 2) - 1;
  await pair(0, center);
  if (!(await at('#dh').textContent())?.startsWith('0 /')) await pair(1, center);
  await expect(at('#tip')).toContainText('跳過第四階');
  await next();
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await press(page.locator('#codex'));
  await expect(page.locator('.codexStory')).toContainText('熔岩火山');
  await expect(page.locator('.codexFacts')).toContainText('熔岩之心');
  const untouched = await page.locator('.codexDetail .codexStage svg').innerHTML();
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toHaveText('煉獄大爆發');
  await expect(page.locator('.codexStage [data-lava-form]')).toHaveAttribute('data-lava-form', '3');
  expect(await page.locator('.codexDetail .codexStage svg').innerHTML()).not.toBe(untouched);
});

test('焰華爆炎斬燒首領牌陣仍保留手上炸彈，電腦先拆除自己的炸彈', async ({ page }, info) => {
  const { at, play, pair, start, ready, settled } = battleControls(page, info.project.use.hasTouch);
  const source = fill(60, 0);
  const { dest } = attackPath({ id: 'lava1', size: 18, baseSize: 18, bonus: 0 }, 2, source.length);
  const rows = [[2, ...fill(12, 0), 1, 3, 2, 1, 3], fill(18, 2)];
  dest.forEach((slots, i) => slots.forEach((slot, j) => source[slot] = rows[i][j]));
  await opening(page, { hero: 'homura', cpu: true, random: 0, deck: source });
  await start();
  await ready(0);
  await pair(0, 2);
  await expect(at('#lane0 .card[data-mark]')).toHaveCount(1);
  await play('#lane0 .active');
  await settled();
  await expect(at('#lane0 .card[data-mark]')).toHaveCount(1);
  await expect(at('#lane0 .danger')).toContainText('守住');
  await expect(at('#lane1 .card[data-mark]')).toHaveCount(0);
  await expect(at('#advance')).toBeVisible();
  await expect(at('#lane0 .hearts')).toHaveText('♥ 11');
  await expect(at('#lane1 .hearts')).toHaveText('♥ 12');
  await play('#book');
  await expect(at('#report')).toContainText('爆炎斬');
  await expect(at('#report')).toContainText('含額外 1');
});
