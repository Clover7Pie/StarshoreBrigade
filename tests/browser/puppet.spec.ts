import type { Page } from '@playwright/test';
import { arrived, expect, stats, test } from './puppet-site';

type Viewer = {
  puppet: {
    puppet: { wearing: string; holding: string; travel: number; sway: number; shading: boolean; player: { now: number; action: string; reset(): void; to(ms: number): void; posture(): { grip: [number, number]; handN: { at: [number, number] }; bones(): Record<string, [number, number]> } };
      play(id: string, options?: object): void; advance(ms: number): void; edge(ago?: number): { from: [number, number]; tip: [number, number] }; root: { children: { visible: boolean; renderOrder: number; material: { uniforms: Record<string, { value: number }> } }[] } };
    standee: { at: { x: number; z: number }; place(x: number): unknown };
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

test('換角色後同一套動作直接能演：打鐵時拿鐵鎚和鉗子，沒畫鐵鎚的角色繼續拿劍', async ({ page, site }) => {
  const forging = async (who: string) => {
    await page.goto(site.replace('chidori', who) + '&t=0');
    await arrived(page, 'puppet');
    return view(page, w => {
      const { puppet } = w.puppet as any, hits: [number, number][] = [], front: number[] = [], shown = () => [...puppet.head, ...puppet.outfit.layers, ...puppet.blade.layers].filter(({ mesh, under }: any) => mesh.visible || under?.mesh.visible).map(({ spec, variant }: any) => variant ? `${spec.slot}:${variant}` : spec.slot) as string[];
      w.puppet.playing = false;
      const show = (id: string, ms: number) => { puppet.player.reset(); puppet.play(id); puppet.advance(ms); return shown(); };
      const forge = show('forge', 500), after = show('greet', 420), focus = show('heavy', 500);
      puppet.player.reset(); puppet.play('forge', { on: (moment: string) => { if (moment === 'hit') hits.push(puppet.tip); } });
      for (let t = 0; t < 2400; t += 16) puppet.advance(16);
      // 敲到的時候手臂在最前面，不會躲在臉後面。
      puppet.player.reset(); puppet.play('forge'); puppet.advance(800); front.push(puppet.player.posture().pose.tuck);
      return { forge, after, focus, hits, front };
    });
  };
  const smith = await forging('homura'), other = await forging('chidori');
  expect(smith.forge).toEqual(expect.arrayContaining(['prop:hammer', 'handF:tongs', 'face:focus'])); expect(smith.forge).not.toContain('sword');
  expect(other.forge).toEqual(expect.arrayContaining(['sword', 'handF:fist', 'face:focus'])); expect(other.hits).toEqual([null, null, null]);
  for (const { after, focus } of [smith, other]) { expect(after).toEqual(expect.arrayContaining(['sword', 'handF:palm'])); expect(after).not.toContain('prop:hammer'); expect(focus).toContain('face:focus'); }
  // 工坊要照這個落點放鐵砧：身高 2.4 公尺時往前 0.84、離地 1.04 公尺（說明寫在 art/characters/README.md）。
  expect(smith.hits).toHaveLength(3); expect(smith.front).toEqual([0]);
  for (const [x, y] of smith.hits) { expect(x).toBeCloseTo(.839, 2); expect(y).toBeCloseTo(1.039, 2); }
});

test('騰空時腳下是柔和的影子，越高越淡，落地時慢慢恢復；站著時和原本完全一樣', async ({ page, site }) => {
  await page.goto(site + '&t=0');
  await arrived(page, 'puppet');
  const seen = await view(page, w => {
    const { puppet, standee } = w.puppet, stage = w.starshore.stage as any, gl = stage.renderer.getContext() as WebGL2RenderingContext;
    w.puppet.playing = false; stage.quality = 'high'; stage.hold('test');
    // 停住舞台自己畫，兩次之間只有影子不同。取腳尖前面幾公分的幾列地面平均，那裡只有接觸陰影、沒有投影。
    const rows = [.02, .045, .07, .095], line = () => {
      stage.refresh(); stage.renderer.render(stage.set.body.scene, stage.camera);
      const { width, height } = stage.canvas, Vector = standee.at.constructor as any, at = (x: number, z: number) => { const v = new Vector(standee.at.x + x, .015, standee.at.z + z).project(stage.camera); return [Math.round((v.x + 1) / 2 * width), Math.round((v.y + 1) / 2 * height)] as const; };
      return rows.map(z => {
        const [from, y] = at(-.75, z), [to] = at(.75, z), data = new Uint8Array((to - from) * 4);
        gl.readPixels(from, y, to - from, 1, gl.RGBA, gl.UNSIGNED_BYTE, data);
        // 每 1.5 公分一個值，和畫面大小無關。
        return Array.from({ length: 100 }, (_, i) => { const k = Math.floor(i / 100 * (to - from)) * 4; return data[k]! + data[k + 1]! + data[k + 2]!; });
      }).reduce((all, row) => all.map((value, i) => value + row[i]! / rows.length), Array<number>(100).fill(0));
    };
    /** 這一刻的影子讓地面暗了多少。 */
    const dark = (ms: number) => {
      puppet.player.reset(); puppet.play('win'); puppet.advance(ms);
      const lit = line();
      (standee as any).shade.visible = false;
      const bare = line();
      (standee as any).shade.visible = true;
      return bare.map((value, i) => value - lit[i]!);
    };
    const step = (row: number[]) => Math.max(...row.slice(3).map((value, i) => Math.abs(value - row[i]!))), sum = (row: number[]) => row.reduce((a, b) => a + b, 0) / row.length;
    puppet.player.reset(); puppet.advance(0);
    const now = line(), { userData } = puppet.root as any, { soles } = userData;
    userData.soles = undefined;
    const old = line();
    userData.soles = soles;
    const high = dark(330), land = [380, 390, 400, 410, 420, 430, 440, 450, 460].map(ms => sum(dark(ms)));
    return { stand: Math.max(...now.map((value, i) => Math.abs(value - old[i]!))), step: step(high), most: Math.max(...high), rise: [235, 260, 330].map(ms => sum(dark(ms))), land, full: sum(dark(500)) };
  });
  expect(seen.stand).toBe(0);
  // 還看得到影子，而且是平滑的，沒有一條一條的邊。
  expect(seen.most).toBeGreaterThan(20); expect(seen.step).toBeLessThan(seen.most * .35);
  expect(seen.rise[0]).toBeGreaterThan(seen.rise[1]!); expect(seen.rise[1]).toBeGreaterThan(seen.rise[2]!);
  // 落地前後每 10 毫秒的變化都不大。
  seen.land.forEach((value, i) => { if (i) expect(Math.abs(value - seen.land[i - 1]!), `落地 ${380 + i * 10} 毫秒`).toBeLessThan(seen.full * .35); });
  expect(seen.land.at(-1)).toBeGreaterThan(seen.rise[2]! * 1.3);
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
