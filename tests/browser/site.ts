import { test as base } from '@playwright/test';
import { preview } from 'vite';

// 直接提供已建置的 dist，避免重用開發站，或在 Windows 留下 npm 子程序。
export const test = base.extend({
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
