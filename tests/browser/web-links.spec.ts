import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { build, normalizePath, preview } from 'vite';
import { attackPath } from '../../src/hunt/attack-path';
import { bosses } from '../../src/hunt/roster';

test.use({ reducedMotion: 'reduce' });

type Setup = { links: [number, [number, number], [number, number]][]; lethalSeat?: number };
const fill = (count: number, card: number) => Array<number>(count).fill(card);
let server: Awaited<ReturnType<typeof preview>>;

test.beforeAll(async ({}, info) => {
  const outDir = info.outputPath('web-site');
  await build({
    configFile: false, root: '.preview', publicDir: false, logLevel: 'error',
    resolve: { alias: [{ find: /^\.\/commissions$/, replacement: normalizePath(resolve('tests/browser/web-commissions.ts')) }] },
    build: { outDir, emptyOutDir: true, rolldownOptions: { input: [resolve('.preview/index.html'), resolve('.preview/hunt.html')] } },
  });
  server = await preview({
    configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 },
  });
});

test.afterAll(async () => { await server?.close(); });

async function field(page: Page, touch: boolean | undefined, hands: number[][], setup: Setup) {
  const team = hands.length;
  const deck = fill(team * 30, 3);
  const plan = attackPath({ id: bosses.silk.moves[0].id, baseSize: 18, size: 18, bonus: 0 }, team, deck.length);
  plan.dest.forEach((row, i) => row.forEach((slot, j) => deck[slot] = hands[i][j]));
  await page.addInitScript(({ team, deck, setup }) => {
    if (parent === window) {
      localStorage.setItem('test.web.setup', JSON.stringify(setup));
      localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
        team, target: 'silk', manual: '234'.slice(0, team - 1),
        party: ['chidori', 'homura', 'yukino', 'yozuki'],
      }));
      return;
    }
    Math.random = () => .8;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck.length) bytes.set(deck);
      else bytes.fill(3);
      return bytes;
    } });
  }, { team, deck, setup });
  const press = (locator: Locator) => touch ? locator.tap() : locator.click();
  const at = (selector: string) => page.frameLocator('iframe').locator(selector);
  const play = (selector: string) => press(at(selector));
  const lane = (seat: number, selector: string) => at('#lane' + seat + ' ' + selector);
  const cards = (seat: number) => lane(seat, '.card');
  const pair = async (seat: number, a: number, b: number) => {
    await press(cards(seat).nth(a));
    await press(cards(seat).nth(b));
  };
  const idle = () => expect(at('#training')).toBeEnabled();
  await page.goto(server.resolvedUrls!.local[0]);
  await press(page.getByRole('button', { name: '出發討伐', exact: true }));
  await idle();
  return { press, at, play, lane, cards, pair, idle };
}

test('四條蛛絲等待他排完成選取，跨排火傷、燃燒、充能歸焰華，重試重現', async ({ page }, info) => {
  const hands = [
    [2, 2, 3, 0, 1, ...fill(13, 3)],
    [1, 0, 1, 2, 3, ...fill(13, 0)],
    [2, 0, 2, 1, 3, ...fill(13, 1)],
    [3, 0, 3, 1, 2, ...fill(13, 1)],
  ];
  const { press, at, play, lane, cards, pair, idle } = await field(page, info.project.use.hasTouch, hands, {
    links: [[1, [0, 0], [1, 1]], [2, [1, 2], [2, 1]], [3, [2, 2], [3, 1]], [4, [3, 2], [0, 3]]],
  });
  const run = async () => {
    await expect(at('[data-link]')).toHaveCount(8);
    await press(cards(1).nth(0));
    await pair(0, 0, 1);
    await idle();
    await expect(lane(1, '.card').nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(lane(1, '[data-link="1"]')).toHaveCount(1);
    await expect(lane(1, '.who')).toBeDisabled();
    await press(cards(3).nth(0));
    await expect(cards(3).nth(0)).toHaveAttribute('aria-pressed', 'true');
    await lane(1, '.palm').press('Escape');
    await expect(at('[data-link]')).toHaveCount(0);
    await idle();
    await expect(lane(0, '.pairs')).toHaveText('◆◇');
    await expect(lane(1, '.pairs')).toHaveText('◆◆');
    await expect(lane(1, '.active')).toContainText('13 / 20');
    await expect(lane(2, '.pairs')).toHaveText('◆◆');
    await expect(lane(3, '.pairs')).toHaveText('◆◆');
    await play('#book');
    await expect(at('#report p').filter({ hasText: /^跨排連動/ })).toHaveCount(4);
    await expect(at('#report')).toContainText('6 點（倍率前燃燒 ＋1 點）');
    const report = await at('#report').innerText();
    await play('#guidebook button');
    return report;
  };
  const first = await run();
  await play('#retry');
  await idle();
  await expect(await run()).toBe(first);
});

test('已收招的焰華仍可被牽動，只結算一次且共同收招先等移牌完成', async ({ page }, info) => {
  const { at, play, lane, cards, pair, idle } = await field(page, info.project.use.hasTouch,
    [[2, 2, ...fill(16, 1)], [0, 1, ...fill(9, 3), 2, 3, 2, 3, 2, 3, 1]],
    { links: [[1, [0, 4], [1, 0]]] });
  await pair(1, 4, 5);
  await idle();
  await pair(1, 1, 8);
  await idle();
  await expect(lane(1, '.accept')).toHaveText('承受 1');
  await play('#lane1 .accept');
  await idle();
  await expect(lane(1, '.pairs')).toHaveText('✓');
  await expect(cards(1)).toHaveCount(7);
  await pair(0, 0, 1);
  await idle();
  await pair(0, 1, 2);
  await expect(at('#advance')).toBeVisible();
  await expect(cards(1)).toHaveCount(6);
  await expect(lane(1, '.pairs')).toHaveText('✓');
  await expect(lane(1, '.hearts')).toHaveText('♥ 12');
  await expect(lane(1, '.active')).toContainText('13 / 20');
  await play('#book');
  await expect(at('#report p').filter({ hasText: /^跨排連動/ })).toHaveCount(1);
});

async function drag(page: Page, context: BrowserContext, target: Locator, touch: boolean | undefined) {
  const box = (await target.boundingBox())!;
  const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2);
  if (touch) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 25, y }] });
    return () => cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y);
  return async () => {
    await page.mouse.move(2, 2);
    await page.mouse.up();
  };
}

test('拖曳中的目標延後，取消後可交接操作並移除原牌', async ({ page, context }, info) => {
  const { at, play, lane, cards, idle } = await field(page, info.project.use.hasTouch,
    [[2, 2, ...fill(16, 1)], [0, 2, 1, ...fill(15, 3)]], { links: [[1, [0, 0], [1, 0]]] });
  const finishDrag = await drag(page, context, cards(1).nth(1), info.project.use.hasTouch);
  await expect(lane(1, '.who')).toBeDisabled();
  await lane(0, '.palm').press('d');
  await lane(0, '.palm').press('Space');
  await lane(0, '.palm').press('d');
  await lane(0, '.palm').press('Space');
  await expect(lane(0, '.pairs')).toHaveText('◆◇');
  await expect(lane(0, '[data-link]')).toHaveCount(0);
  await expect(lane(1, '[data-link]')).toHaveCount(1);
  await finishDrag();
  await expect(lane(1, '[data-link]')).toHaveCount(0);
  await idle();
  await play('#lane1 .who');
  await expect(lane(1, '.who')).toContainText('電腦');
  await expect(at('#advance')).toBeHidden();
});

test('兩端接近同時出招時保留原位的下一張，致命出招取消阻塞佇列', async ({ page }, info) => {
  const { press, at, play, lane, cards, pair, idle } = await field(page, info.project.use.hasTouch,
    [[2, 2, 1, 1, ...fill(14, 3)], [0, 0, 2, 1, ...fill(14, 3)], fill(18, 2)],
    { links: [[1, [0, 0], [1, 0]], [2, [0, 2], [1, 2]]], lethalSeat: 2 });
  const retained = await cards(1).nth(2).getAttribute('data-card-id');
  await press(cards(1).nth(0));
  await pair(0, 0, 1);
  await expect(lane(0, '[data-link="1"]')).toHaveCount(0);
  await press(cards(1).nth(1));
  await idle();
  await expect(cards(1)).toHaveCount(16);
  await expect(cards(1).nth(0)).toHaveAttribute('data-card-id', retained!);
  await press(cards(1).nth(1));
  await pair(0, 0, 1);
  await expect(lane(0, '[data-link="2"]')).toHaveCount(0);
  await expect(lane(1, '[data-link="2"]')).toHaveCount(1);
  await pair(2, 0, 1);
  await expect(at('#advance')).toHaveText('回港結算');
  await expect(cards(1)).toHaveCount(16);
  await expect(lane(1, '.hearts')).toHaveText('♥ 12');
  await play('#book');
  await expect(at('#report')).toContainText('討伐成功');
  await expect(at('#report p').filter({ hasText: /^跨排連動/ })).toHaveCount(0);
});

test('致命命中後停止已進入演出的蛛絲，未命中的原牌與充能保留', async ({ page }, info) => {
  const { press, at, play, lane, cards, pair, idle } = await field(page, info.project.use.hasTouch,
    [[2, 2, ...fill(16, 1)], [0, 2, 0, ...fill(15, 3)], fill(18, 2)],
    { links: [[1, [0, 0], [1, 0]]], lethalSeat: 2 });
  const original = await lane(1, '[data-link="1"]').getAttribute('data-card-id');
  await press(cards(1).nth(1));
  await pair(0, 0, 1);
  await idle();
  const started = await lane(2, '.palm').evaluate(async hand => {
    // 兩道指令在一個瀏覽器工作中送出。蛛絲演出開始後，另一排的致命配對比蛛絲先命中。
    for (const card of [...hand.querySelectorAll('.card')].slice(0, 2)) {
      card.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    await Promise.resolve();
    return document.querySelector('#lane1 .message.live')?.textContent;
  });
  expect(started).toContain('跨排連動');
  await expect(at('#advance')).toHaveText('回港結算');
  await expect(cards(1)).toHaveCount(18);
  await expect(lane(1, '[data-link="1"]')).toHaveAttribute('data-card-id', original!);
  await expect(lane(1, '.active')).toContainText('12 / 20');
  await play('#book');
  await expect(at('#report p').filter({ hasText: /^跨排連動/ })).toHaveCount(0);
});
