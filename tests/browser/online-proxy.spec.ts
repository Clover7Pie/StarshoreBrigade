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
  await host.getByRole('textbox', { name: '房名' }).fill('代理房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('3');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '代理房' })).toBeVisible();
  for (const [i, guest] of guests.entries()) {
    await guest.goto('/room.html');
    await guest.getByRole('textbox', { name: '玩家 ID' }).fill('客' + (i + 1));
    await guest.getByRole('button', { name: '重整大廳' }).click();
    await rooms(guest).getByRole('button', { name: '加入' }).click();
    await expect(guest.getByRole('heading', { name: '代理房' })).toBeVisible();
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

test('每個斷線席位有自己的投票；所有在線真人都選 AI 代理才成立，之後由 AI 出招，原玩家仍可接回', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await battle(player);
  const context = two.context();
  const start = await lane(host, 2);
  await two.close();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(host.locator('#votes li')).toHaveCount(1);
  await expect(host.locator('#votes')).toContainText('客2');
  // 只有房主選 AI：還差一個人，仍然暫停；不是房主的人沒有強制按鈕。
  await vote(host, 'AI 代理', '客2').click();
  await expect(host.locator('#votes .tally')).toContainText('1／2');
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(host.getByRole('button', { name: '強制 AI 代理（客2）' })).toBeVisible();
  await expect(one.getByRole('button', { name: /強制/ })).toHaveCount(0);
  // 選了等待或改選都立即重算。
  await vote(one, '等待', '客2').click();
  await expect(host.locator('#votes .tally')).toContainText('1／2');
  await vote(one, 'AI 代理', '客2').click();
  // 全員同意：倒數後戰鬥繼續，由 AI 替客2 出招。
  await expect(host.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(one.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(host.locator('#proxyNote')).toContainText('客2');
  // 代理中的席位保留原玩家的 ID，名牌加上 AI；不只房主看得到。
  for (const page of [host, one]) {
    await expect(field(page).locator('#lane2 .who')).toHaveText('客2AI');
    await expect(field(page).locator('#lane1 .who')).toHaveText('客1');
  }
  await expect.poll(() => lane(host, 2), { timeout: 30_000 }).not.toBe(start);
  await expect.poll(async () => (await snapshot(host)) === (await snapshot(one)), { timeout: 15_000 }).toBe(true);
  // AI 代理期間原玩家用憑證回來，馬上接回自己的席位。
  const back = await context.newPage();
  back.setDefaultTimeout(8000);
  await back.goto('/room.html');
  await back.getByRole('textbox', { name: '玩家 ID' }).fill('客2');
  await back.getByRole('button', { name: '重整大廳' }).click();
  await rejoin(back).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  // AI 可能已替這個席位收招，手牌鎖著是正常的；只要牌出現、戰況一致。
  await expect(field(back).locator('#lane2 .card').first()).toBeVisible({ timeout: 25_000 });
  await expect(host.locator('#proxyNote')).toBeHidden();
  await expect(field(host).locator('#lane2 .who')).toHaveText('客2');
  await expect.poll(async () => (await snapshot(host)) === (await snapshot(back)), { timeout: 15_000 }).toBe(true);
});

test('房主強制 AI 代理，不管別人選了什麼', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await battle(player);
  await two.close();
  await expect(one.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await vote(one, '等待', '客2').click();
  await host.getByRole('button', { name: '強制 AI 代理（客2）' }).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(one.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(one.locator('#proxyNote')).toContainText('客2');
});
