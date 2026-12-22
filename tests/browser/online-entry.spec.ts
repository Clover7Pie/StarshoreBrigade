import { existsSync } from 'node:fs';
import { expect } from '@playwright/test';
import { test } from './site';

// 連線入口只在建置時提供大廳網址才會出現；dist 有沒有 room.html 就是這個開關。
const hasEntry = existsSync('dist/room.html');

test('沒有設定大廳網址的建置，星岸港公會沒有連線共鬥入口', async ({ page }) => {
  test.skip(hasEntry, 'dist 是帶大廳網址建置的');
  await page.goto('/');
  await expect(page.getByRole('button', { name: '討伐委託' })).toBeVisible();
  await expect(page.getByRole('button', { name: '連線共鬥' })).toHaveCount(0);
  const body = await (await page.request.get('/room.html')).text();
  expect(body).not.toContain('建立房間');
});

test('設定大廳網址的建置，星岸港公會可以進入連線共鬥', async ({ page }) => {
  test.skip(!hasEntry, 'dist 沒有設定大廳網址');
  // 不連正式大廳，回傳空清單即可。
  await page.route(/workers\.dev/, (route) =>
    route.fulfill({ json: { rooms: [], reconnect: [] }, headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: '連線共鬥' }).click();
  await expect(page).toHaveURL(/room\.html/);
  await expect(page.getByText('建立房間').first()).toBeVisible();
});
