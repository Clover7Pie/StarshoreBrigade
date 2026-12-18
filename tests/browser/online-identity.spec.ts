import { type Page } from '@playwright/test';
import { animalNames, colorNames } from '../../src/online/identity';
import { expect, test } from './online';

const field = (page: Page) => page.getByRole('textbox', { name: '玩家 ID' });
const color = (page: Page, name: string) => page.getByRole('group', { name: '顏色' }).getByRole('button', { name, exact: true });
const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

async function openRoom(page: Page, name: string) {
  await page.goto('/room.html');
  await field(page).fill(name);
  await page.getByRole('textbox', { name: '房名' }).fill('測試房');
  await page.getByRole('button', { name: '建立房間' }).click();
  await expect(page.getByRole('heading', { name: '測試房' })).toBeVisible();
}
async function enter(page: Page, name: string) {
  await page.goto('/room.html');
  await field(page).fill(name);
  await page.getByRole('button', { name: '重整大廳' }).click();
  await rooms(page).getByRole('button', { name: '加入' }).click();
  await expect(page.getByRole('heading', { name: '測試房' })).toBeVisible();
}

test('第一次進入是隨機動物名，之後沿用上次的 ID 與顏色', async ({ player }) => {
  const page = await player();
  await page.goto('/room.html');
  expect(animalNames).toContain(await field(page).inputValue());
  await field(page).fill('阿星');
  await color(page, '金粉紫').click();
  await page.reload();
  await expect(field(page)).toHaveValue('阿星');
  await expect(color(page, '金粉紫')).toHaveAttribute('aria-pressed', 'true');
});

test('輸入法選字期間不截斷，選字完成後才依全形 2、半形 1 限制在 16', async ({ player }) => {
  const page = await player();
  await page.goto('/room.html');
  const client = await page.context().newCDPSession(page);
  await field(page).fill('');
  await field(page).focus();
  const long = 'ab' + '小熊'.repeat(8);
  await client.send('Input.imeSetComposition', { text: long, selectionStart: long.length, selectionEnd: long.length });
  await expect(field(page)).toHaveValue(long);
  await client.send('Input.insertText', { text: long });
  await expect(field(page)).toHaveValue('ab' + '小熊'.repeat(3) + '小');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('starshore-online-profile')!).name))
    .toBe('ab' + '小熊'.repeat(3) + '小');
});

test('12 種顏色都能選；別人選走的顏色畫上禁止符號，對方離開後可再選', async ({ player }) => {
  const host = await player(), guest = await player();
  await host.goto('/room.html');
  await expect(host.getByRole('group', { name: '顏色' }).getByRole('button')).toHaveCount(12);
  for (const name of colorNames) {
    await color(host, name).click();
    await expect(color(host, name)).toHaveAttribute('aria-pressed', 'true');
  }
  await color(host, '金棕').click();
  await host.getByRole('textbox', { name: '房名' }).fill('測試房');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '測試房' })).toBeVisible();

  await enter(guest, '小狐');
  // 房主佔了金棕；訪客不能選，也沒被分到同色。
  await expect(color(guest, '金棕')).toBeDisabled();
  await expect(color(guest, '金棕')).toHaveClass(/banned/);
  await color(guest, '紅').click();
  await expect(color(host, '紅')).toBeDisabled();
  await expect(color(host, '紅')).toHaveClass(/banned/);
  await expect(color(host, '藍')).toBeEnabled();
  await guest.getByRole('button', { name: '退出房間' }).click();
  await expect(color(host, '紅')).toBeEnabled();
});

test('進房時想要的顏色被選走，會改拿沒人用的顏色', async ({ player }) => {
  const host = await player(), guest = await player();
  await host.goto('/room.html');
  await color(host, '紫').click();
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('button', { name: '退出房間' })).toBeVisible();
  await guest.goto('/room.html');
  await color(guest, '紫').click();
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(members(guest)).toHaveCount(2);
  await expect(color(guest, '紫')).toBeDisabled();
  await expect(guest.getByRole('group', { name: '顏色' }).locator('[aria-pressed=true]')).toHaveCount(1);
  await expect(color(guest, '紫')).toHaveAttribute('aria-pressed', 'false');
});

test('同名玩家依進房順序加 2P，最前面的不加；改名後所有人立即更新', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '小熊');
  await enter(guest, '小熊');
  await expect(members(host)).toHaveText([/^小熊.*房主.*未準備$/, /^小熊.*2P.*未準備$/]);
  await expect(members(guest)).toHaveText([/^小熊.*房主.*未準備$/, /^小熊.*2P.*未準備$/]);

  await field(guest).fill('小狐');
  await expect(members(host)).toHaveText([/^小熊.*房主.*未準備$/, /^小狐.*未準備$/]);
  await expect(members(guest)).toHaveText([/^小熊.*房主.*未準備$/, /^小狐.*未準備$/]);
  await field(host).fill('大熊');
  await expect(members(guest)).toHaveText([/^大熊.*房主.*未準備$/, /^小狐.*未準備$/]);
});

test('在輸入框打字時，按鍵不會傳給輸入框以外的快捷鍵', async ({ player }) => {
  const page = await player();
  await page.goto('/room.html');
  await page.evaluate(() => {
    const keys: string[] = [];
    (window as unknown as { keys: string[] }).keys = keys;
    for (const target of [document, window, document.body]) target.addEventListener('keydown', e => keys.push((e as KeyboardEvent).key));
  });
  await field(page).focus();
  await page.keyboard.type('xyz');
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => (window as unknown as { keys: string[] }).keys)).toEqual([]);
  await page.locator('h1').click();
  await page.keyboard.press('q');
  expect(await page.evaluate(() => (window as unknown as { keys: string[] }).keys.length)).toBeGreaterThan(0);
});
