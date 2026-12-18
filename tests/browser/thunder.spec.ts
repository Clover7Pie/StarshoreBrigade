import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

const fill = (n: number, color: number) => Array<number>(n).fill(color);
const titles = ['雷羽', '雷雲風暴', '萬雷轟頂', '天罰神雷'];

async function opening(page: Page, deck: number[] = [], reserve: number[] = [], random = .1) {
  await page.addInitScript(({ deck, reserve, random }) => {
    if (parent === window) {
      localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
        team: 2, manual: '2', party: ['chidori', 'chidori'], cpuStyles: ['balanced', 'support'],
      }));
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck.length) bytes.set(deck);
      else if (bytes.length === reserve.length) bytes.set(reserve);
      else bytes.fill(3);
      return bytes;
    } });
    Math.random = () => random;
  }, { deck, reserve, random });
  await page.goto('/');
}

function controls(page: Page, touch = false) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const frame = page.frameLocator('iframe');
  const at = (selector: string) => frame.locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, left = 1) => {
    await press(cards(seat).nth(left));
    await press(cards(seat).nth(left + 1));
    await idle();
  };
  const launch = async () => {
    await press(page.getByRole('button', { name: /^雷鳴天鵬/ }));
    await expect(page.locator('.quest')).toContainText('弱點 冰　抗性 雷');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName('雷鳴天鵬討伐戰');
  };
  const ready = async (form: number) => {
    await expect(at('#stage [data-thunder-form]')).toHaveAttribute('data-thunder-form', String(form));
    await expect(at('#round')).toContainText(titles[form]);
    await idle();
  };
  const next = async () => {
    await expect(at('#advance')).toBeVisible();
    await play('#advance');
  };
  return { press, at, play, cards, idle, pair, launch, ready, next };
}

test('兩排分工補火與冰，支援電腦令天鵬墜落，只在共同收招合擊，重試清回集色', async ({ page }, info) => {
  const { at, play, pair, launch, ready } = controls(page, info.project.use.hasTouch);
  const deck = fill(60, 3);
  const { dest } = attackPath({ id: 'thunder1', size: 18, baseSize: 18, bonus: 0 }, 2, 60);
  for (const index of dest[0]) deck[index] = 0;
  for (const index of dest[1]) deck[index] = 1;
  await opening(page, deck);
  await launch();
  await ready(0);
  await expect(at('#tip')).toContainText(/火 0\/1.*冰 0\/1/);
  await pair(0);
  await expect(at('#tip')).toContainText(/火 1\/1.*冰 0\/1/);
  await expect(at('#stage')).toHaveAttribute('data-condition', 'airborne');
  await play('#lane1 .who');
  await expect(at('#stage')).toHaveAttribute('data-condition', 'grounded');
  await expect(at('#advance')).toBeVisible();
  await play('#book');
  await expect(at('#report').getByText('全隊合擊 14 點', { exact: true })).toHaveCount(1);
  await expect(at('#report')).toContainText(/火 1\/1.*冰 1\/1/);
  await play('#guidebook button');
  await play('#lane1 .who');
  await expect(at('#lane1 .who')).toHaveText(/手動/);
  await play('#retry');
  await ready(0);
  await expect(at('#stage')).toHaveAttribute('data-condition', 'airborne');
  await expect(at('#tip')).toContainText(/火 0\/1.*冰 0\/1/);
});

test('四階指定色和演出可辨，天罰神雷才發羽牌且不補充能，首勝帶回天鵬戰利品', async ({ page }, info) => {
  const { at, play, cards, pair, launch, ready, next } = controls(page, info.project.use.hasTouch);
  await opening(page);
  await launch();
  for (const [form, expected] of ['火 0/1　冰 0/1', '火 0/1　冰 0/1　雷 0/1',
    '火 0/2　冰 0/2　雷 0/2', '火 0/2　冰 0/2　雷 0/2　暗 0/2'].entries()) {
    await ready(form);
    await expect(at('#tip')).toContainText(expected);
    const colors = await cards(0).evaluateAll(tiles => tiles.map(tile => tile.getAttribute('data-c')));
    expect(new Set(colors)).toEqual(new Set([form === 3 ? '4' : '3']));
    if (form < 3) {
      await play('#book');
      const effects = ['full', 'fast', 'simple'][form];
      await at('#effects').selectOption(effects);
      await expect(at('html')).toHaveAttribute('data-effects', effects);
      await play('#guidebook button');
    }
    await pair(0);
    if (!(await at('#dh').textContent())?.startsWith('0 /')) await pair(1);
    if (form === 3) await expect(at('#lane0 .active')).toContainText('12 / 20');
    await next();
  }
  await expect(page.locator('.recap h2')).toHaveText('討伐成功');
  await expect(page.locator('.recipe')).toContainText('雷羽');
  await expect(page.locator('.recipe')).toContainText('天雷核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

function thirdWaveReserve() {
  // 先以中性暗牌跨兩階；第三波把可控制的新補牌排成對稱的冰、火。
  const { dest } = attackPath({ id: 'thunder3', size: 26, baseSize: 22, bonus: 4 }, 2, 212);
  const reserve = fill(22 * 22 * 2, 3);
  for (const seats of dest) for (let i = 0; i < seats.length / 2; i++) {
    const a = seats[i], b = seats[seats.length - 1 - i];
    const color = a < 84 || b < 84 ? 3 : i % 2 ? 1 : 0;
    if (a >= 84) reserve[a - 84] = color;
    if (b >= 84) reserve[b - 84] = color;
  }
  return reserve;
}

test('提前擊殺天鵬仍補齊戰利品，首勝解鎖完整故事、天雷劍及四階立繪', async ({ page }, info) => {
  const { at, cards, pair, press, launch, ready, next } = controls(page, info.project.use.hasTouch);
  await opening(page, [], thirdWaveReserve(), .6);
  await launch();
  for (const form of [0, 1]) {
    await ready(form);
    await pair(0);
    await pair(1);
    await next();
  }
  await ready(2);
  const center = Math.floor((await cards(0).count()) / 2) - 1;
  await pair(0, center);
  if (!(await at('#dh').textContent())?.startsWith('0 /')) await pair(1, center);
  await expect(at('#tip')).toContainText('跳過第四階');
  await next();
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await press(page.locator('#codex'));
  await expect(page.locator('.codexStory')).toContainText('暴風山巔');
  await expect(page.locator('.codexFacts')).toContainText('天雷劍');
  await expect(page.locator('.codexFacts')).toContainText('雷霆充能');
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toContainText('天罰神雷');
  await expect(page.locator('.codexStage [data-thunder-form]')).toHaveAttribute('data-thunder-form', '3');
});
