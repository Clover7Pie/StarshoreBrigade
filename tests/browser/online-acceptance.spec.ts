// 連線共鬥的整合驗收：四個瀏覽器從大廳進房打到結算再戰，以及倒數中、同時兩席斷線的情境。
// 單一情境（訪客重連、AI 代理、開放席位、房主轉移）各有專屬測試：
// online-reconnect、online-proxy、online-seat-open、online-transfer。這裡不依賴任何外部網路，配對與大廳都是本機模擬。
import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, bossOf, canPlay, comeBack, entered, gather as enterRoom, members, playToDefeat, record, rejoin, results, roomPage, rows, start, vote } from './online-field';

test.use({ reducedMotion: 'reduce' });

const countdown = (page: Page) => page.locator('#countdown');
// 3 只顯示一秒。最後一人按準備時就同時看四個畫面，避免等前一頁時漏看其他頁。
const lastReady = (pages: Page[]) => Promise.all([
  ...pages.map(page => expect(countdown(page)).toHaveText('3')),
  pages[3]!.getByRole('button', { name: '準備開始' }).click(),
]);
// 四位玩家進同一個房間：房主建房，其他人從大廳加入。
const gather = (player: () => Promise<Page>) => enterRoom(player, ['房主', '客1', '客2', '客3'], { room: '四人房' });
async function startBattle(pages: Page[]) {
  await start(pages);
  for (const page of pages) await canPlay(page);
}

test('四人從大廳進房、準備倒數、戰鬥打到結算，房主帶大家回房間再戰一場', async ({ player }) => {
  test.setTimeout(420_000);
  const pages = await gather(player);
  const host = pages[0];
  // 四個人都準備之後倒數，所有人看到同樣的倒數。
  for (const page of pages.slice(0, 3)) await page.getByRole('button', { name: '準備開始' }).click();
  await expect(countdown(host)).toHaveText('');
  await lastReady(pages);
  for (const page of pages) await canPlay(page);
  const boss = await bossOf(host);
  await agree(pages);
  await playToDefeat(pages);
  // 結算：只有房主能回房間；四個人的存檔都記下這場出戰。
  for (const page of pages.slice(1)) await expect(results(page).locator('.results-main')).toBeDisabled({ timeout: 20_000 });
  await results(host).getByRole('button', { name: '回房間' }).click();
  for (const page of pages) {
    await expect(page.locator('.battle')).toHaveCount(0, { timeout: 20_000 });
    await expect(members(page)).toHaveCount(4);
    await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
    await expect(page.locator('#members .state.on')).toHaveCount(0);
    expect((await record(page, boss))?.seen).toBe(true);
  }
  // 再戰：全員再準備，第二場照樣開打、四端一致。
  await startBattle(pages);
  expect((await agree(pages)).wave).toBe(1);
});

test('倒數中有人斷線：倒數取消，剩下的人回到未準備', async ({ player }) => {
  test.setTimeout(120_000);
  const pages = await gather(player);
  const [host, one, two, three] = pages;
  for (const page of pages.slice(0, 3)) await page.getByRole('button', { name: '準備開始' }).click();
  await lastReady(pages);
  await three.close();
  for (const page of [host, one, two]) {
    await expect(members(page)).toHaveCount(3, { timeout: 20_000 });
    await expect(page.locator('#members .state.on')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '準備開始' })).toBeVisible();
    await expect(page.locator('.battle')).toHaveCount(0);
  }
  // 沒有人被丟進戰鬥；剩下三人重新準備後正常開打。
  await startBattle([host, one, two]);
});

test('兩個席位同時斷線：各自投票，一個 AI 代理、一個開放給新玩家，原玩家回來接回代理的席位', async ({ player }) => {
  test.setTimeout(360_000);
  const pages = await gather(player);
  await startBattle(pages);
  const [host, one, two, three] = pages;
  await two.close();
  await three.close();
  // 兩個斷線席位各有一列投票；在線的只剩房主與客1。
  for (const page of [host, one]) {
    await expect(page.locator('#pause')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#votes li')).toHaveCount(2);
  }
  // 客2：兩人都選 AI 代理；客3：兩人都選開放席位。互不影響。
  for (const page of [host, one]) await vote(page, 'AI 代理', '客2').click();
  for (const page of [host, one]) await vote(page, '開放席位', '客3').click();
  await expect(host.locator('#votes')).toContainText('已開放');
  await expect(host.locator('#proxyNote')).toContainText('客2');
  // 客3 的席位開放前戰鬥一直暫停；路人免密碼接手。
  await expect(host.locator('#pause')).toBeVisible();
  const stranger = await player();
  await stranger.goto(roomPage);
  await stranger.getByRole('textbox', { name: '玩家 ID' }).fill('新人');
  await stranger.getByRole('button', { name: '重整大廳' }).click();
  await expect(rows(stranger)).toContainText('開放席位');
  await rows(stranger).getByRole('button', { name: '接手席位' }).click();
  for (const page of [host, one, stranger]) await expect(page.locator('#pause')).toBeHidden({ timeout: 30_000 });
  await canPlay(stranger);
  await agree([host, one, stranger]);
  // 原來的客3 用舊憑證回來：被拒絕並說明席位已被接手。
  const old = await comeBack(three, '客3');
  await rejoin(old).click();
  await expect(old.locator('#alert')).toContainText('已被新玩家接手');
  // 客2 在 AI 代理期間回來，接回自己的席位，戰況與大家一致。
  const back = await comeBack(two, '客2');
  await rejoin(back).click();
  // AI 可能已替這個席位收招，手牌鎖著是正常的；只要牌出現、戰況一致。
  await entered(back);
  await expect(host.locator('#proxyNote')).toBeHidden({ timeout: 20_000 });
  await expect(host.locator('#pause')).toBeHidden({ timeout: 20_000 });
  await agree([host, one, stranger, back]);
});
