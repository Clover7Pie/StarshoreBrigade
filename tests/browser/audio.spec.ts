import { expect, type Page, test as base } from '@playwright/test';
import { createServer } from 'vite';
import type { Harness } from './audio-harness';

const test = base.extend<object, { site: string }>({
  site: [async ({}, use) => {
    const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
    await server.listen();
    try { await use(server.resolvedUrls!.local[0]! + 'tests/browser/audio.html'); } finally { await server.close(); }
  }, { scope: 'worker' }],
});

declare const harness: Harness;
const status = (page: Page) => page.evaluate(() => harness.audio.status());
const peak = (page: Page) => page.evaluate(() => harness.peak());
const background = (page: Page, hidden: boolean) => page.evaluate(hidden => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hidden ? 'hidden' : 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

test('點擊後才啟動、背景暫停、靜音並記住', async ({ page, site }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(site);
  await page.waitForFunction(() => 'harness' in window);
  expect(await status(page)).toMatchObject({ context: null, music: null, wanted: 'music-port' });
  expect(await page.evaluate(() => harness.loads())).toBe(0);

  await page.getByRole('button', { name: '開始' }).click();
  await expect.poll(() => status(page)).toMatchObject({ context: 'running', music: 'music-port' });
  await expect.poll(() => peak(page)).toBeGreaterThan(.05);

  await background(page, true);
  await expect.poll(async () => (await status(page)).context).toBe('suspended');
  const stopped = (await status(page)).time;
  await page.waitForTimeout(300);
  expect((await status(page)).time).toBe(stopped);
  await background(page, false);
  await expect.poll(async () => (await status(page)).context).toBe('running');
  await expect.poll(async () => (await status(page)).time).toBeGreaterThan(stopped);

  await page.evaluate(() => harness.audio.toggleMute());
  await expect.poll(() => peak(page)).toBe(0);
  await page.evaluate(() => harness.audio.play('button'));
  expect((await status(page)).effects).toBe(0);
  await page.reload();
  await page.waitForFunction(() => 'harness' in window);
  expect(await page.evaluate(() => harness.audio.settings.muted)).toBe(true);
  await page.getByRole('button', { name: '開始' }).click();
  await expect.poll(async () => (await status(page)).music).toBe('music-port');
  await page.waitForTimeout(300);
  expect(await peak(page)).toBe(0);
  await page.evaluate(() => harness.audio.toggleMute());
  await expect.poll(() => peak(page)).toBeGreaterThan(.05);
  expect(errors).toEqual([]);
});
