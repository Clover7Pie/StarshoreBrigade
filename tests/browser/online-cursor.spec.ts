import { type Page } from '@playwright/test';
import { expect, test } from './online';

const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');
const cursors = (page: Page) => page.locator('#cursors .cursor');

async function create(page: Page, name: string, color: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('group', { name: '顏色' }).getByRole('button', { name: color, exact: true }).click();
  await page.getByRole('textbox', { name: '房名' }).fill('游標房');
  await page.getByRole('button', { name: '建立房間' }).click();
  await expect(page.getByRole('heading', { name: '游標房' })).toBeVisible();
}
async function enter(page: Page, name: string) {
  await page.goto('/room.html');
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await page.getByRole('button', { name: '重整大廳' }).click();
  await rooms(page).getByRole('button', { name: '加入' }).click();
  await expect(page.getByRole('heading', { name: '游標房' })).toBeVisible();
}
// 滑鼠要先進到頁面內，之後的移動才會產生事件。
const sweep = async (page: Page, x: number, y: number) => {
  await page.mouse.move(x - 5, y - 5);
  await page.mouse.move(x, y);
};

test('一位成員移動滑鼠，另一位看到半透明的游標、ID 與正確的顏色', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊', '金藍');
  await enter(guest, '小狐');
  await sweep(host, 200, 150);
  const cursor = cursors(guest);
  await expect(cursor).toHaveCount(1);
  await expect(cursor).toContainText('小熊');
  await expect(cursor.locator('.arrow')).toHaveClass(/c7/);
  expect(await cursor.evaluate(node => getComputedStyle(node).opacity)).toBe('0.5');
  // 自己的游標不會在自己的畫面重複出現。
  await expect(cursors(host)).toHaveCount(0);
});

test('不同大小的視窗看到一致的相對位置', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊', '紅');
  await enter(guest, '小狐');
  await guest.setViewportSize({ width: 800, height: 600 });
  const size = host.viewportSize()!;
  await sweep(host, size.width * 0.25, size.height * 0.5);
  await expect(async () => {
    const box = await cursors(guest).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeCloseTo(800 * 0.25, 0);
    expect(box!.y).toBeCloseTo(600 * 0.5, 0);
  }).toPass({ timeout: 4000 });
});

test('傳送頻率每秒不超過 15 次，最後的位置一定送到', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊', '紅');
  await enter(guest, '小狐');
  await sweep(host, 100, 100);
  await expect(cursors(guest)).toHaveCount(1);
  const before = Number(await cursors(guest).getAttribute('data-moves'));
  const started = Date.now();
  for (let i = 0; i < 150; i++) {
    await host.mouse.move(100 + i * 3, 100 + i);
    await host.waitForTimeout(6);
  }
  const seconds = (Date.now() - started) / 1000;
  const size = host.viewportSize()!;
  await expect.poll(async () => (await cursors(guest).boundingBox())?.x, { timeout: 3000 })
    .toBeCloseTo((100 + 149 * 3) / size.width * guest.viewportSize()!.width, 0);
  const received = Number(await cursors(guest).getAttribute('data-moves')) - before;
  expect(received).toBeGreaterThan(3);
  expect(received).toBeLessThanOrEqual(Math.ceil(seconds * 15) + 2);
});

test('成員離開時游標消失', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊', '紅');
  await enter(guest, '小狐');
  await sweep(guest, 300, 200);
  await expect(cursors(host)).toHaveCount(1);
  await expect(cursors(host)).toContainText('小狐');
  await guest.getByRole('button', { name: '退出房間' }).click();
  await expect(cursors(host)).toHaveCount(0);
});

test('倒數開始又取消之後，房主的游標仍然送得出去', async ({ player }) => {
  const host = await player(), guest = await player();
  await create(host, '小熊', '紅');
  await enter(guest, '小狐');
  await host.getByRole('button', { name: '準備開始' }).click();
  await guest.getByRole('button', { name: '準備開始' }).click();
  await expect(host.locator('#countdown')).toHaveText('3');
  await guest.getByRole('button', { name: '按下取消準備' }).click();
  await expect(host.locator('#countdown')).toHaveText('');
  await sweep(host, 400, 300);
  await expect(cursors(guest)).toHaveCount(1);
  await sweep(host, 500, 350);
  await expect.poll(async () => Number(await cursors(guest).getAttribute('data-moves'))).toBeGreaterThan(1);
});
