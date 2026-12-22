import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

// 3 位玩家進同一場戰鬥：房主、客1、客2。
async function battle(player: () => Promise<Page>) {
  const pages: Page[] = [];
  for (let i = 0; i < 3; i++) pages.push(await player());
  const [host, ...guests] = pages;
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('房主');
  await host.getByRole('textbox', { name: '房名' }).fill('轉移房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('3');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '轉移房' })).toBeVisible();
  for (const [i, guest] of guests.entries()) {
    await guest.goto('/room.html');
    await guest.getByRole('textbox', { name: '玩家 ID' }).fill('客' + (i + 1));
    await guest.getByRole('button', { name: '重整大廳' }).click();
    await rooms(guest).getByRole('button', { name: '加入' }).click();
    await expect(guest.getByRole('heading', { name: '轉移房' })).toBeVisible();
  }
  await expect(members(host)).toHaveCount(3);
  for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click();
  for (const [seat, page] of pages.entries()) {
    await expect(field(page).locator(`#lane${seat} .palm`)).not.toHaveClass(/locked/, { timeout: 25_000 });
  }
  return pages;
}

const lane = async (page: Page, seat: number) => {
  const frame = field(page);
  const cards = await frame.locator(`#lane${seat} .card`).evaluateAll(list => list.map(card => (card as HTMLElement).dataset.c).join(''));
  return [cards, await frame.locator(`#lane${seat} .pairs`).first().innerText(), await frame.locator(`#lane${seat} .hearts`).first().innerText()].join('|');
};
const snapshot = async (page: Page) => [await lane(page, 0), await lane(page, 1), await lane(page, 2), await field(page).locator('#dh').first().innerText()].join('\n');
const vote = (page: Page, choice: string, who: string) => page.getByRole('button', { name: `${choice}（${who}）`, exact: true });
const rejoin = (page: Page) => rooms(page).getByRole('button', { name: '重新連線' });

async function pairUp(page: Page, seat: number) {
  const row = await field(page).locator(`#lane${seat} .card`).evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.c));
  for (let i = 0; i < row.length; i++) {
    const j = row.findIndex((color, k) => k > i && color === row[i]);
    if (j < 0) continue;
    const cards = field(page).locator(`#lane${seat} .card`);
    await cards.nth(i).click();
    await cards.nth(j).click();
    return;
  }
  throw Error('找不到同色的牌');
}
const note = (page: Page) => page.locator('#transferNote');

test('房主關閉頁面：順位第二的玩家接手，戰況回到本波開頭；連續兩位房主斷線仍能轉移，原房主憑證回來是一般成員', async ({ player }) => {
  test.setTimeout(300_000);
  const [host, one, two] = await battle(player);
  const origin = host.context();
  const start = await snapshot(one);
  await expect.poll(async () => (await snapshot(host)) === start).toBe(true);
  // 這一波先打出一些進度，轉移後這些進度要作廢。
  await pairUp(one, 1);
  await expect.poll(async () => (await snapshot(one)) !== start, { timeout: 10_000 }).toBe(true);
  await expect.poll(async () => (await snapshot(two)) === (await snapshot(one)), { timeout: 10_000 }).toBe(true);

  await host.close();
  for (const page of [one, two]) {
    await expect(note(page)).toContainText('房主 房主 斷線了，由 客1 接手房主', { timeout: 40_000 });
    await expect(note(page)).toContainText('回到本波開頭');
    // 原房主的席位視為斷線席位，戰鬥暫停；投票照常運作。
    await expect(page.locator('#pause')).toBeVisible();
    await expect(page.locator('#votes')).toContainText('房主');
  }
  await expect.poll(async () => (await snapshot(one)) === start, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await snapshot(two)) === start, { timeout: 30_000 }).toBe(true);
  // 只有新房主有強制按鈕。
  await expect(one.getByRole('button', { name: /強制/ }).first()).toBeVisible();
  await expect(two.getByRole('button', { name: /強制/ })).toHaveCount(0);
  await vote(one, 'AI 代理', '房主').click();
  await vote(two, 'AI 代理', '房主').click();
  await expect(one.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(two.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect.poll(async () => (await snapshot(one)) === (await snapshot(two)), { timeout: 15_000 }).toBe(true);
  await expect(field(two).locator('#lane2 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });

  // 第二位房主也斷線：最後剩下的人再接手。
  await one.close();
  await expect(note(two)).toContainText('由 客2 接手房主', { timeout: 40_000 });
  await expect(two.locator('#pause')).toBeVisible();
  await expect(two.locator('#votes')).toContainText('客1');
  await vote(two, 'AI 代理', '客1').click();
  await expect(two.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(two.locator('#proxyNote')).toContainText('房主');
  await expect(two.locator('#proxyNote')).toContainText('客1');

  // 原房主用憑證回到大廳的「等待重連」，進的是現在的房主（客2）。他只是一般成員，不能奪回房主。
  const back = await origin.newPage();
  back.setDefaultTimeout(8000);
  await back.goto('/room.html');
  await back.getByRole('textbox', { name: '玩家 ID' }).fill('房主');
  await back.getByRole('button', { name: '重整大廳' }).click();
  await rejoin(back).click();
  await expect(back.locator('#pause')).toBeHidden({ timeout: 40_000 });
  // AI 可能已替這個席位收招，手牌鎖著是正常的；只要牌出現、席位還是自己的、戰況一致。
  await expect(field(back).locator('#lane0 .card').first()).toBeVisible({ timeout: 40_000 });
  await expect(field(back).locator('.lane').first()).toHaveAttribute('id', 'lane0');
  await expect(back.getByRole('button', { name: /強制/ })).toHaveCount(0);
  await expect.poll(async () => (await snapshot(back)) === (await snapshot(two)), { timeout: 15_000 }).toBe(true);
});
