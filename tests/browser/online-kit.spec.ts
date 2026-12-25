import { type Page } from '@playwright/test';
import { progressKey } from '../../src/hunt/progress-settings';
import { expect, test } from './online';

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');
const hero = (page: Page) => page.getByLabel('英雄');
const weapon = (page: Page) => page.getByLabel('武器');
const passive = (page: Page) => page.getByLabel('被動');
const optionTexts = (select: ReturnType<typeof hero>) => select.locator('option').allTextContents();

// 把存檔寫進本機儲存：只填這個測試需要的欄位，其餘由遊戲自己補預設。
async function save(page: Page, data: Record<string, unknown>) {
  await page.addInitScript(([key, value]) => localStorage.setItem(key as string, JSON.stringify(value)), [progressKey, data]);
}
async function create(page: Page, name: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('textbox', { name: '房名' }).fill('配裝房');
  await page.getByRole('button', { name: '建立房間' }).click();
  await expect(page.getByRole('heading', { name: '配裝房' })).toBeVisible();
}
async function enter(page: Page, name: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('button', { name: '重整大廳' }).click();
  await rooms(page).getByRole('button', { name: '加入' }).click();
  await expect(page.getByRole('heading', { name: '配裝房' })).toBeVisible();
}

test('只能選自己存檔裡可用的武器與被動，選好後別人立即看到', async ({ player }) => {
  const host = await player(), guest = await player();
  await save(host, { crab: { owned: true, wins: 3, seen: true }, dragon: { owned: false, wins: 1, seen: true } });
  await create(host, '小熊');
  // 房主持有潮甲巨蟹的武器，也解鎖了它的被動；沒有持有的武器與沒解鎖的被動不在選單裡。
  expect(await optionTexts(weapon(host))).toEqual(['星岸旅劍', '赤潮劍']);
  expect(await optionTexts(passive(host))).toEqual(['未裝備', '堅硬甲殼']);
  await enter(guest, '小狐');
  // 訪客的存檔是空的，只有基本劍，且不需要解鎖任何委託就能進房。
  expect(await optionTexts(weapon(guest))).toEqual(['星岸旅劍']);
  expect(await optionTexts(passive(guest))).toEqual(['未裝備']);

  await weapon(host).selectOption({ label: '赤潮劍' });
  await passive(host).selectOption({ label: '堅硬甲殼' });
  await expect(members(guest).first()).toContainText('赤潮劍');
  await expect(members(guest).first()).toContainText('堅硬甲殼');
  await expect(members(host).first()).toContainText('赤潮劍');
});

test('兩位成員選同一位英雄時都被接受', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await hero(host).selectOption({ label: '焰華' });
  await hero(guest).selectOption({ label: '焰華' });
  await expect(members(host).nth(0)).toContainText('焰華');
  await expect(members(host).nth(1)).toContainText('焰華');
  await expect(members(guest).nth(1)).toContainText('焰華');
});

test('準備中不能更換配裝，取消後可以', async ({ player }) => {
  const host = await player();
  await create(host, '小熊');
  await host.getByRole('button', { name: '準備開始' }).click();
  await expect(hero(host)).toBeDisabled();
  await host.getByRole('button', { name: '按下取消準備' }).click();
  await expect(hero(host)).toBeEnabled();
});

test('只有房主能選委託，換委託讓大家回到未準備；客人不需解鎖也能準備', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await expect(guest.locator('#bossPick')).toBeHidden();
  await expect(host.getByLabel('討伐委託')).toBeVisible();
  const options = await host.getByLabel('討伐委託').locator('option').allTextContents();
  expect(options.length).toBeGreaterThan(1);
  const other = options.find(name => !name.includes('潮甲'))!;

  await guest.getByRole('button', { name: '準備開始' }).click();
  // 「未準備」也含有「準備」兩個字，要等房主真的收到才換委託。
  await expect(members(host).nth(1)).not.toContainText('未準備');
  await host.getByLabel('討伐委託').selectOption({ label: other });
  await expect(guest.locator('#targetText')).toHaveText('討伐委託：' + other);
  await expect(guest.getByRole('button', { name: '準備開始' })).toBeVisible();
  await expect(members(host).nth(1)).toContainText('未準備');
});

test('離開再加入後，配裝由自己的存檔重新帶入', async ({ player }) => {
  const host = await player(), guest = await player();
  await save(guest, { party: ['yukino', 'homura', 'chidori', 'yozuki'] });
  await create(host, '小熊');
  await enter(guest, '小狐');
  await expect(hero(guest)).toHaveValue('yukino');
  await hero(guest).selectOption({ label: '焰華' });
  await expect(members(host).nth(1)).toContainText('焰華');
  await guest.getByRole('button', { name: '退出房間' }).click();
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(guest.getByRole('heading', { name: '配裝房' })).toBeVisible();
  await expect(hero(guest)).toHaveValue('yukino');
  await expect(members(host).nth(1)).toContainText('雪乃');
});
