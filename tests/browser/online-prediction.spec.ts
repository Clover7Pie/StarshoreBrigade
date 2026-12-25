import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, canPlay, fight, look, pairUp } from './online-field';

test.use({ reducedMotion: 'reduce' });

// 人工加入單向延遲：對方送來的資料晚 lag 毫秒才到。送出順序不變。
const lagging = (page: Page) => page.addInitScript(() => {
  const send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function (this: RTCDataChannel, data: never) {
    const lag = (window as unknown as { lag?: number }).lag ?? 0;
    if (lag) setTimeout(() => send.call(this, data), lag); else send.call(this, data);
  };
});
// 降低延遲前先等路上的資料到齊，否則新送出的資料會超車，這是測試造成的亂序，真實連線不會發生。
const clearLag = async (...pages: Page[]) => {
  await pages[0].waitForTimeout(2000);
  for (const page of pages) await setLag(page, 0);
};
const setLag = (page: Page, lag: number) => page.evaluate(ms => { (window as unknown as { lag: number }).lag = ms; }, lag);

const battle = (player: () => Promise<Page>) => fight(player, ['小熊', '小狐'], { prepare: async page => void await lagging(page) });
const pairs = async (page: Page, seat: number) => (await look(page)).pairs[seat];

test('延遲下自己的出招立即開始，房主稍後才看到，裁決一致時畫面不重畫', async ({ player }) => {
  const [host, guest] = await battle(player);
  await setLag(host, 900); await setLag(guest, 900);
  const before = await look(guest);
  await pairUp(guest);
  // 訪客自己的畫面馬上就出招了，房主那邊還在路上。
  await expect.poll(() => pairs(guest, 1), { timeout: 500 }).toBe(1);
  expect(await pairs(host, 1)).toBe(2);
  expect((await look(guest)).rules).not.toBe(before.rules);
  // 房主確認後兩邊一致，訪客的畫面沒有被重畫或重播。
  await expect.poll(() => pairs(host, 1), { timeout: 5000 }).toBe(1);
  await clearLag(host, guest);
  await agree([host, guest]);
  expect((await look(guest)).repaints).toBe(0);
});

test('兩席在延遲下同時出招，順序以房主為準，最終兩邊一致且都還能操作', async ({ player }) => {
  const [host, guest] = await battle(player);
  await setLag(host, 600); await setLag(guest, 600);
  await Promise.all([pairUp(host), pairUp(guest)]);
  expect((await agree([host, guest], 8000)).pairs).toEqual([1, 1]);
  await clearLag(host, guest);
  // 修正之後還沒守住的席位仍可繼續出第二招（一招就守住的會自動追擊收招）。
  const { states } = await look(host);
  await Promise.all([host, guest].map((page, seat) => states[seat] === 'ready' ? null : pairUp(page)));
  await agree([host, guest], 15_000);
});

test('房主不採用訪客的預演時，畫面修正回去，之後以房主的結果為準且仍可操作', async ({ player }) => {
  const [host, guest] = await battle(player);
  await setLag(host, 1200); await setLag(guest, 1200);
  const before = await look(guest);
  await pairUp(guest);
  await expect.poll(() => pairs(guest, 1), { timeout: 500 }).toBe(1);
  // 模擬房主沒收這道指令：訪客這一端收到「不採用」。
  await guest.evaluate(() => (window as unknown as { battle: { match: { denied(): void } } }).battle.match.denied());
  await expect.poll(() => pairs(guest, 1), { timeout: 2000 }).toBe(2);
  const undone = await look(guest);
  expect(undone.rules).toBe(before.rules);
  await expect.poll(async () => (await look(guest)).drawn, { timeout: 1000 }).toBe(true);
  expect(undone.repaints).toBeGreaterThanOrEqual(1);
  // 這一席沒有卡住：房主其實有採用，之後房主的確認回來，兩邊收斂到同一個結果。
  await canPlay(guest);
  await clearLag(host, guest);
  await expect.poll(() => pairs(guest, 1), { timeout: 8000 }).toBe(1);
  const { states } = await agree([host, guest], 8000);
  if (states[1] !== 'ready') await pairUp(guest);
  await agree([host, guest], 15_000);
});
