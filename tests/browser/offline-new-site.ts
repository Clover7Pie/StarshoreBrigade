import type { Page } from '@playwright/test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, preview } from 'vite';
import { arrived, expect, test as base } from './shell-site';

// 離線測試要能「換版」和「關掉伺服器」，所以每個測試用自己的一份建置和伺服器。
export const test = base.extend<{ app: { url: string; dir: string; stop(): Promise<void> } }, { built: string }>({
  built: [async ({}, use) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-off-')), before = process.env.STARSHORE_GAME;
    process.env.STARSHORE_GAME = '1';
    try { await build({ logLevel: 'error', build: { outDir } }); } finally {
      if (before === undefined) delete process.env.STARSHORE_GAME; else process.env.STARSHORE_GAME = before;
    }
    try { await use(outDir); } finally { await rm(outDir, { recursive: true, force: true }); }
  }, { scope: 'worker', timeout: 60_000 }],
  app: async ({ built }, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'starshore-off-site-'));
    await cp(built, dir, { recursive: true });
    const server = await preview({ configFile: false, build: { outDir: dir }, preview: { host: '127.0.0.1', port: 0 } });
    let open = true;
    const stop = async () => { if (!open) return; open = false; (server.httpServer as { closeAllConnections?(): void }).closeAllConnections?.(); await server.close(); };
    try { await use({ url: server.resolvedUrls!.local[0]! + 'game.html?debug&offline', dir, stop }); } finally {
      await stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
});
export { arrived, expect, settled } from './shell-site';

/** 清單裡的檔案哪些還沒進快取。還沒裝好回傳 null。 */
export const missing = (page: Page) => page.evaluate(async () => {
  const worker = (await navigator.serviceWorker.getRegistration('./game.html'))?.active;
  if (!worker) return null;
  const channel = new MessageChannel();
  const list = await new Promise<{ files: { url: string }[] }>(done => { channel.port1.onmessage = event => done(event.data); worker.postMessage('manifest', [channel.port2]); });
  const keys = new Set((await (await caches.open('starshore-offline-files')).keys()).map(request => request.url));
  return list.files.map(file => new URL(file.url, location.href).href).filter(url => !keys.has(url));
});
export const downloaded = (page: Page) => expect.poll(async () => (await missing(page))?.length, { timeout: 60_000 }).toBe(0);
/** 設定頁說下載好了，表示遊戲自己也知道齊了。 */
export async function ready(page: Page) {
  await downloaded(page);
  await page.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('settings'));
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '離線' }).click();
  await expect(page.locator('.off-state')).toContainText('下載好了');
}
export const go = (page: Page, id: string) => page.evaluate(id => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open(id), id);
