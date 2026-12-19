import { type FrameLocator, type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
async function create(page: Page, name: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('textbox', { name: '房名' }).fill('討伐房');
  await page.getByRole('combobox', { name: '人數上限' }).selectOption('2');
  await page.getByRole('button', { name: '建立房間' }).click();
  await expect(page.getByRole('heading', { name: '討伐房' })).toBeVisible();
}
async function enter(page: Page, name: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('button', { name: '重整大廳' }).click();
  await page.getByRole('list', { name: '房間列表' }).getByRole('listitem').getByRole('button', { name: '加入' }).click();
  await expect(page.getByRole('heading', { name: '討伐房' })).toBeVisible();
}

// 兩位玩家進房、準備，倒數結束後各自的畫面都進到戰鬥。
async function battle(player: () => Promise<Page>) {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await expect(members(host)).toHaveCount(2);
  await host.getByRole('button', { name: '準備開始' }).click();
  await guest.getByRole('button', { name: '準備開始' }).click();
  const field = (page: Page) => page.frameLocator('#battle iframe');
  await expect(field(host).locator('#lane0 .card').first()).toBeVisible({ timeout: 20_000 });
  await expect(field(guest).locator('#lane1 .card').first()).toBeVisible({ timeout: 20_000 });
  // 開場演出結束，可以出招。
  await expect(field(host).locator('#tip')).not.toHaveText('', { timeout: 20_000 });
  await expect(field(host).locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 20_000 });
  await expect(field(guest).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 20_000 });
  return { host, guest, field };
}

const colors = (frame: FrameLocator, seat: number) =>
  frame.locator(`#lane${seat} .card`).evaluateAll(cards => cards.map(card => Number((card as HTMLElement).dataset.c)));

// 找一組同色的牌，點兩張完成配對。
async function pairUp(frame: FrameLocator, seat: number) {
  const row = await colors(frame, seat);
  for (let i = 0; i < row.length; i++) {
    const j = row.findIndex((color, k) => k > i && color === row[i]);
    if (j < 0) continue;
    const cards = frame.locator(`#lane${seat} .card`);
    await cards.nth(i).click();
    await cards.nth(j).click();
    return;
  }
  throw Error('找不到同色的牌');
}

// 兩邊畫面上看得到的戰況：首領血量、分數、各席牌陣與資源。
async function snapshot(frame: FrameLocator) {
  const text = (selector: string) => frame.locator(selector).first().innerText();
  const lanes: string[] = [];
  for (const seat of [0, 1]) {
    lanes.push([
      (await colors(frame, seat)).join(''),
      await text(`#lane${seat} .hearts`), await text(`#lane${seat} .pairs`), await text(`#lane${seat} .danger`),
      await text(`#lane${seat} .active`),
    ].join('|'));
  }
  return [await text('#dh'), await text('#score'), ...lanes].join('\n');
}

test('兩人進同一場戰鬥，各自只能操作自己的席位', async ({ player }) => {
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  await expect(mine.locator('#lane0 .palm')).not.toHaveClass(/locked/);
  await expect(mine.locator('#lane1 .palm')).toHaveClass(/locked/);
  await expect(theirs.locator('#lane1 .palm')).not.toHaveClass(/locked/);
  await expect(theirs.locator('#lane0 .palm')).toHaveClass(/locked/);
  // 兩邊的開局一樣：同一副牌、同一個首領血量。
  expect(await snapshot(theirs)).toBe(await snapshot(mine));
});

test('各出數招後，兩邊的首領血量與各席牌陣逐項一致', async ({ player }) => {
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  const before = (await mine.locator('#dh').innerText());
  await pairUp(mine, 0);
  await expect(mine.locator('#lane0 .pairs')).toHaveText('◆◇');
  await expect(theirs.locator('#lane0 .pairs')).toHaveText('◆◇');
  await pairUp(theirs, 1);
  await expect(mine.locator('#lane1 .pairs')).toHaveText('◆◇');
  await expect(theirs.locator('#lane1 .pairs')).toHaveText('◆◇');
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine))).toBe(true);
  expect(await mine.locator('#dh').innerText()).not.toBe(before);
});

test('兩席同時出招，結果以房主收到的順序為準，兩邊一致', async ({ player }) => {
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  await Promise.all([pairUp(mine, 0), pairUp(theirs, 1)]);
  await expect(mine.locator('#lane0 .pairs')).toHaveText('◆◇');
  await expect(mine.locator('#lane1 .pairs')).toHaveText('◆◇');
  await expect(theirs.locator('#lane0 .pairs')).toHaveText('◆◇');
  await expect(theirs.locator('#lane1 .pairs')).toHaveText('◆◇');
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine))).toBe(true);
});

test('打完一波後，兩邊顯示相同的結果', async ({ player }) => {
  test.setTimeout(120_000);
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  const play = async (frame: FrameLocator, seat: number) => {
    const lane = (selector: string) => frame.locator(`#lane${seat} ${selector}`);
    for (let step = 0; step < 12; step++) {
      if (await frame.locator('#advance').isVisible()) return;
      await expect.poll(async () => (await lane('.pairs').innerText()) !== '', { timeout: 15_000 }).toBe(true);
      if (await lane('.accept').isVisible()) {
        await lane('.accept').click();
      } else if ((await lane('.pairs').innerText()).includes('◇') || (await lane('.pairs').innerText()).includes('◆')) {
        try { await pairUp(frame, seat); } catch {
          // 沒有可配的牌就用提示鈕結束這一席；按鈕還沒出現就等下一輪。
          if (await lane('.hint').isVisible()) await lane('.hint').click();
        }
      }
      await frame.locator('#teamInfo').first().waitFor({ state: 'attached' });
      await frame.owner().page().waitForTimeout(250);
    }
  };
  await Promise.all([play(mine, 0), play(theirs, 1)]);
  await expect(mine.locator('#advance')).toBeVisible({ timeout: 30_000 });
  await expect(theirs.locator('#advance')).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine))).toBe(true);
  expect(await theirs.locator('#tip').innerText()).toBe(await mine.locator('#tip').innerText());
});
