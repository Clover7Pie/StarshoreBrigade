import { expect } from '@playwright/test';
import { test } from './site';

// 公開建置在第 2 段完成前不能出現連線入口。
test('公開版的星岸港公會沒有連線共鬥入口', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '討伐委託' })).toBeVisible();
  await expect(page.getByRole('button', { name: '連線共鬥' })).toHaveCount(0);
  const body = await (await page.request.get('/room.html')).text();
  expect(body).not.toContain('建立房間');
});
