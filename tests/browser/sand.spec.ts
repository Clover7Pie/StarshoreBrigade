import { expect, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { controls } from './controls';
import { test } from './site';

const repeated = (length: number, color: number) => Array<number>(length).fill(color);
const forms = ['沙塵', '流沙漩渦', '黃金沙暴', '沙海大葬'];

function openingDeck(row: number[]) {
  const deck = repeated(60, 1);
  const { dest } = attackPath({ id: 'sand1', size: 18, baseSize: 18, bonus: 0 }, 2, deck.length);
  dest.forEach(slots => slots.forEach((slot, i) => deck[slot] = row[i]));
  return deck;
}

async function open(page: Page, settings: { deck?: number[]; reserve?: number[]; random?: number; rolls?: number[]; cpu?: boolean } = {}) {
  await page.addInitScript(({ deck, reserve, random, rolls, cpu }) => {
    if (parent === window) {
      localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
        team: 2, manual: cpu ? '' : '2', party: ['chidori', 'chidori'], cpuStyles: ['balanced', 'support'],
      }));
      localStorage.setItem('starshore.hunt.autoFollow', 'false');
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck?.length) bytes.set(deck);
      else if (bytes.length === reserve?.length) bytes.set(reserve);
      else bytes.fill(1);
      return bytes;
    } });
    Math.random = () => rolls?.shift() ?? random ?? .12;
  }, settings);
  await page.goto('/');
}

function field(page: Page, touch = false) {
  const { press } = controls(page, touch);
  const battle = page.frameLocator('iframe');
  const at = (selector: string) => battle.locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const marks = (seat: number) => at('#lane' + seat + ' .card[data-mark]');
  const ids = (seat: number) => cards(seat).evaluateAll(values => values.map(card => Number(card.getAttribute('data-card-id'))));
  const pair = async (seat: number, a = 1, b = 2) => {
    await press(cards(seat).nth(a));
    await press(cards(seat).nth(b));
    await expect(at('#training')).toBeEnabled();
  };
  const start = async () => {
    await press(page.getByRole('button', { name: /^金沙帝蠍/ }));
    await expect(page.locator('.quest')).toContainText('弱點 暗　抗性 火');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName('金沙帝蠍討伐戰');
  };
  const ready = async (form: number) => {
    await expect(at('#stage [data-sand-form]')).toHaveAttribute('data-sand-form', String(form));
    await expect(at('#round')).toContainText(forms[form]);
    await expect(at('#training')).toBeEnabled({ timeout: 15000 });
  };
  const next = async () => {
    await expect(at('#advance')).toBeVisible();
    await play('#advance');
  };
  return { at, cards, ids, marks, next, pair, play, press, ready, start };
}

test.use({ reducedMotion: 'reduce' });

test('預告左右流沙區，第一對完整結束才移動原牌，重試完全還原', async ({ page }, info) => {
  const row = [3, 1, 0, 2, 1, 0, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 0, 1];
  await open(page, { deck: openingDeck(row), rolls: [.22, .1, .22, .9] });
  const { at, ids, marks, pair, play, ready, start } = field(page, info.project.use.hasTouch);
  await start();
  await ready(0);
  const original = [await ids(0), await ids(1)];
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) {
      await play('#retry');
      await ready(0);
    }
    for (const [seat, icon] of ['←', '→'].entries()) {
      await expect(marks(seat)).toHaveCount(4);
      await expect(marks(seat).first()).toHaveAttribute('data-mark', icon);
      await expect(marks(seat).first()).toHaveAccessibleName(/流沙區/);
      await expect(at('#lane' + seat + ' .message')).toContainText(icon + ' 第 4–7 張');
      expect(await ids(seat)).toEqual(original[seat]);
      await pair(seat, 5, 11);
      await expect(marks(seat)).toHaveCount(0);
      await expect(at('#lane' + seat + ' .pairs')).toHaveText('◆◇');
      const order = seat ? [6, 3, 4] : [4, 6, 3];
      const indices = [0, 1, 2, ...order, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17];
      expect(await ids(seat)).toEqual(indices.map(i => original[seat][i]));
    }
  }
});

test('續配讀取移位後的牌，改為追擊即結束本排行動', async ({ page }, info) => {
  const row = [3, 0, 3, 0, ...repeated(12, 1), 2, 2];
  await open(page, { deck: openingDeck(row), random: 0 });
  const { at, ids, pair, play, ready, start } = field(page, info.project.use.hasTouch);
  await start();
  await ready(0);
  await pair(0, 9, 10);
  expect(await ids(0)).toEqual([1, 2, 3, 0, 16, 17]);
  await play('#lane0 .continue');
  await pair(0, 0, 2);
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  expect(await ids(0)).toEqual([16, 17]);
  await play('#retry');
  await pair(0, 9, 10);
  await play('#lane0 .accept');
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await expect(at('#lane0 .continue')).toBeHidden();
  expect(await ids(0)).toEqual([1, 2, 3, 0, 16, 17]);
});

test('正式討伐可歷經四階，三種演出保留方向箭頭並以砂牌收尾', async ({ page }, info) => {
  await open(page);
  const { at, cards, marks, next, pair, play, ready, start } = field(page, info.project.use.hasTouch);
  await start();
  for (const form of [0, 1, 2, 3]) {
    await ready(form);
    await expect(at('#stage [data-sand-tail]')).toHaveCount(3);
    await play('#book');
    const mode = ['full', 'fast', 'simple', 'simple'][form];
    await at('#effects').selectOption(mode);
    await expect(at('html')).toHaveAttribute('data-effects', mode);
    await play('#guidebook button');
    for (const seat of [0, 1]) {
      await expect(marks(seat)).toHaveCount(4 + form * 2);
      await expect(marks(seat).first()).toHaveAttribute('data-mark', '←');
      const suits = await cards(seat).evaluateAll(values => values.map(card => card.getAttribute('data-c')));
      expect(new Set(suits)).toEqual(new Set([form === 3 ? '4' : '1']));
    }
    await pair(0);
    if (form < 3) await pair(1);
    else {
      await expect(at('#dh')).toHaveText(/^0 \/ /);
      await expect(at('#lane0 .active')).toContainText('12 / 20');
    }
    await next();
  }
  await expect(page.locator('.recap h2')).toHaveText('討伐成功');
  await expect(page.locator('.recipe')).toContainText('金螯');
  await expect(page.locator('.recipe')).toContainText('金沙核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

test('第三階跳階擊殺仍可查看四階造型和流沙遺跡的故事', async ({ page }, info) => {
  // 第二波結尾留下 84 張舊牌，第三波的新牌從本波傷害補入。
  const { dest } = attackPath({ id: 'sand3', size: 26, baseSize: 22, bonus: 4 }, 2, 212);
  const reserve = repeated(22 * 22 * 2, 1);
  for (const row of dest) for (let i = 0; i < row.length / 2; i++) {
    const a = row[i], b = row[row.length - 1 - i];
    const color = a < 84 || b < 84 ? 1 : i % 2 ? 3 : 2;
    if (a >= 84) reserve[a - 84] = color;
    if (b >= 84) reserve[b - 84] = color;
  }
  await open(page, { reserve, random: .64 });
  const { at, cards, next, pair, press, ready, start } = field(page, info.project.use.hasTouch);
  await start();
  for (const form of [0, 1]) {
    await ready(form);
    await pair(0);
    await pair(1);
    await next();
  }
  await ready(2);
  const center = Math.floor((await cards(0).count()) / 2) - 1;
  await pair(0, center, center + 1);
  if (!(await at('#dh').textContent())?.startsWith('0 /')) await pair(1, center, center + 1);
  await expect(at('#tip')).toContainText('跳過第四階');
  await next();
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await press(page.locator('#codex'));
  await expect(page.locator('.codexStory')).toContainText('流沙遺跡');
  await expect(page.locator('.codexFacts')).toContainText('金沙劍');
  await expect(page.locator('.codexFacts')).toContainText('沙漠獵手');
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toContainText('沙海大葬');
  await expect(page.locator('.codexStage [data-sand-form]')).toHaveAttribute('data-sand-form', '3');
});

test('支援電腦預判向左流沙，依移位結果繼續配對並收招', async ({ page }, info) => {
  const row = [0, 0, 1, 2, 1, 0, 1, 2, 1, 3, 2, 1, 0, 3, 0, 0, 0, 1];
  await page.addInitScript(() => {
    if (parent === window) return;
    const observer = new MutationObserver(() => {
      const lane = document.querySelector('#lane1');
      if (!lane?.querySelector('.message')?.textContent?.includes('流沙已移動 4 張')) return;
      if (lane.querySelector('.pairs')?.textContent !== '◆◇') return;
      document.documentElement.dataset.firstSandOrder = Array.from(lane.querySelectorAll('.card'))
        .map(card => Number(card.getAttribute('data-card-id')) - 18).join(',');
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true, characterData: true });
  });
  await open(page, { deck: openingDeck(row), rolls: [.22, .1, .22, .1], cpu: true });
  const { at, start } = field(page, info.project.use.hasTouch);
  await start();
  await expect(at('html')).toHaveAttribute('data-first-sand-order', '0,1,2,4,5,6,3,7,8,10');
  await expect(at('#lane1 .pairs')).toHaveText('✓');
});
