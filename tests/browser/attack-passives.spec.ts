import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { formHP } from '../../src/hunt/balance';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

async function enterPort(page: Page, party: string[], hands: number[][]) {
  const deck = Array<number>(hands.length * 30).fill(0);
  const path = attackPath({ id: 'pincer', size: 18, baseSize: 18, bonus: 0 }, hands.length, deck.length);
  path.dest.forEach((slots, seat) => slots.forEach((slot, i) => { deck[slot] = hands[seat][i]; }));
  await page.addInitScript(({ party, deck }) => {
    if (parent !== window) {
      Object.defineProperty(crypto, 'getRandomValues', {value: (bytes: Uint8Array) => {
        if (bytes.length === deck.length) bytes.set(deck);
        else bytes.fill(0);
        return bytes;
      }});
      Math.random = () => .8;
      return;
    }
    localStorage.setItem('starshore.hunt.port.25', JSON.stringify({
      team: party.length, manual: '234'.slice(0, party.length - 1), party,
      lava: { wins: 3 }, sand: { wins: 3 }, silk: { wins: 3 }, eclipse: { wins: 3 },
    }));
  }, { party, deck });
  await page.goto('/');
}

function controls(page: Page, touch?: boolean) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const at = (selector: string) => page.frameLocator('iframe').locator(selector);
  const play = (selector: string) => press(at(selector));
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, a: number, b: number) => {
    const cards = at('#lane' + seat + ' .card');
    await press(cards.nth(a));
    await press(cards.nth(b));
    await idle();
  };
  const equip = async (seat: number, name: string) => {
    await press(page.locator('[data-seat="' + seat + '"]'));
    await press(page.getByRole('button', { name: /討伐被動/ }));
    await press(page.getByRole('dialog').getByRole('button', { name: new RegExp(name) }));
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  const launch = async () => {
    await press(page.locator('[data-go="start"]'));
    await play('#skipCast');
    await idle();
  };
  return { at, play, idle, pair, equip, launch };
}

test('熔岩之心可由連消達標且一波一次，沙漠獵手只強化第二對，重試還原兩席', async ({ page }, info) => {
  const hand = [1, 0, 0, 1, 0, 0, 2, 0, 0, 1, 2, 1, 2, 3, 2, 3, 2, 3];
  await enterPort(page, ['chidori', 'chidori'], [hand, hand]);
  const { at, play, idle, pair, equip, launch } = controls(page, info.project.use.hasTouch);
  await equip(0, '熔岩之心');
  await equip(1, '沙漠獵手');
  await launch();
  const maximum = formHP(0, 2, 'crab');
  for (const retry of [false, true]) {
    if (retry) {
      await play('#retry');
      await idle();
    }
    await pair(0, 0, 3);
    await expect(at('#dh')).toHaveText(`${maximum - 12} / ${maximum}`);
    await pair(0, 1, 2);
    await expect(at('#dh')).toHaveText(`${maximum - 13} / ${maximum}`);
    await pair(1, 0, 3);
    await expect(at('#dh')).toHaveText(`${maximum - 21} / ${maximum}`);
    await pair(1, 1, 2);
    await expect(at('#dh')).toHaveText(`${maximum - 25} / ${maximum}`);
    await play('#book');
    await expect(at('#report')).toContainText('熔岩之心 ＋4 點');
    await expect(at('#report')).toContainText('沙漠獵手 ＋3 點');
    await play('#guidebook button');
  }
});

test('命運共鳴只回應本波第一次由其他隊友成功施放的主動技', async ({ page }, info) => {
  const charged = [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0, 2, 1, 2, 1, 2, 1, 2];
  await enterPort(page, Array(4).fill('chidori'), [charged, Array(18).fill(2), charged, charged]);
  const { at, play, idle, pair, equip, launch } = controls(page, info.project.use.hasTouch);
  await equip(0, '命運共鳴');
  await equip(1, '孤狼之魂');
  await equip(3, '命運共鳴');
  await launch();
  const active = (seat: number) => at('#lane' + seat + ' .active');
  const readCharge = async (seat: number) => Number((await active(seat).textContent())?.match(/(\d+) \/ 20/)?.[1]);
  await pair(1, 1, 2);
  await expect(active(1)).toBeDisabled();
  await expect(active(1)).toContainText('20 / 20');
  await expect(active(0)).toContainText('12 / 20');
  await expect(active(3)).toContainText('12 / 20');
  await pair(0, 2, 3);
  await play('#lane0 .active');
  await idle();
  await expect(active(3)).toContainText('14 / 20');
  const afterOwnSkill = await readCharge(0);
  await play('#book');
  const report = at('#report');
  await expect(report).toContainText('討伐被動　孤狼之魂');
  await expect(report.getByText(/命運共鳴.*充能 ＋2/)).toHaveCount(1);
  await play('#guidebook button');
  await pair(2, 2, 3);
  await play('#lane2 .active');
  await idle();
  await expect(active(0)).toContainText((afterOwnSkill + 2) + ' / 20');
  await expect(active(3)).toContainText('14 / 20');
  await play('#book');
  await expect(report.getByText(/命運共鳴.*充能 ＋2/)).toHaveCount(2);
  await play('#guidebook button');
  await play('#retry');
  await idle();
  await expect(active(0)).toContainText('12 / 20');
  await expect(active(3)).toContainText('12 / 20');
});
