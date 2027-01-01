import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { alert, enter, form, inside, members, openRoom as start, refresh, rows as rooms, visit as open, seed } from './online-lobby';
import { startButton } from './player';

const openRoom = (page: Page, name: string, room = name + '的房間') => start(page, name, { room });

test('兩個瀏覽器：建房、大廳看到、加入、雙方看到成員、一方離開', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await expect(members(host)).toHaveText([/小熊/]);

  await enter(guest, '小狐', '小熊的房間');
  await expect(members(host)).toHaveText([/小熊/, /小狐/]);
  await expect(members(guest)).toHaveText([/小熊/, /小狐/]);

  await guest.getByRole('button', { name: '退出房間' }).click();
  await expect(members(host)).toHaveText([/小熊/]);
  await expect(guest.getByRole('button', { name: '建立房間' })).toBeVisible();
});

test('大廳列出房名與人數，滿員後從大廳消失', async ({ player }) => {
  const host = await player(), guest = await player(), late = await player();
  await open(host, '小熊');
  await form(host, { room: '雙人房', seats: 2 });
  await inside(host, '雙人房');

  await open(guest, '小狐');
  await refresh(guest);
  await expect(rooms(guest)).toHaveText([/雙人房.*1 \/ 2/]);
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(members(guest)).toHaveCount(2);

  await open(late, '小鹿');
  await refresh(late);
  await expect(rooms(late)).toHaveCount(0);
});

test('版本號不同的訪客被擋下，說明哪一方要更新', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await guest.addInitScript(() => sessionStorage.setItem('starshore-version', '99.0.0'));
  await open(guest, '小狐');
  await refresh(guest);
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(guest.getByRole('alert')).toContainText('版本不同');
  await expect(guest.getByRole('alert')).toContainText('請房主更新遊戲');
  await expect(members(host)).toHaveCount(1);
});

test('配對服務不可用時說明原因，不是空白或無限等待', async ({ player }) => {
  const host = await player();
  await host.routeWebSocket(/peerjs/, ws => ws.close());
  await open(host, '小熊');
  await form(host);
  await expect(alert(host)).toContainText('無法連上配對服務');
  // 建房的面板收掉，回到大廳，可以再試。
  await expect(host.getByRole('button', { name: '建立房間' })).toBeVisible();
  await expect(host.locator('.rm-form')).toHaveCount(0);
});

test('大廳還留著但房主已不在時，說找不到房間', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await open(guest, '小狐');
  await refresh(guest);
  await expect(rooms(guest)).toHaveCount(1);
  // 房主當機：整個瀏覽器環境直接消失，沒有機會通知大廳，房間仍在清單裡。
  await host.context().close();
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(guest.getByRole('alert')).toContainText('找不到房間');
});

test('房主關閉頁面後，房間從大廳消失', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await open(guest, '小狐');
  await refresh(guest);
  await expect(rooms(guest)).toHaveCount(1);
  await host.close({ runBeforeUnload: true });
  await expect(async () => {
    await refresh(guest);
    await expect(rooms(guest)).toHaveCount(0, { timeout: 500 });
  }).toPass({ timeout: 8000 });
});

test('房主離開時，在房間裡的訪客被告知房間已解散並回到大廳', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await enter(guest, '小狐', '小熊的房間');
  // 房裡還有別人，先問一聲。
  await host.getByRole('button', { name: '退出房間' }).click();
  await expect(host.locator('.rm-quit')).toContainText('這間房會解散');
  await expect(members(guest)).toHaveCount(2);
  await host.getByRole('button', { name: '退出', exact: true }).click();
  await expect(guest.getByRole('alert')).toContainText('房間已解散');
  await expect(guest.getByRole('button', { name: '建立房間' })).toBeVisible();
});

test('設定大廳後，星岸港公會出現連線共鬥入口並通往大廳', async ({ player }) => {
  const page = await player();
  await seed(page, { story: ['prologue', 'before:crab'] });
  await page.goto('/?debug');
  await startButton(page).click();
  await page.locator('.port-nav').getByRole('button', { name: '碼頭' }).click();
  await expect(page.getByRole('button', { name: '建立房間' })).toBeVisible();
});

test('連線中改按別的動作，舊連線被結束且不會干擾新連線', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await open(guest, '小狐');
  await refresh(guest);
  // 加入還沒完成就改自己建房：舊連線要被結束，不能佔住房主的席位。
  await guest.getByRole('button', { name: '建立房間' }).click();
  await guest.getByRole('textbox', { name: '房名' }).fill('新房');
  await guest.evaluate(() => {
    document.querySelector<HTMLButtonElement>('#rooms button')!.click();
    document.querySelector<HTMLFormElement>('.rm-form')!.requestSubmit();
  });
  await expect(guest.getByRole('heading', { name: '新房' })).toBeVisible();
  await guest.waitForTimeout(1000);
  await expect(guest.getByRole('heading', { name: '新房' })).toBeVisible();
  await expect(members(host)).toHaveCount(1);
  await expect(guest.getByRole('alert')).toBeHidden();
  await expect(guest.getByRole('heading', { name: '新房' })).toBeVisible();
});
