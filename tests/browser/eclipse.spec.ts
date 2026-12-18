import { expect, type Page } from '@playwright/test';
import { controls } from './controls';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });
const names = ['暮色降臨', '血月狼嚎', '黑日降臨', '永恆日蝕'];
const figures = ['日蝕 火、雷', '月蝕 冰、暗'];

async function opening(page: Page, color: number, cpu = false) {
  await page.addInitScript(({ color, cpu }) => {
    if (parent === window) {
      if (!localStorage.getItem('starshore.hunt.port.25')) {
        localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
          team: 2, manual: cpu ? '' : '2', party: ['chidori', cpu ? 'yozuki' : 'chidori'],
          cpuStyles: ['balanced', 'balanced'], thunder: { wins: 3 },
          loadouts: [{}, { yozuki: { passive: 'thunder' } }],
          preferences: { effects: 'simple' },
        }));
      }
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => bytes.fill(color) });
    Math.random = () => .1;
  }, { color, cpu });
  await page.goto('/');
}

function field(page: Page, touch = false) {
  const { press } = controls(page, touch);
  const iframe = page.frameLocator('iframe');
  const at = (selector: string) => iframe.locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const idle = () => expect(at('#training')).toBeEnabled({ timeout: 12_000 });
  const pair = async (seat: number) => {
    await press(cards(seat).nth(1));
    await press(cards(seat).nth(2));
    await idle();
  };
  const start = async () => {
    await press(page.getByRole('button', { name: /^蝕日魔狼/ }));
    await expect(page.locator('.quest')).toContainText('弱點 雷　抗性 暗');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName('蝕日魔狼討伐戰');
    await idle();
  };
  const next = async () => {
    await expect(at('#advance')).toBeVisible();
    await play('#advance');
  };
  return { press, at, play, cards, idle, pair, start, next };
}

test('四階輪流日月蝕，重試保持天象，終階蝕牌可消且不充能', async ({ page }, info) => {
  test.setTimeout(85_000);
  const { at, play, cards, idle, pair, start, next } = field(page, info.project.use.hasTouch);
  await opening(page, 1);
  await start();
  for (const [form, percent] of [10, 15, 20, 25].entries()) {
    await expect(at('#round')).toContainText(names[form]);
    await idle();
    await expect(at('#stage [data-eclipse-form]')).toHaveAttribute('data-eclipse-form', String(form));
    const weather = at('#mechanicForecast');
    const context = figures[form % 2];
    const coming = figures[1 - form % 2];
    await expect(weather).toContainText(`本波 ${context} ＋${percent}%`);
    await expect(weather).toContainText(`下波 ${coming} ＋${percent}%`);
    await expect(weather).toBeInViewport();
    await expect(at('#stage')).toHaveAttribute('data-condition', form % 2 === 0 ? 'sun' : 'moon');
    const colors = await cards(0).evaluateAll(cards => cards.map(card => card.getAttribute('data-c')));
    expect(new Set(colors)).toEqual(new Set([form === 3 ? '4' : '1']));
    if (form < 3) {
      await play('#book');
      const mode = ['fast', 'full', 'simple'][form];
      await at('#effects').selectOption(mode);
      await expect(at('html')).toHaveAttribute('data-effects', mode);
      await expect(at('#report')).toContainText(`本波 ${context} ＋${percent}%`);
      await play('#guidebook button');
    }
    if (form === 1) {
      const life = await at('#dh').textContent();
      await pair(0);
      await play('#retry');
      await idle();
      await expect(at('#dh')).toHaveText(life!);
      await expect(weather).toContainText(`本波 ${context} ＋${percent}%`);
      expect(await cards(0).evaluateAll(cards => cards.map(card => card.getAttribute('data-c')))).toEqual(colors);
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
  await expect(page.locator('.recipe')).toContainText('黑鬃');
  await expect(page.locator('.recipe')).toContainText('蝕日核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

test('跳過第四階首勝仍可在圖鑑查到終階、蝕日劍與孤狼之魂', async ({ page }, info) => {
  const { press, at, idle, pair, start, next } = field(page, info.project.use.hasTouch);
  await opening(page, 0);
  await start();
  for (const form of [0, 1, 2]) {
    await expect(at('#round')).toContainText(names[form]);
    await idle();
    await pair(0);
    if (!(await at('#dh').textContent())?.startsWith('0 /')) await pair(1);
    if (form === 2) await expect(at('#tip')).toContainText('跳過第四階');
    await next();
  }
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await press(page.locator('#codex'));
  await expect(page.locator('.codexStory')).toContainText('黯月荒原');
  await expect(page.locator('.codexFacts')).toContainText('蝕日劍');
  await expect(page.locator('.codexFacts')).toContainText('孤狼之魂');
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toContainText('永恆日蝕');
  await expect(page.locator('.codexStage [data-eclipse-form]')).toHaveAttribute('data-eclipse-form', '3');
});

test('夜月電腦在日蝕保留滿充能，等到月蝕再施放狂暴', async ({ page }, info) => {
  const { at, idle, pair, start, next } = field(page, info.project.use.hasTouch);
  await opening(page, 3, true);
  await start();
  await expect(at('#mechanicForecast')).toContainText('本波 日蝕');
  await expect(at('#lane1 .pairs')).toHaveText('✓');
  await expect(at('#lane1 .active')).toContainText('20 / 20');
  await expect(at('#lane1 .hearts')).toHaveText('♥ 12');
  await pair(0);
  await next();
  await expect(at('#mechanicForecast')).toContainText('本波 月蝕');
  await idle();
  await expect(at('#lane1')).toHaveClass(/enraged/, { timeout: 12_000 });
});
