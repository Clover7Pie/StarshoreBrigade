import { expect, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { formHP } from '../../src/hunt/balance';
import { controls } from './controls';
import { test } from './site';

const fill = (length: number, color: number) => Array<number>(length).fill(color);
const forms = ['岩甲', '山岳之盾', '大地守護', '不動神山'];

function openingDeck(row: number[]) {
  const deck = fill(60, 0);
  const { dest } = attackPath({ id: 'stone1', size: 18, baseSize: 18, bonus: 0 }, 2, deck.length);
  dest.forEach(slots => slots.forEach((slot, i) => deck[slot] = row[i]));
  return deck;
}

async function open(page: Page, settings: { deck?: number[]; reserve?: number[]; random?: number; cpu?: boolean } = {}) {
  await page.addInitScript(({ deck, reserve, random, cpu }) => {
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
      else bytes.fill(0);
      return bytes;
    } });
    Math.random = () => random ?? .12;
  }, settings);
  await page.goto('/');
}

function field(page: Page, touch = false) {
  const { press } = controls(page, touch);
  const battle = page.frameLocator('iframe');
  const at = (selector: string) => battle.locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const status = (seat: number) => at('#lane' + seat + ' .message');
  const pair = async (seat: number, a = 1, b = 2) => {
    await press(cards(seat).nth(a));
    await press(cards(seat).nth(b));
    await expect(at('#training')).toBeEnabled();
  };
  const start = async () => {
    await press(page.getByRole('button', { name: /^蒼岩玄龜/ }));
    await expect(page.locator('.quest')).toContainText('弱點 雷　抗性 冰');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName('蒼岩玄龜討伐戰');
  };
  const ready = async (form: number) => {
    await expect(at('#stage [data-stone-form]')).toHaveAttribute('data-stone-form', String(form));
    await expect(at('#round')).toContainText(forms[form]);
    await expect(at('#training')).toBeEnabled({ timeout: 15000 });
    await expect(at('#stage')).toHaveAttribute('data-condition', 'armored');
  };
  const next = async () => {
    await expect(at('#advance')).toBeVisible();
    await play('#advance');
  };
  return { at, cards, next, pair, play, press, ready, start, status };
}

test.use({ reducedMotion: 'reduce' });

test('岩甲各席獨立，首對減傷，續配和自動追擊各自取得破甲加成，重試還原', async ({ page }, info) => {
  const row = [3, 1, 3, 1, ...fill(12, 0), 2, 2];
  await open(page, { deck: openingDeck(row) });
  const { at, pair, play, ready, start, status } = field(page, info.project.use.hasTouch);
  await start();
  await ready(0);
  const maximum = formHP(0, 2, 'stone');
  await expect(at('.stoneBreak')).toBeHidden();
  for (const seat of [0, 1]) await expect(status(seat)).toContainText('岩甲完整・首對 −10%');
  await pair(0, 9, 10);
  await expect(status(0)).toContainText('岩甲已破・次對／追擊 ＋10%');
  await expect(status(1)).toContainText('岩甲完整・首對 −10%');
  await expect(at('#stage')).toHaveAttribute('data-condition', 'armor-broken');
  await expect(at('.stoneBreak')).toBeVisible();
  await expect(at('#dh')).toHaveText(`${maximum - 19} / ${maximum}`);
  await play('#lane0 .continue');
  await pair(0, 0, 2);
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await expect(at('#lane0 .accept')).toBeHidden();
  await expect(at('#dh')).toHaveText(`${maximum - 24} / ${maximum}`);
  await play('#retry');
  await expect(at('#stage')).toHaveAttribute('data-condition', 'armored');
  await expect(at('.stoneBreak')).toBeHidden();
  await expect(at('#dh')).toHaveText(`${maximum} / ${maximum}`);
  await expect(status(0)).toContainText('岩甲完整・首對 −10%');
  await play('#book');
  await at('#autoFollow').check();
  await play('#guidebook button');
  await pair(0, 9, 10);
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await expect(at('#lane0 .continue')).toBeHidden();
  await expect(at('#dh')).toHaveText(`${maximum - 33} / ${maximum}`);
  await expect(status(1)).toContainText('岩甲完整・首對 −10%');
});

test('歷經四階後岩牌可連消且不充能，三種演出顯示岩甲，首勝報酬正確', async ({ page }, info) => {
  await open(page);
  const { at, cards, next, pair, play, ready, start, status } = field(page, info.project.use.hasTouch);
  await start();
  for (const form of [0, 1, 2, 3]) {
    await ready(form);
    await play('#book');
    const mode = ['full', 'fast', 'simple', 'simple'][form];
    await at('#effects').selectOption(mode);
    await expect(at('html')).toHaveAttribute('data-effects', mode);
    await play('#guidebook button');
    for (const seat of [0, 1]) {
      await expect(status(seat)).toContainText('岩甲完整・首對 −' + (form + 1) * 10 + '%');
      const suits = await cards(seat).evaluateAll(values => values.map(card => card.getAttribute('data-c')));
      expect(new Set(suits)).toEqual(new Set([form === 3 ? '4' : '0']));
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
  await expect(page.locator('.recipe')).toContainText('岩甲');
  await expect(page.locator('.recipe')).toContainText('玄武核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

test('第三階跳階擊殺後首勝仍開放完整圖鑑與四階神山', async ({ page }, info) => {
  // 前兩波確實各扣 100、120 點，第三波的牌陣由 80 張留牌和 120 張補牌組成。
  const { dest } = attackPath({ id: 'stone3', size: 26, baseSize: 22, bonus: 4 }, 2, 200);
  const reserve = fill(22 * 22 * 2, 0);
  for (const row of dest) for (let i = 0; i < row.length / 2; i++) {
    const a = row[i], b = row[row.length - 1 - i];
    const color = a < 80 || b < 80 ? 0 : i % 2 ? 2 : 3;
    if (a >= 80) reserve[a - 80] = color;
    if (b >= 80) reserve[b - 80] = color;
  }
  await open(page, { reserve, random: .62 });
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
  await expect(page.locator('.codexStory')).toContainText('浮空岩島');
  await expect(page.locator('.codexFacts')).toContainText('玄武劍');
  await expect(page.locator('.codexFacts')).toContainText('不動如山');
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toContainText('不動神山');
  await expect(page.locator('.codexStage [data-stone-form]')).toHaveAttribute('data-stone-form', '3');
});

test('支援電腦先破岩甲，再用保留的長連消進攻並收招', async ({ page }, info) => {
  const row = [0, 0, 3, 1, ...fill(12, 0), 1, 3];
  await page.addInitScript(() => {
    if (parent === window) return;
    const observer = new MutationObserver(() => {
      const lane = document.querySelector('#lane1');
      if (!lane?.querySelector('.message')?.textContent?.includes('岩甲已破')) return;
      if (lane.querySelector('.pairs')?.textContent !== '◆◇') return;
      document.documentElement.dataset.firstStoneCount = String(lane.querySelectorAll('.card').length);
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true, characterData: true });
  });
  await open(page, { deck: openingDeck(row), cpu: true });
  const { at, cards, start } = field(page, info.project.use.hasTouch);
  await start();
  await expect(at('html')).toHaveAttribute('data-first-stone-count', '16');
  await expect(at('#lane1 .pairs')).toHaveText('✓');
  await expect(cards(1)).toHaveCount(0);
});
