import { expect as plainExpect, type Page, test as base } from '@playwright/test';
import { serveSite } from './site-build';
import { drawing, patient, patientExpect, patientPage, patientTest, quiet, saveDrawing } from './drawing';
import { whole } from './player';

// 每個測試程序都有自己的伺服器，不依賴 dist/ 裡現有的內容。
export const test = patientTest(base.extend<{ errors: string[]; thrifty: boolean | 'small' }, { site: string }>({
  // 怎麼畫 3D 畫面見 drawing.ts。測試都不依賴畫面速度。
  launchOptions: [async ({ launchOptions }, use) => use(drawing(launchOptions)), { scope: 'worker' }],
  /** 沒有顯示卡時省著畫。真的要讀 3D 畫面顏色的測試設成 false，只看大概顏色的設成 'small'。 */
  thrifty: [true, { option: true }],
  context: async ({ context, thrifty }, use, info) => {
    // 檔案開頭訂的時限在這裡放長，測試裡自己訂的見 patientTest。
    info.setTimeout(patient(info.timeout, 2));
    await (thrifty ? saveDrawing(context, thrifty === 'small' ? 0 : undefined) : quiet(context));
    await use(context);
  },
  page: async ({ page }, use) => use(patientPage(page)),
  site: [async ({}, use) => serveSite('shell', use), { scope: 'worker', timeout: 60_000 }],
  /** 頁面上沒接住的錯誤，測試結束時必須是空的。 */
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await use(errors);
    base.expect(errors).toEqual([]);
  }, { auto: true }],
}));
export const expect = patientExpect(plainExpect);

/** 第一場就用指定的練習戰況。只限開場佈置，測試中途重建畫面的步驟照常執行。 */
export async function practice(page: Page, url: string, change?: object, ready?: (page: Page) => Promise<void>) {
  const initial = change && await page.addInitScript(value => { Object.assign(window, { initialRehearsal: value }); }, change);
  try { await page.goto(url); } finally { await initial?.dispose(); }
  if (ready) await ready(page); else await arrived(page, 'battle');
  if (change) plainExpect(await page.evaluate(() => 'initialRehearsal' in window)).toBe(false);
}

/** 等到某個畫面進場完成、可以操作。 */
export const arrived = (page: Page, id: string) => page.waitForFunction(id => document.documentElement.dataset.screen === id, id, { timeout: 25_000 });

/** 已經打完教學戰的玩家：「繼續冒險」直接到港口。要在 `goto` 之前呼叫，已有存檔就不動。全新存檔的流程在 tutorial-first.spec.ts。 */
export const settled = (page: Page) => page.addInitScript(text => {
  const key = 'starshore.hunt.port.26';
  if (location.protocol !== 'about:' && !localStorage.getItem(key)) localStorage.setItem(key, text);
}, whole({ team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'] }));

interface Stats { textures: number; geometries: number; time: number; paused: boolean }
export const stats = (page: Page) => page.evaluate(() => (window as unknown as { starshore: { stage: { stats(): Stats } } }).starshore.stage.stats());
