import { type Page } from '@playwright/test';
import { expect, test } from './online';

const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

async function create(page: Page, password: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill('小熊');
  await page.getByRole('textbox', { name: '房名' }).fill('密語房');
  await page.getByRole('textbox', { name: /^密碼/ }).fill(password);
  await page.getByRole('button', { name: '建立房間' }).click();
}
async function knock(page: Page, password: string) {
  await page.getByRole('button', { name: '重整大廳' }).click();
  await expect(page.getByRole('list', { name: '房間列表' })).toHaveAttribute('aria-busy', 'false');
  if (password) await rooms(page).getByLabel('房間密碼').fill(password);
  await rooms(page).getByRole('button', { name: '加入' }).click();
}

test('留空建立公開房：大廳沒有鎖頭、房間沒有密碼區，任何人直接加入', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '');
  await expect(host.getByRole('heading', { name: '密語房' })).toBeVisible();
  await expect(host.getByRole('button', { name: '顯示密碼' })).toHaveCount(0);
  await expect(host.getByText('已複製密碼')).toHaveCount(0);
  await guest.goto('/room.html');
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(guest)).toHaveCount(1);
  await expect(rooms(guest).getByRole('img', { name: '有密碼' })).toHaveCount(0);
  await expect(rooms(guest).getByLabel('房間密碼')).toHaveCount(0);
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(guest.getByRole('heading', { name: '密語房' })).toBeVisible();
});

test('設密碼後自動複製；預設隱藏，眼睛切換顯示，點密碼再複製', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, 'aB3z');
  await expect(host.getByRole('heading', { name: '密語房' })).toBeVisible();
  await expect(host.getByText('已複製密碼')).toBeVisible();
  expect(await clipboard(host)).toBe('aB3z');
  await expect(host.getByRole('button', { name: '複製密碼' })).toHaveText('＊＊＊＊');

  await host.getByRole('button', { name: '顯示密碼' }).click();
  await expect(host.getByRole('button', { name: '複製密碼' })).toHaveText('aB3z');
  await host.getByRole('button', { name: '隱藏密碼' }).click();
  await expect(host.getByRole('button', { name: '複製密碼' })).toHaveText('＊＊＊＊');

  await host.evaluate(() => navigator.clipboard.writeText('別的東西'));
  await host.evaluate(() => { document.querySelector('[role=status]')!.textContent = ''; });
  await host.getByRole('button', { name: '複製密碼' }).click();
  await expect(host.getByText('已複製密碼')).toBeVisible();
  expect(await clipboard(host)).toBe('aB3z');

  // 進房的成員也看得到密碼，可以再邀請別人。
  await guest.goto('/room.html');
  await knock(guest, 'aB3z');
  await expect(guest.getByRole('button', { name: '顯示密碼' })).toBeVisible();
});

test('有密碼的房間在大廳顯示鎖頭，錯誤密碼被拒，正確密碼才能加入', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, 'ab12');
  await expect(host.getByRole('heading', { name: '密語房' })).toBeVisible();
  await guest.goto('/room.html');
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(guest).getByRole('img', { name: '有密碼' })).toBeVisible();
  await knock(guest, 'zzzz');
  await expect(guest.getByRole('alert')).toContainText('密碼錯誤，還有 4 次機會');
  await expect(rooms(guest)).toHaveCount(1);
  await knock(guest, 'ab12');
  await expect(guest.getByRole('heading', { name: '密語房' })).toBeVisible();
  await expect(host.getByRole('list', { name: '房間成員' }).getByRole('listitem')).toHaveCount(2);
});

test('連錯 5 次後被房主拒絕，之後輸入正確密碼也不行', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, 'ab12');
  await expect(host.getByRole('heading', { name: '密語房' })).toBeVisible();
  await guest.goto('/room.html');
  for (let i = 0; i < 4; i++) {
    await knock(guest, 'zzzz');
    await expect(guest.getByRole('alert')).toContainText(`還有 ${4 - i} 次機會`);
  }
  await knock(guest, 'zzzz');
  await expect(guest.getByRole('alert')).toContainText('密碼連錯 5 次，請 60 秒後再試');
  await knock(guest, 'ab12');
  await expect(guest.getByRole('alert')).toContainText('密碼錯誤次數過多');
  await expect(host.getByRole('list', { name: '房間成員' }).getByRole('listitem')).toHaveCount(1);
});

test('密碼格式不符時不能建房', async ({ player }) => {
  const host = await player();
  for (const bad of ['abc', 'abcde', 'ab-1', '密碼ab']) {
    await create(host, bad);
    await expect(host.getByRole('alert')).toContainText('4 位英文或數字');
    await expect(host.getByRole('button', { name: '建立房間' })).toBeEnabled();
  }
  await host.getByRole('button', { name: '重整大廳' }).click();
  await expect(rooms(host)).toHaveCount(0);
});

test('有密碼的房間沒輸入就按加入，不會消耗錯誤機會；貼上的密碼前後空白會被忽略', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, 'ab12');
  await expect(host.getByRole('heading', { name: '密語房' })).toBeVisible();
  await guest.goto('/room.html');
  await knock(guest, '');
  await expect(guest.getByRole('alert')).toContainText('請先輸入密碼');
  await knock(guest, 'zzzz');
  await expect(guest.getByRole('alert')).toContainText('還有 4 次機會');
  await knock(guest, ' ab12 ');
  await expect(guest.getByRole('heading', { name: '密語房' })).toBeVisible();
});
