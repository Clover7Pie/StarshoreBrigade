import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { enter as enterRoom, members, openRoom, rows as rooms, turnTo, openLobby } from './online-lobby';

const countdown = (page: Page) => page.locator('#countdown');
const countBeeps = async (page: Page) => page.evaluate(() => (window as unknown as { beeps: number }).beeps);

// 只計數，不改變發聲方式：確認倒數每一格都有送出聲音。
async function listen(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { beeps: number };
    w.beeps = 0;
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function (this: AudioContext) { w.beeps++; return original.call(this); };
  });
}
async function create(page: Page, name: string) { await listen(page); await openRoom(page, name, { room: '備戰房' }); }
async function enter(page: Page, name: string) { await listen(page); await enterRoom(page, name, '備戰房'); }
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test('全員準備後倒數 3、2、1 並發出聲音，結束後房間開始', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await press(host, '準備開始');
  await expect(host.getByRole('button', { name: '取消準備' })).toHaveClass(/dim/);
  await expect(members(guest)).toHaveText([/小熊.*房主.*準備$/, /小狐.*未準備$/]);
  await expect(countdown(host)).toHaveText('');

  // 每個數字只出現一秒，隔一陣子看一次會漏掉，所以從頭記下來。
  for (const page of [host, guest]) await page.evaluate(() => {
    const counted: string[] = (window as unknown as { counted: string[] }).counted = [];
    new MutationObserver(() => { const text = document.querySelector('#countdown')?.textContent?.trim(); if (text && text !== counted.at(-1)) counted.push(text); }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  await press(guest, '準備開始');
  for (const page of [host, guest]) await expect.poll(() => page.evaluate(() => (window as unknown as { counted: string[] }).counted), { timeout: 15_000 }).toEqual(['3', '2', '1', '開始！']);
  expect(await countBeeps(host)).toBe(4);
  expect(await countBeeps(guest)).toBe(4);
});

test('倒數中有人取消準備，倒數停止，其他人保持準備', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await press(host, '準備開始');
  await press(guest, '準備開始');
  await expect(countdown(host)).toHaveText('3');
  await press(guest, '取消準備');
  await expect(countdown(host)).toHaveText('');
  await expect(countdown(guest)).toHaveText('');
  await host.waitForTimeout(2500);
  await expect(countdown(host)).toHaveText('');
  await expect(members(host)).toHaveText([/小熊.*房主.*準備$/, /小狐.*未準備$/]);
  // 再準備一次，重新從 3 開始。
  await press(guest, '準備開始');
  await expect(countdown(host)).toHaveText('3');
});

test('倒數中新玩家加入被拒絕，也不能改名或改色', async ({ player }) => {
  const host = await player(), guest = await player(), late = await player();
  await create(host, '小熊');
  await openLobby(late);
  await late.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(late)).toHaveCount(1);
  await enter(guest, '小狐');
  await turnTo(host, '名牌');
  await press(host, '準備開始');
  await press(guest, '準備開始');
  await expect(countdown(host)).toHaveText('3');
  await rooms(late).getByRole('button', { name: '加入' }).click();
  await expect(late.getByRole('alert')).toContainText('倒數中');
  await expect(members(host)).toHaveCount(2);
  await expect(host.getByRole('textbox', { name: '玩家 ID' })).toBeDisabled();
  await expect(host.getByRole('group', { name: '顏色' }).getByRole('button').first()).toBeDisabled();
});

test('有人離開時，所有人的準備都被清除', async ({ player }) => {
  const host = await player(), guest = await player(), third = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await enter(third, '小鹿');
  await press(host, '準備開始');
  await press(guest, '準備開始');
  await expect(members(host)).toHaveText([/房主.*準備$/, /小狐.*準備$/, /小鹿.*未準備$/]);
  await press(third, '退出房間');
  await expect(members(host)).toHaveText([/房主.*未準備$/, /小狐.*未準備$/]);
  await expect(host.getByRole('button', { name: '準備開始' })).toBeVisible();
  await expect(guest.getByRole('button', { name: '準備開始' })).toBeVisible();
});

test('一位真人也能獨立開始，房間裡沒有電腦席位', async ({ player }) => {
  const host = await player();
  await create(host, '小熊');
  await press(host, '準備開始');
  await expect(countdown(host)).toHaveText('3');
  await expect(countdown(host)).toHaveText('開始！');
  // 一位真人就進戰鬥，只有自己一排，沒有補電腦席位。
  await expect(host.locator('.battle .hand .hc').first()).toBeVisible({ timeout: 40_000 });
  await expect(host.locator('.battle .mate-card')).toHaveCount(0);
});
