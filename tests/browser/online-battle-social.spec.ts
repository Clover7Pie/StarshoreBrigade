import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const cursors = (page: Page) => page.locator('#cursors .cursor');
const toggle = (page: Page) => page.locator('#chatToggle');
const log = (page: Page) => page.getByRole('log', { name: '聊天室訊息' });

// 兩位玩家進房、準備，倒數結束後進到戰鬥。房間裡先留一則訊息，確認戰鬥中看得到房間的聊天紀錄。
async function battle(player: () => Promise<Page>) {
  const host = await player(), guest = await player();
  await host.goto('/room.html');
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('小熊');
  await host.getByRole('textbox', { name: '房名' }).fill('社交房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('2');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '社交房' })).toBeVisible();
  await guest.goto('/room.html');
  await guest.getByRole('textbox', { name: '玩家 ID' }).fill('小狐');
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await guest.getByRole('list', { name: '房間列表' }).getByRole('listitem').getByRole('button', { name: '加入' }).click();
  await expect(members(host)).toHaveCount(2);
  await host.getByRole('textbox', { name: '聊天訊息' }).fill('戰前先打聲招呼');
  await host.getByRole('button', { name: '送出' }).click();
  await expect(log(guest)).toContainText('戰前先打聲招呼');
  await host.getByRole('button', { name: '準備開始' }).click();
  await guest.getByRole('button', { name: '準備開始' }).click();
  await expect(field(host).locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  await expect(field(guest).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 25_000 });
  return { host, guest };
}

test('戰鬥中看得到隊友的游標、ID 與顏色，每秒不超過 15 次', async ({ player }) => {
  const { host, guest } = await battle(player);
  await host.mouse.move(200, 200);
  await host.mouse.move(210, 205);
  const cursor = cursors(guest);
  await expect(cursor).toHaveCount(1);
  await expect(cursor).toContainText('小熊');
  await expect(cursor.locator('.arrow')).toHaveClass(/c\d+/);
  expect(await cursor.evaluate(node => getComputedStyle(node).opacity)).toBe('0.5');
  await expect(cursors(host).filter({ hasText: '小熊' })).toHaveCount(0);
  const before = Number(await cursor.getAttribute('data-moves'));
  const started = Date.now();
  for (let i = 0; i < 150; i++) {
    await host.mouse.move(100 + i * 3, 100 + i);
    await host.waitForTimeout(6);
  }
  const seconds = (Date.now() - started) / 1000;
  const size = host.viewportSize()!;
  await expect.poll(async () => (await cursor.boundingBox())?.x, { timeout: 3000 })
    .toBeCloseTo((100 + 149 * 3) / size.width * guest.viewportSize()!.width, 0);
  const received = Number(await cursor.getAttribute('data-moves')) - before;
  expect(received).toBeGreaterThan(3);
  expect(received).toBeLessThanOrEqual(Math.ceil(seconds * 15) + 2);
});

test('戰鬥中聊天預設摺疊成圖示，不遮住牌陣；展開後可以收發訊息', async ({ player }) => {
  const { host, guest } = await battle(player);
  for (const page of [host, guest]) {
    await expect(toggle(page)).toBeVisible();
    await expect(page.locator('#chatPanel')).toBeHidden();
    // 摺疊的圖示很小，也不壓在任何一張牌上。
    const icon = (await toggle(page).boundingBox())!;
    expect(icon.width).toBeLessThanOrEqual(48);
    const cards = await field(page).locator('.card, button:visible').evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    }));
    for (const card of cards) {
      const overlap = icon.x < card.x + card.width && icon.x + icon.width > card.x && icon.y < card.y + card.height && icon.y + icon.height > card.y;
      expect(overlap, '聊天圖示不應壓在牌或按鈕上').toBe(false);
    }
  }
  await toggle(guest).click();
  await expect(log(guest)).toContainText('戰前先打聲招呼');
  await guest.getByRole('textbox', { name: '聊天訊息' }).fill('戰鬥中的訊息');
  await guest.getByRole('button', { name: '送出' }).click();
  await expect(log(guest)).toContainText('戰鬥中的訊息');
  await toggle(host).click();
  await expect(log(host)).toContainText('戰鬥中的訊息');
  await toggle(host).click();
  await expect(host.locator('#chatPanel')).toBeHidden();
  // 收合後鍵盤焦點回到戰鬥畫面，快捷鍵才能繼續使用。
  await expect.poll(() => host.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME');
});

test('摺疊時收到新訊息圖示閃爍，展開後停止；自己的訊息不閃', async ({ player }) => {
  const { host, guest } = await battle(player);
  await expect(toggle(host)).not.toHaveClass(/flash/);
  await toggle(guest).click();
  await guest.getByRole('textbox', { name: '聊天訊息' }).fill('有人在嗎');
  await guest.getByRole('button', { name: '送出' }).click();
  await expect(toggle(host)).toHaveClass(/flash/);
  await expect(toggle(guest)).not.toHaveClass(/flash/);
  await toggle(host).click();
  await expect(toggle(host)).not.toHaveClass(/flash/);
  await expect(log(host)).toContainText('有人在嗎');
  // 展開時再來新訊息不閃；收合後再來才閃。
  await toggle(host).click();
  await guest.getByRole('textbox', { name: '聊天訊息' }).fill('第二則');
  await guest.getByRole('button', { name: '送出' }).click();
  await expect(toggle(host)).toHaveClass(/flash/);
});

test('在聊天輸入框打字不會觸發戰鬥快捷鍵', async ({ player }) => {
  const { host } = await battle(player);
  // 只看戰況本身（牌、剩餘配對、技能充能、血量），不含會隨時間出現的提示文字。
  await expect(field(host).locator('#lane0 .card').first()).toBeVisible();
  const state = async () => [
    await field(host).locator('#lane0 .card').evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.c).join('')),
    await field(host).locator('#lane0 .pairs').innerText(), await field(host).locator('#lane0 .active').innerText(),
    await field(host).locator('#lane0 .hearts').innerText(), await field(host).locator('#dh').innerText(),
  ].join('|');
  const before = await state();
  await toggle(host).click();
  const input = host.getByRole('textbox', { name: '聊天訊息' });
  await expect(input).toBeFocused();
  await input.pressSequentially('adjklfhg 1234 ');
  await host.keyboard.press('Enter');
  await host.waitForTimeout(400);
  expect(await state()).toBe(before);
  await expect(log(host)).toContainText('adjklfhg 1234');
});
