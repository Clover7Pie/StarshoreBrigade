import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

async function battle(player: () => Promise<Page>) {
  const host = await player(), guest = await player();
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('小熊');
  await host.getByRole('textbox', { name: '房名' }).fill('重連房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('2');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '重連房' })).toBeVisible();
  await guest.goto('/room.html');
  await guest.getByRole('textbox', { name: '玩家 ID' }).fill('小狐');
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(members(host)).toHaveCount(2);
  await host.getByRole('button', { name: '準備開始' }).click();
  await guest.getByRole('button', { name: '準備開始' }).click();
  await expect(field(host).locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  await expect(field(guest).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  return { host, guest };
}

const colors = (page: Page, seat: number) =>
  field(page).locator(`#lane${seat} .card`).evaluateAll(cards => cards.map(card => Number((card as HTMLElement).dataset.c)));
async function pairUp(page: Page, seat: number) {
  const row = await colors(page, seat);
  for (let i = 0; i < row.length; i++) {
    const j = row.findIndex((color, k) => k > i && color === row[i]);
    if (j < 0) continue;
    const cards = field(page).locator(`#lane${seat} .card`);
    await cards.nth(i).click();
    await cards.nth(j).click();
    return;
  }
}
// 兩邊畫面上看得到的戰況。
async function snapshot(page: Page) {
  const frame = field(page);
  const text = (selector: string) => frame.locator(selector).first().innerText();
  const lanes: string[] = [];
  for (const seat of [0, 1]) {
    lanes.push([(await colors(page, seat)).join(''), await text(`#lane${seat} .hearts`), await text(`#lane${seat} .pairs`),
      await text(`#lane${seat} .active`)].join('|'));
  }
  return [await text('#dh'), await text('#score'), ...lanes].join('\n');
}
// 演出（消牌、補牌）播完、畫面不再變化之後的戰況。
async function settled(page: Page) {
  let last = await snapshot(page);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(500);
    const now = await snapshot(page);
    if (now === last) return now;
    last = now;
  }
  return last;
}
// 房主與訪客各出一招，製造非初始的戰況。
async function play(host: Page, guest: Page) {
  const start = await snapshot(host);
  await pairUp(host, 0);
  await pairUp(guest, 1);
  // 隨機牌型一招可能連出不只一對，所以只確認戰況變了、而且兩端一致。
  await expect.poll(async () => (await snapshot(host)) !== start, { timeout: 10_000 }).toBe(true);
  await expect.poll(async () => (await snapshot(host)) === (await snapshot(guest)), { timeout: 10_000 }).toBe(true);
}
const rejoinButton = (page: Page) => rooms(page).getByRole('button', { name: '重新連線' });

test('訪客斷線後所有人暫停並看到是誰；原玩家用憑證重連、倒數後接回，戰況一致且都能繼續', async ({ player }) => {
  test.setTimeout(120_000);
  const { host, guest } = await battle(player);
  await play(host, guest);
  const before = await settled(host);
  const context = guest.context();
  await guest.close();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(host.locator('#pauseText')).toContainText('小狐');
  // 暫停中，房主的操作沒有作用。
  await host.waitForTimeout(300);
  expect(await snapshot(host)).toBe(before);
  // 重連的人在大廳看到「等待重連」，不必輸入密碼。
  const back = await context.newPage();
  back.setDefaultTimeout(8000);
  await back.goto('/room.html');
  await back.getByRole('textbox', { name: '玩家 ID' }).fill('小狐');
  await back.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(back)).toContainText('等待重連');
  await rejoinButton(back).click();
  await expect(field(back).locator('#lane1 .card').first()).toBeVisible({ timeout: 20_000 });
  // 恢復前先倒數，之後解除暫停。
  await expect(host.locator('#pauseCount')).toHaveText(/[123]/, { timeout: 10_000 });
  await expect(host.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(back.locator('#pause')).toBeHidden({ timeout: 15_000 });
  await expect(field(back).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 20_000 });
  expect(await snapshot(back)).toBe(before);
  expect(await snapshot(host)).toBe(before);
  // 接回之後兩邊都還能出招，而且一直一致。
  await pairUp(back, 1);
  await expect.poll(async () => (await snapshot(host)) !== before, { timeout: 10_000 }).toBe(true);
  await expect.poll(async () => (await snapshot(host)) === (await snapshot(back)), { timeout: 10_000 }).toBe(true);
});

test('主動按退出與斷線處理相同，原玩家仍可用憑證從大廳回來', async ({ player }) => {
  test.setTimeout(120_000);
  const { host, guest } = await battle(player);
  await play(host, guest);
  const before = await settled(host);
  await guest.locator('#exitBattle').click();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await expect(guest.getByRole('heading', { name: '星岸破魔團' }).or(guest.locator('#lobby'))).toBeVisible();
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(guest)).toContainText('等待重連');
  await rejoinButton(guest).click();
  await expect(host.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await expect(field(guest).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 20_000 });
  expect(await snapshot(guest)).toBe(before);
});

test('進行中的房間只對持有憑證的瀏覽器顯示；清除憑證後無法重連', async ({ player }) => {
  test.setTimeout(120_000);
  const { host, guest } = await battle(player);
  await guest.locator('#exitBattle').click();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  // 陌生人看不到進行中的房間。
  const stranger = await player();
  await stranger.goto('/room.html');
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(stranger)).toHaveCount(0);
  // 持有憑證的人看得到；憑證清掉就看不到、也進不去。
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rejoinButton(guest)).toHaveCount(1);
  await guest.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('starshore-online-seat:')) localStorage.removeItem(key);
  });
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(guest)).toHaveCount(0);
});

test('憑證不對時重連失敗並清掉', async ({ player }) => {
  test.setTimeout(120_000);
  const { host, guest } = await battle(player);
  await guest.locator('#exitBattle').click();
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
  await guest.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('starshore-online-seat:')) {
      const seat = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(key, JSON.stringify({ ...seat, credential: 'f'.repeat(48) }));
    }
  });
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rejoinButton(guest).click();
  await expect(guest.locator('#alert')).toContainText('憑證已失效');
  await expect(host.locator('#pause')).toBeVisible({ timeout: 20_000 });
});
