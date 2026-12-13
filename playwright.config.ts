import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  reporter: 'list',
  forbidOnly: true,
  use: { browserName: 'chromium' },
  projects: [
    { name: '桌面滑鼠', use: { viewport: { width: 1280, height: 720 } } },
    {
      name: '橫向觸控模擬',
      use: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
    },
  ],
});
