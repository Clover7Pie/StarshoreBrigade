import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, card, comeBack, entered, exitRoom, fight, look, pairUp, rejoin, roomPage, rows } from './online-field';

test.use({ reducedMotion: 'reduce' });

const battle = (player: () => Promise<Page>) => fight(player, ['小熊', '小狐'], { room: '重連房' });
// 房主與訪客各出一招，製造非初始的戰況。
async function play(host: Page, guest: Page) {
  const start = await look(host);
  await pairUp(host);
  await pairUp(guest);
  await expect.poll(async () => (await look(host)).rules !== start.rules, { timeout: 10_000 }).toBe(true);
  return agree([host, guest], 15_000);
}
const seatOf = (page: Page) => page.evaluate(() => {
  const key = Object.keys(localStorage).find(key => key.startsWith('starshore-online-seat:'))!;
  return JSON.parse(localStorage.getItem(key)!) as { credential: string; trip: { id: string } };
});

test('訪客斷線後所有人暫停並看到是誰；原玩家用憑證重連、倒數後接回，戰況一致且都能繼續', async ({ player }) => {
  test.setTimeout(150_000);
  const [host, guest] = await battle(player);
  const before = await play(host, guest), held = await seatOf(guest);
  expect(held.trip.id).toBeTruthy();
  await canPlay(host);
  await guest.close();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(host.locator('#pauseText')).toContainText('小狐');
  // 暫停中，房主的操作沒有作用。
  await expect.poll(async () => (await look(host)).paused).toBe(true);
  const [first, second] = await host.locator('.hand .hc:not(.burst, .gone)').evaluateAll(cards => cards.map(item => Number((item as HTMLElement).dataset.id)));
  await card(host, first!).click(); await card(host, second!).click();
  expect(await host.evaluate(() => (window as unknown as { battle: { match: { play(move: object): boolean } } }).battle.match.play({ kind: 'finish', seat: 0 }))).toBe(false);
  expect((await look(host)).rules).toBe(before.rules);
  // 重連的人在大廳看到「等待重連」，不必輸入密碼。
  const back = await comeBack(guest, '小狐');
  await expect(rows(back)).toContainText('等待重連');
  // 記下畫面中央出現過的大字：回到打到一半的戰鬥，不會再喊一次「開始！」。
  await back.evaluate(() => {
    const seen = (window as unknown as { shouts: Set<string> }).shouts = new Set();
    new MutationObserver(() => { const text = document.querySelector('#countdown')?.textContent; if (text) seen.add(text); }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  await rejoin(back).click();
  await entered(back);
  // 恢復前先倒數，之後解除暫停。
  await expect(host.locator('#pauseCount')).toHaveText(/[123]/, { timeout: 10_000 });
  await expect(host.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(back.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await canPlay(back);
  expect(await back.evaluate(() => [...(window as unknown as { shouts: Set<string> }).shouts])).toEqual([]);
  expect((await agree([host, back])).rules).toBe(before.rules);
  // 沿用同一場的行程，同一場的收穫才只領一次。
  expect((await seatOf(back)).trip.id).toBe(held.trip.id);
  // 接回之後兩邊都還能出招，而且一直一致。
  await pairUp(back);
  await expect.poll(async () => (await look(host)).rules !== before.rules, { timeout: 10_000 }).toBe(true);
  await agree([host, back], 15_000);
});

test('主動按退出與斷線處理相同，原玩家仍可用憑證從大廳回來', async ({ player }) => {
  test.setTimeout(150_000);
  const [host, guest] = await battle(player);
  const before = await play(host, guest);
  await exitRoom(guest);
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(guest.locator('.battle')).toHaveCount(0);
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(guest)).toContainText('等待重連');
  await rejoin(guest).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(guest.locator('.battle')).toBeVisible({ timeout: 40_000 });
  await canPlay(guest);
  await expect.poll(async () => (await look(guest)).rules, { timeout: 15_000 }).toBe(before.rules);
  await agree([host, guest]);
});

test('對戰中重新整理：直接回到大廳，不必重走標題和港口，按重新連線就接回同一場', async ({ player }) => {
  test.setTimeout(150_000);
  const [host, guest] = await battle(player);
  const before = await play(host, guest);
  await guest.reload();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await guest.getByRole('button', { name: '重整大廳' }).click({ timeout: 30_000 });
  await expect(rows(guest)).toContainText('等待重連');
  await rejoin(guest).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(guest.locator('.battle')).toBeVisible({ timeout: 40_000 });
  await canPlay(guest);
  await expect.poll(async () => (await look(guest)).rules, { timeout: 15_000 }).toBe(before.rules);
  await agree([host, guest]);
});

test('進行中的房間只對持有憑證的瀏覽器顯示；清除憑證後無法重連', async ({ player }) => {
  test.setTimeout(120_000);
  const [host, guest] = await battle(player);
  await exitRoom(guest);
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  // 陌生人看不到進行中的房間。
  const stranger = await player();
  await stranger.goto(roomPage);
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(stranger)).toHaveCount(0);
  // 持有憑證的人看得到；憑證清掉就看不到、也進不去。
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rejoin(guest)).toHaveCount(1);
  await guest.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('starshore-online-seat:')) localStorage.removeItem(key);
  });
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(guest)).toHaveCount(0);
});

test('憑證不對時重連失敗並清掉', async ({ player }) => {
  test.setTimeout(120_000);
  const [host, guest] = await battle(player);
  await exitRoom(guest);
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await guest.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('starshore-online-seat:')) {
      const seat = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(key, JSON.stringify({ ...seat, credential: 'f'.repeat(48) }));
    }
  });
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rejoin(guest).click();
  await expect(guest.locator('#alert')).toContainText('憑證已失效');
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
});
