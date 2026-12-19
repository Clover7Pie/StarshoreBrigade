import { type FrameLocator, type Page } from '@playwright/test';
import { expect, test } from './online';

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
  await lagging(host); await lagging(guest);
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


const repaints = (page: Page) => page.evaluate(() => {
  const frame = document.querySelector('#battle iframe') as HTMLIFrameElement;
  return Number(frame.contentDocument!.documentElement.dataset.repaints ?? 0);
});

test('延遲下自己的出招立即開始，房主稍後才看到，裁決一致時畫面不重畫', async ({ player }) => {
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  await setLag(host, 900); await setLag(guest, 900);
  const before = await snapshot(theirs);
  await pairUp(theirs, 1);
  // 訪客自己的畫面馬上就出招了，房主那邊還在路上。
  await expect(theirs.locator('#lane1 .pairs')).toHaveText('◆◇', { timeout: 500 });
  await expect(mine.locator('#lane1 .pairs')).toHaveText('◆◆');
  expect(await snapshot(theirs)).not.toBe(before);
  // 房主確認後兩邊一致，訪客的畫面沒有被重畫或重播。
  await expect(mine.locator('#lane1 .pairs')).toHaveText('◆◇', { timeout: 5000 });
  await clearLag(host, guest);
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine))).toBe(true);
  expect(await repaints(guest)).toBe(0);
});

test('兩席在延遲下同時出招，順序以房主為準，最終兩邊一致且都還能操作', async ({ player }) => {
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  await setLag(host, 600); await setLag(guest, 600);
  await Promise.all([pairUp(mine, 0), pairUp(theirs, 1)]);
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine)), { timeout: 8000 }).toBe(true);
  await expect(mine.locator('#lane0 .pairs')).toHaveText('◆◇');
  await expect(mine.locator('#lane1 .pairs')).toHaveText('◆◇');
  await clearLag(host, guest);
  // 修正之後兩席仍可繼續出第二招。
  await expect(mine.locator('#lane0 .palm')).not.toHaveClass(/locked/);
  await expect(theirs.locator('#lane1 .palm')).not.toHaveClass(/locked/);
  await Promise.all([pairUp(mine, 0), pairUp(theirs, 1)]);
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine)), { timeout: 8000 }).toBe(true);
});

test('房主不採用訪客的預演時，畫面修正回去，之後以房主的結果為準且仍可操作', async ({ player }) => {
  const { host, guest, field } = await battle(player);
  const mine = field(host), theirs = field(guest);
  await setLag(host, 1200); await setLag(guest, 1200);
  const before = await snapshot(theirs);
  await pairUp(theirs, 1);
  await expect(theirs.locator('#lane1 .pairs')).toHaveText('◆◇', { timeout: 500 });
  // 模擬房主沒收這道指令：訪客這一端收到「不採用」。
  await guest.evaluate(() => (document.querySelector('#battle iframe') as HTMLIFrameElement)
    .contentWindow!.postMessage({ type: 'online-denied' }, location.origin));
  await expect(theirs.locator('#lane1 .pairs')).toHaveText('◆◆', { timeout: 2000 });
  expect(await snapshot(theirs)).toBe(before);
  expect(await repaints(guest)).toBeGreaterThanOrEqual(1);
  // 這一席沒有卡住：房主其實有採用，之後房主的確認回來，兩邊收斂到同一個結果。
  await expect(theirs.locator('#lane1 .palm')).not.toHaveClass(/locked/);
  await clearLag(host, guest);
  await expect(theirs.locator('#lane1 .pairs')).toHaveText('◆◇', { timeout: 8000 });
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine)), { timeout: 8000 }).toBe(true);
  await pairUp(theirs, 1);
  await expect.poll(async () => (await snapshot(theirs)) === (await snapshot(mine)), { timeout: 8000 }).toBe(true);
});
