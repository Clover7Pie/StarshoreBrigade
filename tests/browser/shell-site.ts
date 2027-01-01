import { type Page, test as base } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { whole } from './player';

// 每個測試程序自己建置一份遊戲（約 1 秒），用完刪掉，不依賴 dist/ 裡現有的內容。
export const test = base.extend<{ errors: string[] }, { site: string }>({
  // Windows 本機用顯示卡畫；雲端沒有顯示卡，用內建的軟體繪圖。測試都不依賴畫面速度。
  // 本機設 SOFT=1 就改用軟體畫，估計雲端要多久。
  launchOptions: [async ({ launchOptions }, use) => use(process.platform === 'win32'
    ? { ...launchOptions, args: [...launchOptions.args ?? [], ...process.env.SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']] } : launchOptions), { scope: 'worker' }],
  site: [async ({}, use) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-game-'));
    await build({ logLevel: 'error', build: { outDir } });
    const server = await preview({ configFile: false, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } });
    try { await use(server.resolvedUrls!.local[0]! + '?debug'); } finally {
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

/** 已經打完教學戰的玩家：「繼續冒險」直接到港口。要在 `goto` 之前呼叫，已有存檔就不動。全新存檔的流程在 tutorial-first.spec.ts。 */
export const settled = (page: Page) => page.addInitScript(text => {
  const key = 'starshore.hunt.port.26';
  if (location.protocol !== 'about:' && !localStorage.getItem(key)) localStorage.setItem(key, text);
}, whole({ team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'] }));

interface Stats { textures: number; geometries: number; time: number; paused: boolean }
export const stats = (page: Page) => page.evaluate(() => (window as unknown as { starshore: { stage: { stats(): Stats } } }).starshore.stage.stats());
