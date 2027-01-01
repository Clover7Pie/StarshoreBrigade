import { defineConfig } from '@playwright/test';
import { soft } from './tests/browser/drawing';

export default defineConfig({
  testDir: './tests/browser',
  reporter: 'list',
  forbidOnly: true,
  // 沒有顯示卡的機器（雲端）進一次戰場要十幾秒，等久一點；測試自己訂的時限照用。
  timeout: soft ? 120_000 : 30_000,
  expect: { timeout: soft ? 15_000 : 5_000 },
  use: { browserName: 'chromium' },
  projects: [
    { name: '桌面滑鼠', use: { viewport: { width: 1280, height: 720 } } },
    {
      name: '橫向觸控模擬',
      use: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
    },
  ],
});
