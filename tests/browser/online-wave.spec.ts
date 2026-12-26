import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, fight, look, mate, nextButton, openMenu, pairUp, playOut, waveOver } from './online-field';

test.use({ reducedMotion: 'reduce' });

// n 位玩家進同一個房間、全員準備，倒數結束後都進到戰鬥並可以出招。
const battle = (player: () => Promise<Page>, count: number) => fight(player, ['房主', '客1', '客2', '客3'].slice(0, count), { room: '多人房' });
const waveOf = (page: Page) => page.locator('.crew-hud').getAttribute('data-wave');

for (const count of [3, 4]) {
  test(`${count} 人從房間進入戰鬥，各自操作自己的席位，戰況一致`, async ({ player }) => {
    test.setTimeout(180_000);
    const pages = await battle(player, count);
    const start = await agree(pages);
    for (const [seat, page] of pages.entries()) {
      // 每個人只有自己的大牌，其他人都是頭像牌。
      expect(await page.evaluate(() => (window as unknown as { battle: { seat: number } }).battle.seat)).toBe(seat);
      await expect(page.locator('.hand .hc')).toHaveCount(start.hands[seat]!.length);
      await expect(page.locator('.crewmates .mate-card')).toHaveCount(count - 1);
      await expect(mate(page, seat)).toHaveCount(0);
    }
    // 每一席同時出招，所有人的畫面最後一致。
    await Promise.all(pages.map(pairUp));
    for (const page of pages) await expect.poll(async () => (await look(page)).pairs, { timeout: 20_000 }).toEqual(Array(count).fill(1));
    await agree(pages);
  });
}

test('每波開始時全員都持有同一份波初狀態，房主換波後更新', async ({ player }) => {
  test.setTimeout(240_000);
  const pages = await battle(player, 3);
  const [host, ...guests] = pages;
  await expect.poll(async () => (await Promise.all(pages.map(waveOf))).every(Boolean)).toBe(true);
  const first = await waveOf(host);
  expect(JSON.parse(first!).wave).toBe(1);
  for (const page of pages) expect(await waveOf(page)).toBe(first);
  // 訪客另外把房主給的波初狀態與自己算出來的核對，內容相同。
  for (const guest of guests) await expect.poll(async () => (await look(guest)).check).toBe('ok');
  await Promise.all(pages.map(page => playOut(page)));
  for (const page of pages) await waveOver(page);
  // 只有房主能進下一波；其他人看到灰色的「等待房主」，按了沒有作用。
  for (const guest of guests) {
    await expect(nextButton(guest)).toBeDisabled();
    await expect(nextButton(guest)).toHaveText('等待房主');
    await nextButton(guest).click({ force: true, trial: false }).catch(() => {});
  }
  await host.waitForTimeout(500);
  expect(await waveOf(host)).toBe(first);
  await expect(nextButton(host)).toBeEnabled();
  await nextButton(host).click();
  await expect.poll(async () => JSON.parse((await waveOf(host)) ?? '{}').wave, { timeout: 15_000 }).toBe(2);
  const second = await waveOf(host);
  expect(second).not.toBe(first);
  for (const page of pages) await expect.poll(() => waveOf(page), { timeout: 15_000 }).toBe(second);
  for (const guest of guests) await expect.poll(async () => (await look(guest)).check).toBe('ok');
  for (const page of pages) await canPlay(page);
  expect((await agree(pages)).wave).toBe(2);
});

test('房主重試這一波，所有人回到波初狀態；其他人不能重試', async ({ player }) => {
  test.setTimeout(180_000);
  const pages = await battle(player, 3);
  const [host, ...guests] = pages;
  const start = await agree(pages);
  await Promise.all(pages.map(pairUp));
  await expect.poll(async () => (await look(host)).rules !== start.rules).toBe(true);
  await agree(pages);
  // 重試在選單裡，只有房主看得到。
  for (const guest of guests) {
    await openMenu(guest);
    await expect(guest.getByRole('button', { name: '重試這波' })).toBeHidden();
    await guest.getByRole('button', { name: '繼續' }).click();
  }
  await openMenu(host);
  await expect(host.getByRole('button', { name: '重試這波' })).toBeEnabled();
  await host.getByRole('button', { name: '重試這波' }).click();
  await expect(host.locator('.pause-confirm')).toContainText('全隊都回到這一波開頭');
  await host.getByRole('button', { name: '重試', exact: true }).click();
  for (const page of pages) await expect.poll(async () => (await look(page)).rules, { timeout: 15_000 }).toBe(start.rules);
  for (const page of pages) await canPlay(page);
  // 重試後大家還能繼續出招，且仍然一致。
  await Promise.all(pages.map(pairUp));
  await agree(pages);
});
