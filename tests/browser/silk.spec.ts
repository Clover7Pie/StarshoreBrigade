import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

const fill = (n: number, color: number) => Array<number>(n).fill(color);
const titles = ['牽絲', '捕獵蛛網', '命運纏繞', '千絲萬劫'];

async function opening(page: Page, options: { hands?: number[][]; hero?: 'homura'; color?: number; team?: 2 | 4 } = {}) {
  const { hands, hero, color = 1, team = 2 } = options;
  const deck = fill(team * 30, color);
  if (hands) {
    const { dest } = attackPath({ id: 'silk1', size: 18, baseSize: 18, bonus: 0 }, 2, deck.length);
    dest.forEach((row, seat) => row.forEach((index, position) => { deck[index] = hands[seat][position]; }));
  }
  await page.addInitScript(({ deck, color, hero, team }) => {
    if (parent === window) {
      localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
        team, manual: '234'.slice(0, team - 1), party: [hero ?? 'chidori', 'homura', 'chidori', 'chidori'],
        preferences: { autoFollow: true },
      }));
      return;
    }
    Object.defineProperty(crypto, 'getRandomValues', { value: (data: Uint8Array) => {
      if (data.length === deck.length) data.set(deck);
      else data.fill(color);
      return data;
    } });
    Math.random = () => .1;
  }, { deck, color, hero, team });
  await page.goto('/');
}

function controls(page: Page, touch = false) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const frame = page.frameLocator('iframe');
  const at = (selector: string) => frame.locator(selector);
  const play = (selector: string) => press(at(selector));
  const cards = (seat: number) => at('#lane' + seat + ' .card');
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, left = 1, right = left + 1) => {
    await press(cards(seat).nth(left));
    await press(cards(seat).nth(right));
    await idle();
  };
  async function launch() {
    await press(page.getByRole('button', { name: /^幽絲蛛后/ }));
    await expect(page.locator('.quest')).toContainText('弱點 火　抗性 暗');
    await press(page.getByRole('button', { name: '出發討伐' }));
    await expect(at('#stage')).toHaveAccessibleName('幽絲蛛后討伐戰');
    await idle();
  }
  async function ready(form: number) {
    await idle();
    await expect(at('#stage [data-silk-form]')).toHaveAttribute('data-silk-form', String(form));
    await expect(at('#round')).toContainText(titles[form]);
    await expect(at('#silkThreads path')).toHaveCount(form + 1);
  }
  return { press, at, play, cards, idle, pair, launch, ready };
}

test('正式蛛絲沿原牌移動，待另一排取消選牌才結算焰華燃燒和充能，重試還原同號端點', async ({ page }, info) => {
  const { at, press, play, pair, cards, idle, launch, ready } = controls(page, info.project.use.hasTouch);
  await opening(page, { hands: [[2, 2, 1, 3, ...fill(14, 1)], [1, 0, 1, 2, ...fill(14, 3)]] });
  await launch();
  await ready(0);
  const path = at('#silkThreads path[data-link="1"]');
  const end = at('#lane1 .card[data-link="1"]');
  const id = await end.getAttribute('data-card-id');
  const firstGeometry = await path.getAttribute('d');
  await expect(path).toHaveAttribute('data-second', id!);
  await expect(end).toHaveAccessibleName(/火.*蛛絲 1/);
  await pair(1, 0, 2);
  await expect(end).toHaveAttribute('data-card-id', id!);
  await expect(end).toHaveAttribute('data-i', '0');
  await expect(path).not.toHaveAttribute('d', firstGeometry!);
  await press(cards(1).nth(1));
  await pair(0, 0, 1);
  await expect(path).toHaveCount(0);
  await expect(end).toHaveAttribute('data-card-id', id!);
  await expect(at('#lane1 .who')).toBeDisabled();
  await press(cards(1).nth(1));
  await expect(end).toHaveCount(0);
  await idle();
  await expect(at('#lane1 .active')).toContainText('13 / 20');
  await expect(at('#lane1 .pairs')).toHaveText('◆◇');
  await play('#book');
  await expect(at('#report').getByText(/跨排連動.*2 點/)).toHaveCount(1);
  await play('#guidebook button');
  await play('#retry');
  await ready(0);
  await expect(end).toHaveAttribute('data-card-id', id!);
  await expect(end).toHaveAttribute('data-i', '1');
  await expect(at('#lane1 .active')).toContainText('12 / 20');
});

async function settleWave(battle: ReturnType<typeof controls>, fireSkills = false, team = 2) {
  for (let seat = 0; seat < team; seat++) {
    if ((await battle.at('#dh').textContent())?.startsWith('0 /')) break;
    if (await battle.cards(seat).count() >= 2) await battle.pair(seat);
    const active = battle.at('#lane' + seat + ' .active');
    if (fireSkills && await active.isEnabled()) {
      await battle.press(active);
      await battle.idle();
    }
    const accept = battle.at('#lane' + seat + ' .accept');
    if (await accept.isVisible()) await battle.press(accept);
  }
  await expect(battle.at('#advance')).toBeVisible();
}

test('蛛后四階連線一至四條，三種演出可用，千絲萬劫才發絲牌並能通關領獎', async ({ page }, info) => {
  const battle = controls(page, info.project.use.hasTouch);
  const { at, play, cards, launch, ready } = battle;
  await opening(page);
  await launch();
  for (let form = 0; form < 4; form++) {
    await ready(form);
    const ends = at('.card[data-link]');
    await expect(ends).toHaveCount((form + 1) * 2);
    for (let n = 1; n <= form + 1; n++) {
      await expect(at('#lane0 .card[data-link="' + n + '"]')).toHaveCount(1);
      await expect(at('#lane1 .card[data-link="' + n + '"]')).toHaveCount(1);
    }
    const colors = await cards(0).evaluateAll(tiles => tiles.map(tile => tile.getAttribute('data-c')));
    expect(new Set(colors)).toEqual(new Set([form === 3 ? '4' : '1']));
    if (form < 3) {
      await play('#book');
      const effects = ['fast', 'full', 'simple'][form];
      await at('#effects').selectOption(effects);
      await expect(at('html')).toHaveAttribute('data-effects', effects);
      await play('#guidebook button');
    }
    await settleWave(battle);
    if (form === 3) await expect(at('#lane0 .active')).toContainText('12 / 20');
    await play('#advance');
  }
  await expect(page.locator('.recap h2')).toHaveText('討伐成功');
  await expect(page.locator('.recipe')).toContainText('幽絲');
  await expect(page.locator('.recipe')).toContainText('幽蛛核心');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
});

test('焰華乘火弱點提前擊殺，首勝報酬和圖鑑保留完整千絲萬劫造型', async ({ page }, info) => {
  const battle = controls(page, info.project.use.hasTouch);
  const { at, play, press, launch, idle } = battle;
  await opening(page, { hero: 'homura', color: 0 });
  await launch();
  for (let wave = 1; wave <= 3; wave++) {
    await idle();
    await settleWave(battle, true);
    if ((await at('#dh').textContent())?.startsWith('0 /')) break;
    await play('#advance');
  }
  await expect(at('#tip')).toContainText('跳過第四階');
  await play('#advance');
  await expect(page.locator('.recipe b')).toHaveText(['＋3', '＋1']);
  await press(page.locator('#codex'));
  await expect(page.locator('.codexStory')).toContainText('地底洞窟');
  await expect(page.locator('.codexFacts')).toContainText('幽蛛劍');
  await expect(page.locator('.codexFacts')).toContainText('命運共鳴');
  await press(page.locator('[data-go="codexForm"][data-form="3"]'));
  await expect(page.locator('.codexStage figcaption')).toContainText('千絲萬劫');
  await expect(page.locator('.codexStage [data-silk-form]')).toHaveAttribute('data-silk-form', '3');
});

test('四席終階的蛛絲分屬不同排，線條不會攔截拖牌', async ({ page, context }, info) => {
  const touch = info.project.use.hasTouch;
  const battle = controls(page, touch);
  const { at, cards, play, launch, ready } = battle;
  await opening(page, { team: 4 });
  await launch();
  for (let form = 0; form < 3; form++) {
    await ready(form);
    await settleWave(battle, false, 4);
    await play('#advance');
  }
  await ready(3);
  const paths = at('#silkThreads path');
  for (let n = 1; n <= 4; n++) {
    const ends = at('.card[data-link="' + n + '"]');
    await expect(ends).toHaveCount(2);
    const seats = await ends.evaluateAll(cards => cards.map(card => card.closest('.lane')?.id));
    expect(new Set(seats).size).toBe(2);
    await expect(paths.nth(n - 1)).toHaveCSS('pointer-events', 'none');
  }
  const from = (await cards(0).nth(1).boundingBox())!, to = (await cards(0).nth(2).boundingBox())!;
  const a = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const b = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  if (touch) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y);
    await page.mouse.up();
  }
  await expect(cards(0)).toHaveCount(0);
});
