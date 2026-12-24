import { arrived, expect, test } from './shell-site';

test('一般建置沒有直接看劇情的入口，網址加參數也停在標題', async ({ page, site }) => {
  await page.goto(site + '&story=prologue');
  await arrived(page, 'title');
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => [document.documentElement.dataset.screen, document.querySelectorAll('.story').length, 'story' in window])).toEqual(['title', 0, false]);
});
