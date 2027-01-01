// 連線測試共用：在大廳和房間的畫面上操作，以及準備每位玩家的存檔。
import { patient } from './drawing';
import type { Page } from '@playwright/test';
import { bossIds } from '../../src/hunt/roster';
import { expect } from './online';
import { whole } from './player';

export const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
export const rows = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');
export const alert = (page: Page) => page.locator('#alert');

/** 把進度寫進新存檔：只填這個測試需要的欄位，其餘由遊戲自己補預設。換頁也不會蓋掉打出來的進度。 */
export const seed = (page: Page, data: Record<string, unknown>) => page.addInitScript(value => {
  const key = 'starshore.hunt.port.26';
  if (!localStorage.getItem(key)) localStorage.setItem(key, value);
}, whole({ team: 2, maxTeam: 4, scene: 'port', ...data }));
/** 每一隻都打贏過三次：首領全開、夥伴到齊、劍和被動都有。 */
export const veteran = Object.fromEntries(bossIds.map(id => [id, { owned: true, wins: 3, seen: true }]));

/** 打開就直接進連線房間的網址。原本是獨立的一頁，現在帶到首頁再開房間。 */
export const roomEntrance = '/room.html';

/** 打開網址，等到大廳出現。 */
export async function openLobby(page: Page, url = roomEntrance) {
  await page.goto(url);
  // 要先經過首頁才到房間；測試站剛啟動時，第一次開頁要一層一層抓六百多個沒打包的檔案，電腦忙的時候會超過平常的 8 秒。
  await page.getByRole('textbox', { name: '玩家 ID' }).waitFor({ timeout: patient(30_000) });
}

/** 走進大廳，換上名字和顏色。 */
export async function visit(page: Page, name: string, { tint = '', url = roomEntrance } = {}) {
  await openLobby(page, url);
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  if (tint) await page.locator(`#colors [title="${tint}"]`).click();
}
export interface RoomForm { room?: string; seats?: number; password?: string }
/** 在大廳按建立房間、填好、開房，不等結果。 */
export async function form(page: Page, { room, seats, password }: RoomForm = {}) {
  await page.getByRole('button', { name: '建立房間' }).click();
  if (room !== undefined) await page.getByRole('textbox', { name: '房名' }).fill(room);
  if (seats) {
    // 圓鈕本身看不見，點它的標籤；面板還在滑進來時會先等它停下。
    const choice = page.getByRole('radio', { name: `${seats} 人` });
    await page.locator('label').filter({ has: choice }).click();
    await expect(choice).toBeChecked();
  }
  if (password !== undefined) await page.locator('[name=roomPassword]').fill(password);
  await page.getByRole('button', { name: '開房' }).click();
}
export const inside = (page: Page, room: string) => expect(page.getByRole('heading', { name: room, exact: true })).toBeVisible();
export async function openRoom(page: Page, name: string, options: RoomForm & { tint?: string; url?: string } = {}) {
  await visit(page, name, options);
  await form(page, options);
  await inside(page, options.room ?? name + '的房間');
}
export async function refresh(page: Page) {
  await page.getByRole('button', { name: '重整大廳' }).click();
  await expect(page.getByRole('list', { name: '房間列表' })).toHaveAttribute('aria-busy', 'false');
}
/** 在大廳重整後按這間房的加入，不等結果。 */
export async function knock(page: Page, room: string, password = '') {
  await refresh(page);
  const row = rows(page).filter({ hasText: room });
  if (password) await row.getByRole('textbox', { name: '房間密碼' }).fill(password);
  await row.getByRole('button', { name: '加入' }).click();
}
export async function enter(page: Page, name: string, room: string, { password = '', tint = '', url = roomEntrance } = {}) {
  await visit(page, name, { tint, url });
  await knock(page, room, password);
  await inside(page, room);
}

/** 房間右邊的分頁：角色、劍、被動、衣服、名牌。 */
export const turnTo = (page: Page, tab: '角色' | '劍' | '被動' | '衣服' | '名牌') => page.locator('#kit').getByRole('group', { name: '要換什麼' }).getByRole('button', { name: tab, exact: true }).click();
/** 換配裝：翻到那一頁，按那一格。 */
export async function wear(page: Page, tab: '角色' | '劍' | '被動' | '衣服', name: string) {
  await turnTo(page, tab);
  await page.locator('#kit [data-pick]').and(page.getByRole('button', { name, exact: true })).click();
}
/** 房主換首領。 */
export async function hunt(page: Page, boss: string) {
  await page.locator('#target').click();
  await page.locator(`.rm-foes [data-boss="${boss}"]`).click();
  await expect(page.locator('.rm-foes')).toHaveCount(0);
}
