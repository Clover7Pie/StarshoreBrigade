import { type Page } from '@playwright/test';
import { expect, test } from './online';
import { enter as enterRoom, hunt, members, openRoom, rows as rooms, seed as save, turnTo, veteran, wear } from './online-lobby';

const picks = (page: Page) => page.locator('#kit [data-pick]');
/** 翻到這一頁，看有哪些可以選。 */
async function offered(page: Page, tab: '角色' | '劍' | '被動' | '衣服') {
  await turnTo(page, tab);
  return picks(page).evaluateAll(all => all.map(one => one.getAttribute('aria-label') ?? one.textContent!));
}
const create = (page: Page, name: string) => openRoom(page, name, { room: '配裝房' });
const enter = (page: Page, name: string) => enterRoom(page, name, '配裝房');

test('只能選自己存檔裡可用的武器與被動，選好後別人立即看到', async ({ player }) => {
  const host = await player(), guest = await player();
  await save(host, { crab: { owned: true, wins: 3, seen: true }, dragon: { owned: false, wins: 1, seen: true } });
  await create(host, '小熊');
  // 房主持有潮甲巨蟹的武器，也解鎖了它的被動；沒有持有的武器與沒解鎖的被動不在選單裡。
  expect(await offered(host, '劍')).toEqual(['星岸旅劍', '赤潮劍']);
  expect(await offered(host, '被動')).toEqual(['不帶被動', '堅硬甲殼']);
  await enter(guest, '小狐');
  // 訪客的存檔是空的，只有基本劍，且不需要解鎖任何委託就能進房。
  expect(await offered(guest, '劍')).toEqual(['星岸旅劍']);
  expect(await offered(guest, '被動')).toEqual(['不帶被動']);

  await wear(host, '劍', '赤潮劍');
  await wear(host, '被動', '堅硬甲殼');
  await expect(members(guest).first()).toContainText('赤潮劍');
  await expect(members(guest).first()).toContainText('堅硬甲殼');
  await expect(members(host).first()).toContainText('赤潮劍');
});

test('兩位成員選同一位英雄時都被接受', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊');
  await enter(guest, '小狐');
  await wear(host, '角色', '焰華');
  await wear(guest, '角色', '焰華');
  await expect(members(host).nth(0)).toContainText('焰華');
  await expect(members(host).nth(1)).toContainText('焰華');
  await expect(members(guest).nth(1)).toContainText('焰華');
});

test('準備中不能更換配裝，取消後可以', async ({ player }) => {
  const host = await player();
  await create(host, '小熊');
  await host.getByRole('button', { name: '準備開始' }).click();
  for (const pick of await picks(host).all()) await expect(pick).toBeDisabled();
  await host.getByRole('button', { name: '取消準備' }).click();
  for (const pick of await picks(host).all()) await expect(pick).toBeEnabled();
});

test('只有房主能換首領，換了讓大家回到未準備', async ({ player }) => {
  const host = await player(), guest = await player();
  await save(host, veteran); await save(guest, veteran);
  await create(host, '小熊');
  await enter(guest, '小狐');
  await expect(guest.locator('#target')).toBeDisabled();
  await expect(guest.locator('#target')).not.toContainText('換首領');
  await expect(host.locator('#target')).toBeEnabled();

  await guest.getByRole('button', { name: '準備開始' }).click();
  // 「未準備」也含有「準備」兩個字，要等房主真的收到才換首領。
  await expect(members(host).nth(1)).not.toContainText('未準備');
  await hunt(host, 'turtle');
  await expect(guest.locator('#targetText')).toHaveText('玄龜');
  await expect(guest.getByRole('button', { name: '準備開始' })).toBeVisible();
  await expect(members(host).nth(1)).toContainText('未準備');
});

test('離開再加入後，配裝由自己的存檔重新帶入', async ({ player }) => {
  const host = await player(), guest = await player();
  await save(guest, { ...veteran, party: ['yukino', 'homura', 'chidori', 'yozuki'] });
  await create(host, '小熊');
  await enter(guest, '小狐');
  await expect(guest.locator('#kit [aria-pressed=true][data-pick]')).toHaveAttribute('data-pick', 'yukino');
  await wear(guest, '角色', '焰華');
  await expect(members(host).nth(1)).toContainText('焰華');
  await guest.getByRole('button', { name: '退出房間' }).click();
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(guest.getByRole('heading', { name: '配裝房' })).toBeVisible();
  await expect(guest.locator('#kit [aria-pressed=true][data-pick]')).toHaveAttribute('data-pick', 'yukino');
  await expect(members(host).nth(1)).toContainText('雪乃');
});
