import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const field = (page: Page) => page.frameLocator('#battle iframe');

async function create(host: Page) {
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('小熊');
  await host.getByRole('textbox', { name: '房名' }).fill('單人房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('2');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '單人房' })).toBeVisible();
}
async function start(host: Page) {
  await host.getByRole('button', { name: '準備開始' }).click();
  await expect(field(host).locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
}
// 被凍結、鎖住的牌不能選，算成 -1。
const colors = (page: Page) =>
  field(page).locator('#lane0 .card').evaluateAll(cards => cards.map(card =>
    (card as HTMLButtonElement).disabled || card.getAttribute('aria-disabled') === 'true' ? -1 : Number((card as HTMLElement).dataset.c)));
async function pairUp(page: Page) {
  const row = await colors(page);
  for (let i = 0; i < row.length; i++) {
    const j = row.findIndex((color, k) => k > i && color === row[i]);
    if (row[i] < 0 || j < 0) continue;
    const cards = field(page).locator('#lane0 .card');
    await cards.nth(i).click({ timeout: 2000 });
    await cards.nth(j).click({ timeout: 2000 });
    return;
  }
}

test('一位真人也能進入戰鬥：只有自己一排，沒有隊友與援護的介面', async ({ player }) => {
  const host = await player();
  await create(host);
  await start(host);
  const frame = field(host);
  await expect(frame.locator('#lane1')).toHaveCount(0);
  await expect(frame.locator('#partner')).toBeHidden();
  await expect(frame.locator('#aidState')).toBeHidden();
  await expect(frame.locator('#keys')).toContainText('數字 1 出招');
  await expect(frame.locator('#lane0 .help')).toBeHidden();
  // 自己出招，戰況會變。
  await pairUp(host);
  await expect(frame.locator('#lane0 .pairs')).toHaveText('◆◇');
});

test('一個人打到全隊倒下，房主按回房間後回到房間，可以再開一場', async ({ player }) => {
  test.setTimeout(120_000);
  const host = await player();
  await create(host);
  await start(host);
  const frame = field(host);
  for (let wave = 0; wave < 8; wave++) {
    for (let step = 0; step < 14 && !(await frame.locator('#advance').isVisible()); step++) {
      try {
        const accept = frame.locator('#lane0 .accept');
        if (await accept.isVisible()) await accept.click({ timeout: 2000 });
        else await pairUp(host);
      } catch { /* 演出中，等下一輪 */ }
      await host.waitForTimeout(300);
    }
    await expect(frame.locator('#advance')).toBeVisible({ timeout: 30_000 });
    if ((await frame.locator('#advance').innerText()) === '回房間') break;
    await frame.locator('#advance').click();
    await expect(frame.locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 20_000 });
  }
  await expect(frame.locator('#advance')).toHaveText('回房間');
  await frame.locator('#advance').click();
  await expect(host.locator('#battle')).toBeHidden();
  await expect(host.getByRole('button', { name: '準備開始' })).toBeVisible();
  await start(host);
});

test('一個人打蛛后：蛛絲兩端都在自己這一排', async ({ player }) => {
  const host = await player();
  await create(host);
  const silk = await host.locator('#boss option').evaluateAll(options =>
    (options as HTMLOptionElement[]).find(option => option.value === 'silk')?.value);
  expect(silk).toBe('silk');
  await host.locator('#boss').selectOption('silk');
  await start(host);
  await expect(field(host).locator('#lane0 .card[data-link="1"]')).toHaveCount(2);
});

test('十隻首領都能一個人開場，畫面沒有錯誤並能出第一招', async ({ player }) => {
  test.setTimeout(300_000);
  const probe = await player();
  await create(probe);
  const bosses = await probe.locator('#boss option').evaluateAll(options => (options as HTMLOptionElement[]).map(option => option.value));
  expect(bosses).toHaveLength(10);
  for (const boss of bosses) {
    const host = await player();
    const errors: string[] = [];
    host.on('pageerror', error => errors.push(boss + '：' + error.message));
    await create(host);
    await host.locator('#boss').selectOption(boss);
    await start(host);
    // 第一次點選可能剛好遇到演出尚未結束，最多再試兩次。
    for (let tries = 0; tries < 3 && (await field(host).locator('#lane0 .pairs').innerText()) !== '◆◇'; tries++) {
      try { await pairUp(host); } catch { /* 再試 */ }
      await host.waitForTimeout(400);
    }
    await expect(field(host).locator('#lane0 .pairs')).toHaveText('◆◇');
    expect(errors).toEqual([]);
  }
});
