// 離線單檔版也有連線入口，行為與網站版一致。這裡用本機模擬的大廳與配對重新打包離線檔，不連外部網路。
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Page } from '@playwright/test';
import { expect, test } from './online';

test.use({ reducedMotion: 'reduce' });

const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
const field = (page: Page) => page.frameLocator('#battle iframe');
const rooms = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

let directory = '';
let offlineUrl = '';
test.beforeAll(async ({ site }) => {
  directory = mkdtempSync(join(tmpdir(), 'starshore-offline-'));
  const file = join(directory, 'offline.html');
  execFileSync(process.execPath, ['scripts/build-offline.mjs'], {
    env: { ...process.env, VITE_LOBBY_URL: new URL('api/rooms', site.url).href, VITE_SIGNAL_PORT: String(site.signal), OFFLINE_OUT: file },
    stdio: 'pipe',
  });
  offlineUrl = pathToFileURL(file).href;
});
test.afterAll(() => { if (directory) rmSync(directory, { recursive: true, force: true }); });

async function enterRoom(page: Page) {
  await page.goto(offlineUrl);
  await page.getByRole('button', { name: '連線共鬥' }).click();
  await expect(page.getByRole('heading', { name: '連線共鬥' })).toBeVisible();
}

test('離線檔的港口有連線共鬥入口，進去後提示重連憑證只在同一個檔案位置有效，也能回到港口', async ({ player }) => {
  const page = await player();
  await enterRoom(page);
  await expect(page.locator('#offlineNote')).toBeVisible();
  await expect(page.locator('#offlineNote')).toContainText('同一個檔案位置');
  await page.getByRole('link', { name: '返回星岸港' }).click();
  await expect(page.getByRole('button', { name: '連線共鬥' })).toBeVisible();
});

test('兩個瀏覽器用離線檔建房、加入、準備，進入同一場戰鬥且戰況一致', async ({ player }) => {
  test.setTimeout(120_000);
  const host = await player(), guest = await player();
  await enterRoom(host);
  await host.getByRole('textbox', { name: '玩家 ID' }).fill('房主');
  await host.getByRole('textbox', { name: '房名' }).fill('離線房');
  await host.getByRole('combobox', { name: '人數上限' }).selectOption('2');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByRole('heading', { name: '離線房' })).toBeVisible();
  await enterRoom(guest);
  await guest.getByRole('textbox', { name: '玩家 ID' }).fill('客人');
  await guest.getByRole('button', { name: '重整大廳' }).click();
  await rooms(guest).getByRole('button', { name: '加入' }).click();
  await expect(members(host)).toHaveCount(2);
  await host.getByRole('button', { name: '準備開始' }).click();
  await guest.getByRole('button', { name: '準備開始' }).click();
  await expect(field(host).locator('#lane0 .palm')).not.toHaveClass(/locked/, { timeout: 30_000 });
  await expect(field(guest).locator('#lane1 .palm')).not.toHaveClass(/locked/, { timeout: 30_000 });
  const lanes = (page: Page) => page.frameLocator('#battle iframe').locator('.lane').evaluateAll(rows => rows
    .sort((a, b) => a.id.localeCompare(b.id)) // 每個人的畫面都是自己排第一列，照席位比對。
    .map(row => [...row.querySelectorAll<HTMLElement>('.card')].map(card => card.dataset.c).join('')).join('|'));
  expect(await lanes(guest)).toBe(await lanes(host));
});
