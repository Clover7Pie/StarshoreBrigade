import type { Page } from '@playwright/test';
import { arrived, expect, stats, test } from './puppet-site';

type Viewer = {
  boss: {
    boss: { player: { now: number; action: string; sway: number }; shading: boolean; where(mark: string): { x: number; y: number; z: number }; root: { children: { material: { visible: boolean }[] }[] };
      play(id: string, options?: object): void; advance(ms: number): void; form(to: number, ms?: number): void; dispose(): void };
    heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void;
  };
  starshore: { stage: { quality: string }; nav: { back(): void }; rebuild(): Promise<{ textures: number; geometries: number }> };
};
const view = <T, A>(page: Page, run: (window: Viewer, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
const open = async (page: Page, site: string, more = '&t=0') => { await page.goto(site.replace('puppet=chidori', 'boss=crab') + more); await arrived(page, 'bosses'); };

let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); page.on('pageerror', error => noise.push(error.message)); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

test('網址直接打開首領檢視頁，可以換動作、換階段、逐格看', async ({ page, site }) => {
  await open(page, site, '&act=claws&form=2&t=1000');
  const clock = page.locator('.boss-viewer output');
  await expect(clock).toHaveText('1.00 秒');
  await expect(page.getByRole('button', { name: '3 巨浪' })).toHaveAttribute('aria-pressed', 'true');
  expect(await view(page, w => w.boss.heard.map(([, moment]) => moment))).toEqual(['launch']);
  await page.getByRole('button', { name: '下一格' }).click();
  await expect(clock).toHaveText('1.05 秒');
  expect(await view(page, w => w.boss.heard)).toEqual([['claws', 'launch', expect.any(Number)], ['claws', 'hit', expect.closeTo(1020, 3)]]);
  await page.getByRole('button', { name: '上一格' }).click();
  await expect(clock).toHaveText('1.00 秒');
  await page.getByRole('button', { name: '牌陣被震碎' }).click();
  await expect.poll(() => view(page, w => w.boss.boss.player.action)).toBe('broken');
  await page.getByRole('button', { name: '播放', exact: true }).click();
  await expect.poll(() => view(page, w => w.boss.heard.map(([, moment]) => moment)), { timeout: 15_000 }).toContain('land');
});

test('四個階段畫的零件都不同；同一格每次都一樣', async ({ page, site }) => {
  await open(page, site, '&t=0&alone');
  const picture = (form: number) => page.evaluate(form => {
    const w = window as any;
    w.boss.change('form', String(form)); w.boss.seek(500);
    const spots = w.boss.boss.root.children[0].geometry.attributes, shown = [...spots.cover.array as Float32Array].filter(k => k > 0).length;
    return { shown, at: JSON.stringify([...spots.position.array as Float32Array].filter((_, i) => spots.cover.array[Math.floor(i / 3)] > 0).map(v => Math.round(v * 10))) };
  }, form);
  const all = [];
  for (const form of [0, 1, 2, 3]) all.push(await picture(form));
  expect(new Set(all.map(({ shown }) => shown)).size).toBe(4);
  expect(await picture(2)).toEqual(all[2]);
});

test('網址的階段亂填也打得開', async ({ page, site }) => {
  await open(page, site, '&form=1.5&t=0');
  await expect(page.locator('.boss-viewer [data-kind=form] [aria-pressed=true]')).toHaveText(/^2 /);
  await open(page, site, '&form=abc&t=0');
  await expect(page.locator('.boss-viewer [data-kind=form] [aria-pressed=true]')).toHaveText(/^1 /);
});

test('播放可以指定總長度，打中的時刻、位置都正確，換階段可以慢慢換', async ({ page, site }) => {
  await open(page, site);
  const { heard, spot, still } = await view(page, w => {
    const { boss } = w.boss, heard: [string, number][] = [], from = boss.player.now;
    let spot = { x: 0, y: 0 };
    const still = boss.where('clash');
    boss.play('claws', { ms: 1150, on: (moment: string, ms: number) => { heard.push([moment, ms - from]); if (moment === 'hit') spot = boss.where('clash'); } });
    boss.form(3, 400);
    for (let i = 0; i < 90; i++) boss.advance(16);
    return { heard, spot: { x: spot.x, y: spot.y }, still: { x: still.x, y: still.y } };
  });
  expect(heard.map(([moment]) => moment)).toEqual(['launch', 'hit', 'recover', 'end']);
  // 停頓 0.13 秒也一起縮放：命中在整段的同一個比例
  expect(heard[1]![1] / heard[3]![1]).toBeCloseTo(1.02 / (2.3 + .13 * .96), 1);
  expect(heard[3]![1]).toBeCloseTo(1150, 3);
  expect(spot.x).toBeLessThan(still.x - .4);
  expect(spot.y).toBeGreaterThan(.8);
});

test('減少動態時晃動減輕，低畫質時不畫身上的影子', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, site);
  expect(await view(page, w => w.boss.boss.player.sway)).toBeCloseTo(.35);
  const seen = (quality: string) => view(page, (w, quality) => { w.starshore.stage.quality = quality; w.boss.seek(50); return [w.boss.boss.shading, w.boss.boss.root.children[0]!.material.filter(({ visible }) => visible).length] as const; }, quality);
  expect(await seen('high')).toEqual([true, 3]);
  expect(await seen('low')).toEqual([false, 1]);
});

test('離開畫面就釋放，重進不會越用越多', async ({ page, site }) => {
  await open(page, site);
  await view(page, w => { for (const act of ['enter', 'broken', 'idle']) w.boss.change('act', act); w.boss.change('form', '3'); w.boss.change('form', '0'); });
  const count = async () => { const { textures, geometries } = await stats(page); return { textures, geometries }; };
  await view(page, w => w.starshore.rebuild());
  await arrived(page, 'bosses');
  await expect.poll(async () => (await count()).geometries).toBeGreaterThan(10);
  const first = await count(), empty = await view(page, w => w.starshore.rebuild());
  await arrived(page, 'bosses');
  await expect.poll(count).toEqual(first);
  await view(page, w => { w.starshore.nav.back(); });
  await arrived(page, 'title');
  expect(await page.evaluate(() => 'boss' in window)).toBe(false);
  expect(await view(page, w => w.starshore.rebuild())).toMatchObject({ textures: empty.textures, geometries: empty.geometries });
});

test('場景還在、只收掉首領時，立牌也會一起撤下', async ({ page, site }) => {
  await open(page, site);
  const [before, after] = await page.evaluate(() => { const w = window as any, { standees } = w.starshore.stage, { standee, boss } = w.boss, has = () => standees.has(standee) as boolean, first = has(); boss.dispose(); return [first, has()]; });
  expect([before, after]).toEqual([true, false]);
});

test('一般建置沒有首領檢視頁', async () => {
  const { build } = await import('vite'), { mkdtemp, readdir, readFile, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const text = async (viewer: boolean) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-boss-plain-')), names = ['STARSHORE_GAME', 'VITE_PUPPET_VIEWER'] as const, before = names.map(name => process.env[name]);
    process.env.STARSHORE_GAME = '1';
    if (viewer) process.env.VITE_PUPPET_VIEWER = '1'; else delete process.env.VITE_PUPPET_VIEWER;
    try {
      await build({ logLevel: 'error', build: { outDir } });
      return (await Promise.all((await readdir(outDir, { recursive: true })).filter(file => /\.(js|css|html)$/.test(file)).map(file => readFile(join(outDir, file), 'utf8')))).join('\n');
    } finally {
      names.forEach((name, i) => { if (before[i] === undefined) delete process.env[name]; else process.env[name] = before[i]; });
      await rm(outDir, { recursive: true, force: true });
    }
  };
  const marks = /首領檢視|boss-viewer/;
  expect(await text(true)).toMatch(marks);
  expect(await text(false)).not.toMatch(marks);
});
