import type { Page } from '@playwright/test';
import { arrived, expect, stats, test } from './cutin-site';
import { test as plain } from './shell-site';

interface Shot { playing: boolean; ready: boolean; seconds: number; root: { visible: boolean; parent: unknown }; sword: { id: string }; who: { id: string }; skip(): void }
type Viewer = { cutin: { now: Shot | null; endings: string[]; seek(ms: number): void; replay(): void; change(id: string, sword: string): Promise<void> }; starshore: { nav: { open(id: string): void; back(): void } } };
const view = <T, A>(page: Page, run: (window: Viewer, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
const open = async (page: Page, url: string) => { await page.goto(url); await arrived(page, 'portrait'); await expect.poll(() => view(page, ({ cutin }) => cutin.now !== null)).toBe(true); };
/** 換畫面的黑幕要先退完，讀到的顏色才準。 */
const settled = async (page: Page, url: string) => { await open(page, url); await page.waitForTimeout(700); };
const endings = (page: Page) => view(page, ({ cutin }) => [...cutin.endings]);
/** 停在某一刻，等畫面真的畫出來，讀回整張圖的一小塊平均色（畫面比例座標）。 */
const colors = async (page: Page, ms: number, spots: readonly (readonly [number, number])[]) => {
  await view(page, ({ cutin }, ms) => cutin.seek(ms), ms);
  return still(page, spots);
};
/** 同上，但不動特寫，照現在的樣子讀。 */
const still = async (page: Page, spots: readonly (readonly [number, number])[]) => {
  await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))));
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([png, spots]) => {
    const image = new Image(); image.src = 'data:image/png;base64,' + png; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
    const ink = canvas.getContext('2d')!; ink.drawImage(image, 0, 0);
    return spots.map(([x, y]) => { const { data } = ink.getImageData(Math.round(x * image.width) - 6, Math.round(y * image.height) - 6, 12, 12), sum = [0, 0, 0]; for (let i = 0; i < data.length; i += 4) for (const c of [0, 1, 2]) sum[c]! += data[i + c]! / 144; return sum.map(Math.round); });
  }, [png, spots] as const);
};

let noise: string[];
// 要看特寫每一刻的顏色，每格都畫，只減少像素。
test.use({ thrifty: 'small' });
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

test('自己播完，只結束一次，播完就不再蓋住戰場', async ({ page, site }) => {
  await open(page, site + 'chidori');
  await expect.poll(() => endings(page), { timeout: 15_000 }).toEqual(['done']);
  await page.waitForTimeout(300);
  expect(await endings(page)).toEqual(['done']);
  expect(await view(page, ({ cutin }) => cutin.now!.playing)).toBe(false);
});

test('點一下畫面就跳過', async ({ page, site }) => {
  await open(page, site + 'homura&bare&t=700');
  await page.mouse.click(300, 200);
  await expect.poll(() => endings(page)).toEqual(['skipped']);
  await page.mouse.click(300, 200);
  expect(await endings(page)).toEqual(['skipped']);
});

test('還沒叫用就先送進顯示卡，送完藏起來', async ({ page, site }) => {
  await open(page, site + 'chidori&bare&t=0');
  await view(page, ({ cutin }) => cutin.now!.skip());
  await expect.poll(() => view(page, ({ cutin }) => [cutin.now!.ready, cutin.now!.root.visible]), { timeout: 15_000 }).toEqual([true, false]);
});

test('還沒準備好就跳過，技能名稱不會留在戰場上', async ({ page, site }) => {
  await settled(page, site + 'chidori&bare&t=900');
  // 編譯一直沒做完（或失敗）的情形。
  await view(page, ({ starshore }) => { (starshore as unknown as { stage: { renderer: { compileAsync: unknown } } }).stage.renderer.compileAsync = () => new Promise(() => {}); });
  await view(page, async ({ cutin }) => cutin.change('chidori', 'crab'));
  // 技能名稱經過的一整排。
  const row = Array.from({ length: 40 }, (_, i) => [.03 + i * .01, .22] as const);
  const shown = await colors(page, 900, row);
  await view(page, ({ cutin }) => cutin.now!.skip());
  expect(await view(page, ({ cutin }) => [cutin.now!.ready, cutin.now!.playing])).toEqual([false, false]);
  const after = await still(page, row);
  await view(page, ({ cutin }) => { cutin.now!.root.visible = false; });
  const empty = await still(page, row);
  expect(shown).not.toEqual(empty);
  expect(after.map((rgb, i) => Math.max(...rgb.map((c, k) => Math.abs(c - empty[i]![k]!)))).filter(gap => gap > 40)).toEqual([]);
});

test('亮劍時蓋滿畫面，換劍後劍身換顏色', async ({ page, site }) => {
  await settled(page, site + 'homura&bare&t=1070');
  // 劍身中段。
  const blade: [number, number][] = [[.3, .33]];
  const [basic] = await colors(page, 1070, blade);
  await view(page, async ({ cutin }) => cutin.change('homura', 'lava'));
  const [lava] = await colors(page, 1070, blade);
  expect(await view(page, ({ cutin }) => cutin.now!.sword.id)).toBe('lava');
  expect(basic![2]! - basic![0]!, '星岸旅劍是青色').toBeGreaterThan(30);
  expect(lava![0]! - lava![2]!, '熔岩劍是暗紅').toBeGreaterThan(10);
});

test('蓄力是暗的，出手才亮', async ({ page, site }) => {
  await settled(page, site + 'homura&bare&t=250');
  const side: [number, number][] = [[.95, .5]], light = (rgb: number[]) => rgb.reduce((a, b) => a + b, 0) / 3;
  const dark = await colors(page, 250, side), bright = await colors(page, 1000, side);
  expect(light(dark[0]!)).toBeLessThan(80);
  expect(light(bright[0]!)).toBeGreaterThan(light(dark[0]!) + 25);
});

test('減少動態：靜態定格，前後兩刻一模一樣', async ({ page, site }) => {
  await settled(page, site + 'chidori&bare&calm&t=200');
  expect(await view(page, ({ cutin }) => cutin.now!.seconds)).toBeCloseTo(.6);
  const spots: [number, number][] = [[.1, .1], [.3, .7], [.6, .3], [.9, .5]];
  expect(await colors(page, 200, spots)).toEqual(await colors(page, 450, spots));
});

test('來回換人換劍，貼圖和網格不會越積越多', async ({ page, site }) => {
  await open(page, site + 'chidori&bare&t=900');
  const round = async () => {
    for (const [who, sword] of [['homura', 'crab'], ['chidori', 'silk'], ['chidori', 'basic']] as const) { await view(page, async ({ cutin }, [who, sword]) => cutin.change(who, sword), [who, sword] as const); await colors(page, 900, []); }
    return stats(page);
  };
  const first = await round(), second = await round();
  expect(second.geometries).toBe(first.geometries); expect(second.textures).toBeLessThanOrEqual(first.textures);
});

plain('一般建置打不開檢視入口', async ({ page, site }) => {
  await page.goto(site + '&cutin=chidori'); await arrived(page, 'title');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [document.documentElement.dataset.screen, 'cutin' in window])).toEqual(['title', false]);
});
