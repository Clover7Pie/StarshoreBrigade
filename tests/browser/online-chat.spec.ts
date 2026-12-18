import { type Page } from '@playwright/test';
import { expect, test } from './online';

const lines = (page: Page) => page.getByRole('log', { name: '聊天室訊息' }).getByRole('listitem');
const box = (page: Page) => page.getByRole('textbox', { name: '聊天訊息' });
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

async function create(page: Page, name: string, color = '紅') {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  // 起始顏色是隨機的，固定下來才不會剛好撞到測試要選的顏色。
  await page.getByRole('group', { name: '顏色' }).getByRole('button', { name: color, exact: true }).click();
  await page.getByRole('textbox', { name: '房名' }).fill('閒聊房');
  await page.getByRole('button', { name: '建立房間' }).click();
  await expect(page.getByRole('heading', { name: '閒聊房' })).toBeVisible();
}
async function enter(page: Page, name: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('button', { name: '重整大廳' }).click();
  await rooms(page).getByRole('button', { name: '加入' }).click();
  await expect(page.getByRole('heading', { name: '閒聊房' })).toBeVisible();
}
async function say(page: Page, text: string) {
  await box(page).fill(text);
  await box(page).press('Enter');
}

test('一位成員送出訊息，其他人立即看到名字與顏色', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await guest.getByRole('group', { name: '顏色' }).getByRole('button', { name: '金藍', exact: true }).click();
  await say(guest, '大家好');
  await expect(lines(host)).toHaveText(['小狐大家好']);
  await expect(lines(guest)).toHaveText(['小狐大家好']);
  await expect(lines(host).first().locator('.dot')).toHaveClass(/c7/);
  await expect(box(guest)).toHaveValue('');
});

test('超過 100 字元會被限制，輸入法選字期間不截斷', async ({ player }) => {
  const host = await player();
  await create(host, '小熊');
  await box(host).fill('a'.repeat(150));
  expect((await box(host).inputValue()).length).toBe(100);
  await box(host).fill('');

  const client = await host.context().newCDPSession(host);
  await box(host).focus();
  const long = '小'.repeat(60);
  await client.send('Input.imeSetComposition', { text: long, selectionStart: 60, selectionEnd: 60 });
  await expect(box(host)).toHaveValue(long);
  await client.send('Input.insertText', { text: long });
  await expect(box(host)).toHaveValue('小'.repeat(50));
  await box(host).press('Enter');
  await expect(lines(host).first().locator('span')).toHaveText('小'.repeat(50));
});

test('送出第 51 則後第 1 則消失，仍保留 50 則', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  for (let i = 1; i <= 51; i++) await say(host, '訊息' + i);
  await expect(lines(guest)).toHaveCount(50);
  await expect(lines(guest).first()).toContainText('訊息2');
  await expect(lines(guest).last()).toContainText('訊息51');
});

test('發話者改名後舊訊息的名字更新；後加入的人看得到保留的訊息', async ({ player }) => {
  const host = await player(), guest = await player(), late = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await say(guest, '第一句');
  await say(host, '房主說話');
  await guest.getByRole('textbox', { name: '玩家 ID' }).fill('大狐');
  await expect(lines(host)).toHaveText(['大狐第一句', '小熊房主說話']);
  await enter(late, '小鹿');
  await expect(lines(late)).toHaveText(['大狐第一句', '小熊房主說話']);
});

test('同名玩家的訊息帶 2P；在聊天輸入框打字不觸發聊天以外的快捷鍵', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小熊');
  await say(guest, '我是二號');
  await expect(lines(host)).toHaveText(['小熊2P我是二號']);
  await host.evaluate(() => {
    (window as unknown as { keys: string[] }).keys = [];
    document.addEventListener('keydown', e => (window as unknown as { keys: string[] }).keys.push(e.key));
  });
  await box(host).focus();
  await host.keyboard.type('hello q w e');
  expect(await host.evaluate(() => (window as unknown as { keys: string[] }).keys)).toEqual([]);
});

test('倒數期間聊天紀錄不會被重畫，選取的文字不會消失', async ({ player }) => {
  const host = await player();
  await create(host, '小熊');
  await say(host, '請選取我');
  const first = await lines(host).first().elementHandle();
  await host.getByRole('button', { name: '準備開始' }).click();
  await expect(host.locator('#countdown')).toHaveText('2');
  // 倒數推進了好幾次廣播，同一個訊息節點仍是原本那個。
  expect(await first!.evaluate(node => node.isConnected)).toBe(true);
});
