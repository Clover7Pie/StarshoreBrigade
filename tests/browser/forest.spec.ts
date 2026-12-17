import { expect, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { controls } from './controls';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });
const prefix = '森冠巨鹿';
const forms = ['萌芽', '蔓生', '古樹甦醒', '萬物復甦'];
const fill = (n: number, color: number) => Array<number>(n).fill(color);

function openingDeck(rows: number[][]) {
  const deck = fill(60, 1);
  const { dest } = attackPath({ id: 'forest1', size: 18, baseSize: 18, bonus: 0 }, 2, deck.length);
  dest.forEach((slots, i) => slots.forEach((slot, j) => deck[slot] = rows[i][j]));
  return deck;
}

async function opening(page: Page, options: { random: number; deck?: number[]; reserve?: number[]; cpu?: boolean }) {
  await page.addInitScript(({ deck, reserve, random, cpu }) => {
    if (parent === window) {
      if (!localStorage.getItem('starshore.hunt.port.21')) {
        localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
          team: 2, manual: cpu ? '' : '2', party: ['chidori', 'chidori'], cpuStyles: ['balanced', 'support'],
        }));
      }
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck?.length) bytes.set(deck);
      else if (bytes.length === reserve?.length) bytes.set(reserve);
      else bytes.fill(1);
      return bytes;
    } });
    Math.random = () => random;
  }, options);
  await page.goto('/');
}

function field(page: Page, touch = false) {
  const { press } = controls(page, touch);
  const battle = page.frameLocator('iframe');
  const at = (selector: string) => battle.locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const seeds = (seat: number) => at('#lane' + seat + ' .card[data-mark]');
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, slot = 1) => {
    await press(cards(seat).nth(slot));
    await press(cards(seat).nth(slot + 1));
    await idle();
  };
  const start = async () => {
    await press(page.getByRole('button', { name: /^森冠巨鹿/ }));
    await expect(page.locator('.quest')).toContainText('弱點 暗　抗性 雷');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName(prefix + '討伐戰');
  };
  const ready = async (form: number) => {
    await expect(at('#stage [data-forest-form]')).toHaveAttribute('data-forest-form', String(form));
    await expect(at('#round')).toContainText(forms[form]);
    await idle();
  };
  const next = async () => {
    await expect(at('#advance')).toBeVisible();
    await play('#advance');
  };
  return { press, at, play, cards, seeds, pair, idle, start, ready, next };
}

test('巨鹿四階依序植種，芽牌到了終階才出現，三種演出與首勝報酬相同', async ({ page }, info) => {
  const { at, play, cards, seeds, pair, start, ready, next } = field(page, info.project.use.hasTouch);
  await opening(page, { random: .1 });
  await start();
  for (const [form, life] of [408, 308, 188, 48].entries()) {
    await ready(form);
    await expect(at('#dh')).toHaveText(life + ' / 408');
    for (const seat of [0, 1]) {
      await expect(seeds(seat)).toHaveCount(form + 1);
      await expect(seeds(seat).first()).toHaveAccessibleName(/寄生種子/);
      const colors = await cards(seat).evaluateAll(values => values.map(card => card.getAttribute('data-c')));
      expect(new Set(colors)).toEqual(new Set([form === 3 ? '4' : '1']));
    }
    if (form < 3) {
      await play('#book');
      const mode = ['fast', 'full', 'simple'][form];
      await at('#effects').selectOption(mode);
      await expect(at('html')).toHaveAttribute('data-effects', mode);
      await play('#guidebook button');
    }
    await pair(0);
    if (form < 3) await pair(1);
    else {
      await expect(at('#dh')).toHaveText('0 / 408');
      await expect(at('#lane0 .active')).toContainText('12 / 20');
    }
    await next();
  }
  await expect(page.locator('.recap h2')).toHaveText('討伐成功');
  await expect(page.locator('.recipe')).toContainText('森角');
  await expect(page.locator('.recipe')).toContainText('翠森核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

function thirdWaveReserve() {
  // 前兩波的傷害為 104、128。回復不補牌，第三波仍為 84 張留牌接 128 張補牌。
  const path = attackPath({ id: 'forest3', size: 26, baseSize: 22, bonus: 4 }, 2, 212);
  const reserve = fill(22 * 22 * 2, 1);
  for (const slots of path.dest) {
    for (let i = 0; i < slots.length / 2; i++) {
      const a = slots[i], b = slots[slots.length - 1 - i];
      const color = a < 84 || b < 84 ? 1 : i % 2 ? 3 : 0;
      if (a >= 84) reserve[a - 84] = color;
      if (b >= 84) reserve[b - 84] = color;
    }
  }
  return reserve;
}

test('第三階致命連消後種子不復活，跳階首勝也可看第四階圖鑑', async ({ page }, info) => {
  const { press, at, cards, pair, start, ready, next } = field(page, info.project.use.hasTouch);
  await opening(page, { random: .6, reserve: thirdWaveReserve() });
  await start();
  for (const form of [0, 1]) {
    await ready(form);
    await pair(0);
    await pair(1);
    await next();
  }
  await ready(2);
  const center = Math.floor((await cards(0).count()) / 2) - 1;
  await pair(0, center);
  if ((await at('#dh').textContent()) !== '0 / 408') await pair(1, center);
  await expect(at('#tip')).toContainText('跳過第四階');
  await next();
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await press(page.locator('#codex'));
  await expect(page.locator('.codexStory')).toContainText('遠古森林');
  await expect(page.locator('.codexFacts')).toContainText('翠森劍');
  await expect(page.locator('.codexFacts')).toContainText('生命祝福');
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toHaveText('萬物復甦');
  await expect(page.locator('.codexStage [data-forest-form]')).toHaveAttribute('data-forest-form', '3');
});

test('兩顆種子同一動作回復四血，再跨同道血線及重試後素材仍只領一次', async ({ page }, info) => {
  const { at, play, seeds, pair, start, ready, next } = field(page, info.project.use.hasTouch);
  await opening(page, { random: 0, deck: openingDeck([fill(18, 1), fill(18, 2)]) });
  await start();
  await ready(0);
  await pair(0);
  await pair(1);
  await expect(at('#dh')).toHaveText('321 / 408');
  await expect(at('#cargo')).toHaveText('森角 1/3');
  await next();

  for (const retry of [false, true]) {
    if (retry) await play('#retry');
    await ready(1);
    const markerIds = (seat: number) => seeds(seat).evaluateAll(nodes => nodes.map(node => node.getAttribute('data-card-id')));
    expect(await markerIds(0)).toEqual(['0', '1']);
    expect(await markerIds(1)).toEqual(['22', '23']);
    await pair(0, 0);
    await pair(1, 0);
    await expect(at('#dh')).toHaveText('325 / 408');
    await play('#book');
    await expect(at('#report p').filter({ hasText: /巨鹿回復 4 血/ })).toHaveCount(2);
    await play('#guidebook button');
    await pair(0);
    await pair(1);
    await expect(at('#advance')).toBeVisible();
    await expect(at('#dh')).toHaveText('249 / 408');
    await expect(at('#cargo')).toHaveText('森角 1/3');
  }
});

test('支援電腦有合法含種起手時仍保留種子，收招枯萎不回血', async ({ page }, info) => {
  const { at, play, seeds, pair, start, ready } = field(page, info.project.use.hasTouch);
  const row = [1, 1, ...fill(15, 0), 3];
  await opening(page, { random: 0, cpu: true, deck: openingDeck([row, row]) });
  await start();
  await ready(0);
  await expect(at('#lane1 .pairs')).toHaveText('✓');
  await expect(seeds(1)).toHaveCount(1);
  await pair(0, 3);
  await expect(at('#advance')).toBeVisible();
  await expect(seeds(0)).toHaveCount(0);
  await expect(seeds(1)).toHaveCount(0);
  await expect(at('#dh')).toHaveText('322 / 408');
  await play('#book');
  await expect(at('#report p').filter({ hasText: '1 顆種子自然枯萎' })).toHaveCount(2);
  await expect(at('#report p').filter({ hasText: /點，巨鹿回復 \d+ 血/ })).toHaveCount(0);
});
