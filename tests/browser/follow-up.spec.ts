import { expect, type Locator, type Page } from '@playwright/test';
import { attackPath } from '../../src/hunt/attack-path';
import { formHP } from '../../src/hunt/balance';
import { test } from './site';

test.use({ reducedMotion: 'reduce' });

async function prepare(page: Page, touch = false, hands = [
    [...Array(12).fill(0), 2, 1, 0, 3, 1, 3],
    [...Array(9).fill(1), ...Array(9).fill(3)],
  ]) {
  const deck = Array<number>(60).fill(1);
  const path = attackPath({ id: 'pincer', size: 18, baseSize: 18, bonus: 0 }, 2, 60);
  path.dest.forEach((slots, i) => slots.forEach((slot, j) => deck[slot] = hands[i][j]));
  await page.addInitScript(cards => {
    if (parent !== window) Object.defineProperty(crypto, 'getRandomValues', {
      value: (bytes: Uint8Array) => {
        if (bytes.length === cards.length) bytes.set(cards);
        else bytes.fill(1);
        return bytes;
      },
    });
  }, deck);
  await page.goto('/');
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const at = (selector: string) => page.frameLocator('iframe').locator(selector);
  const play = (selector: string) => press(at(selector));
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (seat: number, i: number) => {
    const row = at('#lane' + seat + ' .card');
    await press(row.nth(i));
    await press(row.nth(i + 1));
    await idle();
  };
  const launch = async () => {
    await press(page.locator('[data-go="start"]'));
    await play('#skipCast');
    await idle();
  };
  await press(page.locator('[data-n="2"]'));
  await press(page.locator('#teamMode'));
  await launch();
  return { at, play, idle, pair, launch };
}

test('自動追擊直接收招，改為手動可在護符擴框後選擇', async ({ page }, info) => {
  const { at, play, idle, pair } = await prepare(page, info.project.use.hasTouch);
  await pair(0, 1);
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await play('#book');
  await at('#autoFollow').press('Space');
  await play('#guidebook button');
  await pair(1, 1);
  await play('#lane1 .charm');
  await idle();
  await expect(at('#lane1 .danger')).toHaveText('守住 9 格');
  await expect(at('#lane1 .accept')).toHaveText('立即追擊');
  await play('#lane1 .continue');
  await pair(1, 0);
  await expect(at('#advance')).toBeVisible();
  await play('#retry');
  await pair(0, 1);
  await play('#lane0 .accept');
  await idle();
  await expect(at('#lane0 .pairs')).toHaveText('✓');
});

test('全隊沒有第二對，滿充能也無目標時能完成這波', async ({ page }, info) => {
  const { at, play, pair } = await prepare(page, info.project.use.hasTouch, [
    [...Array(15).fill(2), 0, 1, 3],
    [...Array(15).fill(1), 0, 2, 3],
  ]);
  await play('#book');
  await play('#autoFollow');
  await play('#guidebook button');
  await pair(0, 1);
  await expect(at('#lane0 .active')).toContainText('無雷牌 20 / 20');
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await expect(at('#lane0 .continue')).toBeHidden();
  await play('#lane1 .who');
  await expect(at('#advance')).toBeVisible();
  await expect(at('.pairs')).toHaveText(['✓', '✓']);
});

test('關閉自動追擊後可追擊或保留第二對引雷，重新進港後記住設定', async ({ page }, info) => {
  const { at, play, idle, pair, launch } = await prepare(page, info.project.use.hasTouch);
  await play('#book');
  await expect(at('#autoFollow')).toBeChecked();
  await play('#autoFollow');
  await play('#guidebook button');
  await pair(0, 1);
  await expect(at('#lane0 .accept')).toHaveText('立即追擊');
  await expect(at('#lane0 .continue')).toHaveText('繼續配對');
  // 連按追擊只能生效一次。
  await at('#lane0 .accept').evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await idle();
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await expect(at('#lane0 .continue')).toBeHidden();
  await play('#book');
  // 火傷 2＋20，追擊再加 12。巨蟹抗火，實扣 16＋9。
  await expect(at('#report')).toContainText('16 點，追擊 9 點');
  const maximum = formHP(0, 2, 'crab');
  await expect(at('#dh')).toHaveText(`${maximum - 25} / ${maximum}`);
  await play('#guidebook button');

  await play('#retry');
  await pair(0, 1);
  await at('#lane0 .continue').press('Enter');
  await expect(at('#lane0 .accept')).toBeHidden();
  await pair(0, 0);
  await expect(at('#lane0 .pairs')).toHaveText('✓');
  await play('#book');
  await expect(at('#report')).toContainText('引雷');
  await expect(at('#report')).not.toContainText('追擊');
  await play('#guidebook button');
  await play('#training');
  await play('#leave');
  await expect(page.locator('.recap')).toBeVisible();
  await page.reload();
  await launch();
  await play('#book');
  await expect(at('#autoFollow')).not.toBeChecked();
});
