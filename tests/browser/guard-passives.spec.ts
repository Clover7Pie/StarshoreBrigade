import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

const fill = (count: number, color: number) => Array<number>(count).fill(color);

async function setup(page: Page, touch: boolean | undefined, hero: string, hands: number[][], next = 1) {
  const deck = fill(60, next);
  const plan = attackPath({ id: 'pincer', size: 18, baseSize: 18, bonus: 0 }, 2, 60);
  plan.dest.forEach((slots, i) => slots.forEach((slot, j) => deck[slot] = hands[i][j]));
  await page.addInitScript(({ hero, deck, next }) => {
    if (parent === window) {
      localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
        frost: { wins: 3 }, forest: { wins: 3 }, thunder: { wins: 3 }, stone: { wins: 3 },
        party: [hero, hero], team: 2, manual: '2',
      }));
      return;
    }
    Math.random = () => .8;
    Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
      if (bytes.length === deck.length) bytes.set(deck);
      else bytes.fill(next);
      return bytes;
    } });
  }, { hero, deck, next });
  await page.goto('/');
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const equip = async (i: number, name: string) => {
    await press(page.locator('[data-seat="' + i + '"]'));
    const slot = page.getByRole('button', { name: /討伐被動/ });
    await press(slot);
    const choice = page.getByRole('dialog').getByRole('button', { name: new RegExp(name) });
    await expect(choice).toBeEnabled();
    await press(choice);
    await expect(slot).toContainText(name);
  };
  const at = (selector: string) => page.frameLocator('iframe').locator(selector);
  const play = (selector: string) => press(at(selector));
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (i: number, first = 1) => {
    const cards = at('#lane' + i + ' .card');
    await press(cards.nth(first));
    await press(cards.nth(first + 1));
    await idle();
  };
  const deal = async () => {
    await play('#skipCast');
    await idle();
  };
  const launch = async () => {
    await press(page.locator('[data-go="start"]'));
    await deal();
  };
  const settle = async (i: number) => {
    const accept = at('#lane' + i + ' .accept');
    if (await accept.isVisible()) await press(accept);
    await idle();
    await expect(at('#lane' + i + ' .pairs')).toHaveText('✓');
  };
  return { at, play, idle, pair, deal, launch, equip, settle };
}

test('兩位夜月同裝不動如山，手動與電腦付血後都能吸回 14 血', async ({ page }, info) => {
  const { at, play, idle, pair, deal, launch, equip } = await setup(page, info.project.use.hasTouch, 'yozuki', [fill(18, 3), fill(18, 3)], 3);
  for (const i of [0, 1]) await equip(i, '不動如山');
  await launch();
  await expect(at('.hearts')).toHaveText(['♥ 14', '♥ 14']);
  for (const i of [0, 1]) {
    await pair(i);
    await play('#lane' + i + ' .accept');
    await idle();
  }
  await play('#advance');
  await deal();
  await play('#lane0 .active');
  await idle();
  await expect(at('.hearts')).toHaveText(['♥ 12', '♥ 14']);
  await pair(0);
  await expect(at('#lane0 .hearts')).toHaveText('♥ 14');
  await play('#lane1 .who');
  await expect(at('#lane1 .pairs')).toHaveText('✓');
  await expect(at('#lane1 .hearts')).toHaveText('♥ 14');
  await play('#book');
  await expect(at('#report p').filter({ hasText: /^本波有效暗傷 .*回復 2 血/ })).toHaveCount(2);
});

test('寒霜結界與冰晶護盾、護符共同加防，重試與換波回到 6 格', async ({ page }, info) => {
  const firstHand = [...fill(8, 1), ...fill(7, 0), 1, 3, 0];
  const { at, play, idle, pair, deal, launch, equip, settle } = await setup(page, info.project.use.hasTouch, 'yukino', [firstHand, fill(18, 3)]);
  await equip(0, '寒霜結界');
  await launch();
  const first = at('#lane0 .danger');
  await expect(first).toHaveAttribute('title', /防禦 6 格/);
  await pair(0, 2);
  await expect(first).toHaveAttribute('title', /防禦 7 格/);
  await play('#lane0 .active');
  await idle();
  await expect(first).toHaveAttribute('title', /防禦 8 格/);
  await play('#lane0 .charm');
  await idle();
  await expect(first).toHaveAttribute('title', /防禦 11 格/);
  await expect(at('#lane1 .danger')).toHaveAttribute('title', /防禦 6 格/);
  await play('#retry');
  await idle();
  await expect(first).toHaveAttribute('title', /防禦 6 格/);
  await pair(0, 2);
  await play('#lane0 .active');
  await idle();
  await play('#lane0 .charm');
  await idle();
  await pair(1);
  await settle(1);
  await play('#book');
  await expect(at('#report')).toContainText('寒霜結界　防禦 ＋1 格');
  await play('#guidebook button');
  await play('#advance');
  await deal();
  await expect(first).toHaveAttribute('title', /防禦 6 格/);
});

test('雷霆充能開場 16、上限 20，換波保留消耗且重試還原', async ({ page }, info) => {
  const firstHand = [2, 2, 2, 2, 0, 2, 3, ...fill(11, 0)];
  const { at, play, idle, pair, deal, launch, equip, settle } = await setup(page, info.project.use.hasTouch, 'chidori', [firstHand, fill(18, 3)]);
  const skill = at('#lane0 .active');
  await equip(0, '雷霆充能');
  await launch();
  const spend = async () => {
    await expect(skill).toContainText('16 / 20');
    await pair(0, 0);
    await pair(0, 0);
    await expect(skill).toContainText('20 / 20');
    await play('#lane0 .active');
    await idle();
    await expect(skill).toContainText('1 / 20');
  };
  await expect(at('#lane1 .active')).toContainText('12 / 20');
  await spend();
  await play('#retry');
  await idle();
  await spend();
  await settle(0);
  await pair(1);
  await settle(1);
  await play('#advance');
  await deal();
  await expect(skill).toContainText('1 / 20');
});

test('生命祝福在四波無傷共回兩次，重試從波初重算', async ({ page }, info) => {
  test.setTimeout(60_000);
  const { at, play, idle, pair, deal, launch, equip, settle } = await setup(page, info.project.use.hasTouch, 'chidori', [fill(18, 1), fill(18, 1)]);
  const heart = at('#lane0 .hearts');
  await equip(0, '生命祝福');
  await launch();
  const next = async () => {
    await play('#advance');
    await deal();
  };
  const finishWave = async (injury = false) => {
    await pair(0, 0);
    await pair(0, injury ? 0 : 1);
    await settle(0);
    await pair(1, 0);
    await pair(1);
    await settle(1);
    await expect(at('#advance')).toBeVisible();
  };
  await finishWave(true);
  await expect(heart).toHaveText('♥ 4');
  await next();
  await finishWave();
  await expect(heart).toHaveText('♥ 4');
  await next();
  await finishWave();
  await expect(heart).toHaveText('♥ 5');
  await play('#retry');
  await idle();
  await expect(heart).toHaveText('♥ 4');
  await finishWave();
  await expect(heart).toHaveText('♥ 5');
  await next();
  await finishWave();
  await expect(heart).toHaveText('♥ 5');
  await next();
  await finishWave();
  await expect(heart).toHaveText('♥ 6');
  await play('#book');
  await expect(at('#report')).toContainText('生命祝福　回復 1 血');
  await play('#guidebook button');
  await play('#training');
  await play('#leave');
  await launch();
  await expect(heart).toHaveText('♥ 12');
  await play('#book');
  await expect(at('#report')).toContainText('連續無傷 0 / 2 波');
});
