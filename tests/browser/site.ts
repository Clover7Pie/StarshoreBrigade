import { test as base } from '@playwright/test';
import { preview } from 'vite';

// 直接提供已建置的 dist，避免重用開發站，或在 Windows 留下 npm 子程序。
export const test = base.extend({
  // 帶大廳網址建置的 dist 會有連線入口；任何用 dist 的測試都不該連到正式大廳。
  page: async ({ page }, use) => {
    await page.route(/workers\.dev/, (route) => route.abort());
    await use(page);
  },
  baseURL: async ({}, use) => {
    const server = await preview({
      configFile: false,
      preview: { host: '127.0.0.1', port: 0 },
    });
    try {
      const url = server.resolvedUrls?.local[0];
      if (!url) throw Error('無法取得測試站網址');
      await use(url);
    } finally {
      await server.close();
    }
  },
});
