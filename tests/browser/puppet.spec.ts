import type { Page } from '@playwright/test';
import { arrived, expect, stats, test } from './puppet-site';

type Viewer = {
  puppet: {
    puppet: { wearing: string; holding: string; travel: number; sway: number; shading: boolean; player: { now: number; action: string; reset(): void; to(ms: number): void; posture(): { grip: [number, number]; handN: { at: [number, number] }; bones(): Record<string, [number, number]> } };
      play(id: string, options?: object): void; advance(ms: number): void; edge(ago?: number): { from: [number, number]; tip: [number, number] }; root: { children: { visible: boolean; renderOrder: number; material: { uniforms: Record<string, { value: number }> } }[] } };
    standee: { at: { x: number }; place(x: number): unknown };
    change(kind: string, value: string): Promise<void>; seek(ms: number): void; playing: boolean;
  };
  starshore: { stage: { frames: number[]; quality: string }; nav: { back(): void; open(id: string): void }; rebuild(): Promise<{ textures: number; geometries: number }> };
};
const view = <T, A>(page: Page, run: (window: Viewer, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);

let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

test('網址直接打開角色檢視頁，可以換衣服、劍、動作和逐格看', async ({ page, site }) => {
  await page.goto(site + '&act=slash&t=100');
  await arrived(page, 'puppet');
  const clock = page.locator('.puppet-viewer output');
  await expect(clock).toHaveText('0.10 秒');
  await page.getByRole('button', { name: '下一格' }).click();
  await expect(clock).toHaveText('0.15 秒');
  await page.getByRole('button', { name: '上一格' }).click();
  await expect(clock).toHaveText('0.10 秒');
  await page.getByRole('button', { name: 'night' }).click();
  await page.getByRole('button', { name: 'eclipse' }).click();
  await expect.poll(() => view(page, w => `${w.puppet.puppet.wearing} ${w.puppet.puppet.holding}`)).toBe('night eclipse');
  await page.getByRole('button', { name: '連續出招' }).click();
  await page.getByRole('button', { name: '播放' }).click();
  await expect.poll(() => view(page, w => w.puppet.puppet.travel)).toBeGreaterThan(1.5);
});

test('同時換衣服和劍，兩個都會換上；翻面後往面對的方向移動', async ({ page, site }) => {
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  const [wearing, x, travel] = await view(page, async w => {
    await Promise.all([w.puppet.change('outfit', 'night'), w.puppet.change('sword', 'eclipse')]);
    document.querySelector<HTMLElement>('[data-do=turn]')!.click();
    await w.puppet.change('act', 'dash');
    const from = w.puppet.standee.at.x;
    w.puppet.seek(300);
    return [`${w.puppet.puppet.wearing} ${w.puppet.puppet.holding}`, w.puppet.standee.at.x - from, w.puppet.puppet.travel] as const;
  });
  expect(wearing).toBe('night eclipse');
  expect(travel).toBeGreaterThan(.3);
  expect(x).toBeCloseTo(-travel, 3);
});

test('換衣服和劍不影響姿勢與握點', async ({ page, site }) => {
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  const seen = await view(page, async w => {
    const all: string[] = [];
    for (const outfit of ['courier', 'night']) for (const sword of ['basic', 'crab', 'eclipse']) {
      await w.puppet.change('outfit', outfit); await w.puppet.change('sword', sword); await w.puppet.change('act', 'chop');
      const { player } = w.puppet.puppet;
      all.push([40, 97, 250].map(ms => { w.puppet.seek(ms); const p = player.posture(); return JSON.stringify([p.bones(), p.grip, Math.hypot(p.grip[0] - p.handN.at[0], p.grip[1] - p.handN.at[1]).toFixed(4)]); }).join());
    }
    return all;
  });
  expect(seen).toHaveLength(6);
  expect(new Set(seen).size).toBe(1);
});

test('在場景裡移動時，踩地的腳固定在同一點，揮中時劍在身體前面', async ({ page, site }) => {
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  const result = await view(page, w => {
    const { puppet } = w.puppet, hits: [number, number][] = [], spots: number[] = [];
    puppet.player.reset();
    const scale = 2.4 / 1316;
    puppet.play('dash', { move: 2, on: (moment: string) => { if (moment === 'end') puppet.play('slash', { ms: 300, on: (next: string) => { if (next === 'hit') { puppet.advance(0); hits.push(puppet.edge().tip); } } }); } });
    for (let i = 0; i < 70; i++) { puppet.advance(8); if (i > 45) spots.push(puppet.player.posture().bones().footF![0] * scale); }
    return { hits, slide: Math.max(...spots) - Math.min(...spots), travel: puppet.travel };
  });
  expect(result.travel).toBeCloseTo(2, 4);
  expect(result.slide).toBeLessThan(.002);
  expect(result.hits).toHaveLength(1);
  expect(result.hits[0]![0]).toBeGreaterThan(1);
});

test('舉劍過頭時，手臂、手和劍畫在臉後面，其他時候畫在最前面', async ({ page, site }) => {
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  // 臉的順序是 33，前髮是 35；握劍的手臂有袖口內裡、手、袖子、劍、手指五層。
  const seen = await view(page, async w => {
    const all: { front: number; under: number; veil: number[] }[] = [];
    for (const [id, ms] of [['slash', 100], ['slash', 230], ['chop', 20], ['chop', 150], ['heavy', 700], ['heavy', 1000], ['heavy', 1100]] as const) {
      await w.puppet.change('act', id); w.puppet.puppet.player.reset(); w.puppet.puppet.play(id); w.puppet.puppet.advance(ms);
      const shown = w.puppet.puppet.root.children.filter(({ visible, material }) => visible && !material.uniforms.power), arm = shown.filter(({ renderOrder }) => renderOrder > 35 || renderOrder > 31 && renderOrder < 33);
      all.push({ front: shown.filter(({ renderOrder }) => renderOrder > 35).length, under: arm.filter(({ renderOrder }) => renderOrder < 33).length, veil: [...new Set(arm.map(({ material }) => material.uniforms.veil!.value))] });
    }
    return all;
  });
  const front = { front: 5, under: 0, veil: [1] }, under = { front: 0, under: 5, veil: [1] };
  expect(seen).toEqual([front, under, expect.objectContaining({ under: 5 }), front, front, under, front]);
});

test('減少動態時擺動減輕，低畫質時不畫身上的影子', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  expect(await view(page, w => w.puppet.puppet.sway)).toBeCloseTo(.35);
  await view(page, w => { w.starshore.stage.quality = 'high'; w.puppet.seek(50); });
  const drawn = () => view(page, w => [w.puppet.puppet.shading, w.puppet.puppet.root.children.filter(({ visible }) => visible).length] as const), [, full] = await drawn();
  await view(page, w => { w.starshore.stage.quality = 'low'; w.puppet.seek(50); });
  const [shading, light] = await drawn();
  expect(shading).toBe(false);
  expect(light).toBeLessThan(full - 6);
});

test('離開畫面就釋放，重進不會越用越多', async ({ page, site }) => {
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  await view(page, async w => { for (const outfit of ['night', 'courier', 'night']) await w.puppet.change('outfit', outfit); await w.puppet.change('sword', 'crab'); });
  const count = async () => { const { textures, geometries } = await stats(page); return { textures, geometries }; };
  await view(page, w => w.starshore.rebuild());
  await arrived(page, 'puppet');
  await expect.poll(async () => (await count()).geometries).toBeGreaterThan(20);
  const first = await count();
  const empty = await view(page, w => w.starshore.rebuild());
  await arrived(page, 'puppet');
  await expect.poll(count).toEqual(first);
  await view(page, w => { w.starshore.nav.back(); });
  await arrived(page, 'title');
  expect(await page.evaluate(() => 'puppet' in window)).toBe(false);
  const left = await view(page, w => w.starshore.rebuild());
  expect(left).toMatchObject({ textures: empty.textures, geometries: empty.geometries });
});

test('一般建置沒有角色檢視頁', async () => {
  const { build } = await import('vite'), { mkdtemp, readdir, readFile, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const text = async (viewer: boolean, game = true) => {
    const outDir = await mkdtemp(join(tmpdir(), 'starshore-plain-')), before = { game: process.env.STARSHORE_GAME, viewer: process.env.VITE_PUPPET_VIEWER };
    if (game) process.env.STARSHORE_GAME = '1'; else delete process.env.STARSHORE_GAME;
    if (viewer) process.env.VITE_PUPPET_VIEWER = '1'; else delete process.env.VITE_PUPPET_VIEWER;
    try {
      await build({ logLevel: 'error', build: { outDir } });
      return (await Promise.all((await readdir(outDir, { recursive: true })).filter(file => /\.(js|css|html)$/.test(file)).map(file => readFile(join(outDir, file), 'utf8')))).join('\n');
    } finally {
      for (const [name, value] of [['STARSHORE_GAME', before.game], ['VITE_PUPPET_VIEWER', before.viewer]] as const) if (value === undefined) delete process.env[name]; else process.env[name] = value;
      await rm(outDir, { recursive: true, force: true });
    }
  };
  const marks = /角色檢視|puppet-viewer|上一格/;
  expect(await text(true)).toMatch(marks);
  expect(await text(false)).not.toMatch(marks);
  expect(await text(false, false)).not.toMatch(marks);
});
