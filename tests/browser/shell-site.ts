import { type Page, test as base } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';

// 正式的 dist/ 不含新版入口，所以每個測試程序自己建置一份（約 1 秒），用完刪掉。
export const test = base.extend<{ errors: string[] }, { site: string }>({
  // Windows 本機用顯示卡畫；雲端沒有顯示卡，用內建的軟體繪圖。測試都不依賴畫面速度。
  launchOptions: [async ({ launchOptions }, use) => use(process.platform === 'win32'
    ? { ...launchOptions, args: [...launchOptions.args ?? [], '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } : launchOptions), { scope: 'worker' }],
  site: [async ({}, use) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-game-')), before = process.env.STARSHORE_GAME;
    process.env.STARSHORE_GAME = '1';
    try { await build({ logLevel: 'error', build: { outDir } }); } finally {
      if (before === undefined) delete process.env.STARSHORE_GAME; else process.env.STARSHORE_GAME = before;
    }
    const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
    try { await use(server.resolvedUrls!.local[0]! + 'game.html?debug'); } finally {
      await server.close();
      await rm(outDir, { recursive: true, force: true });
    }
  }, { scope: 'worker', timeout: 60_000 }],
  /** 頁面上沒接住的錯誤，測試結束時必須是空的。 */
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await use(errors);
    base.expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect } from '@playwright/test';

/** 等到某個畫面進場完成、可以操作。 */
export const arrived = (page: Page, id: string) => page.waitForFunction(id => document.documentElement.dataset.screen === id, id, { timeout: 25_000 });

/** 已經打完教學戰的玩家：「開始冒險」直接到港口。要在 `goto` 之前呼叫，已有存檔就不動。全新存檔的流程在 tutorial-first.spec.ts。 */
export const settled = (page: Page) => page.addInitScript(() => {
  const key = 'starshore.hunt.port.26';
  if (location.protocol !== 'about:' && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 26, team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'] }));
});

interface Stats { textures: number; geometries: number; time: number; paused: boolean }
export const stats = (page: Page) => page.evaluate(() => (window as unknown as { starshore: { stage: { stats(): Stats } } }).starshore.stage.stats());
