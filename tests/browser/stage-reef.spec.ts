import { inflateSync } from 'node:zlib';
import type { Page } from '@playwright/test';
import { arrived, expect, stats, test } from './shell-site';

// 要讀 3D 畫面的顏色，每格都要畫；比的是大塊的顏色，像素少一點沒關係。
test.use({ thrifty: 'small' });

interface ReefStage {
  quality: string; calm: boolean; readonly level: string;
  readonly set: { readonly body: { readonly scene: { readonly children: readonly { readonly isGroup?: boolean; visible: boolean }[] } } };
  phase(form: number, seconds: number): void; eclipse(amount: number | null, seconds: number): void;
  push(to: { to: [number, number, number]; by?: number; seconds?: number; hold?: number }): void; home(seconds?: number): void;
  shake(power: number, seconds?: number): void; flash(power?: number, seconds?: number): void; footing(line: number | null): void;
  stand(spec: { art: HTMLCanvasElement; height: number }): { place(x: number, z?: number): unknown };
  camera: { position: { toArray(): number[] }; rotation: { z: number } };
  stats(): { textures: number; geometries: number; calls: number; triangles: number };
}
type Reef = { starshore: { stage: ReefStage; rebuild(): Promise<{ textures: number; geometries: number }>; nav: { back(): void } } };
const wait = (page: Page, ms: number) => page.waitForTimeout(ms);

/** 開戰並藏起介面，只看場景。 */
async function open(page: Page, site: string) {
  await page.goto(`${site}&battle=crab&seed=7`);
  await arrived(page, 'battle');
  // 載入畫面還在淡出時截圖會混進來。
  await page.locator('#loading').waitFor({ state: 'hidden' });
  // 首領登場時鏡頭會動，先點一下跳過，等鏡頭回到原位。
  await page.evaluate(() => document.querySelector('.battle')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await wait(page, 400);
  // 雲端沒有顯示卡會自動降畫質，先固定下來，比對才有意義。
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('.battle')!.style.visibility = 'hidden';
    const { stage } = (window as unknown as Reef).starshore;
    stage.quality = 'low';
    // 場上的人、首領和特效會動，量場景時先收起來。場景本身都是網格，群組只有演員和畫面自己的東西。
    for (const item of stage.set.body.scene.children) if (item.isGroup) item.visible = false;
  });
}
const act = <T>(page: Page, run: (stage: ReefStage) => T) => page.evaluate(source => (0, eval)(`(${source})`)((window as unknown as Reef).starshore.stage) as T, run.toString());

/** 把截圖解開成像素。只處理瀏覽器給的 8 位元 RGB／RGBA。 */
async function pixels(page: Page) {
  const png = await page.screenshot(), width = png.readUInt32BE(16), height = png.readUInt32BE(20), step = png[25] === 6 ? 4 : 3, parts: Buffer[] = [];
  for (let at = 8; at < png.length;) { const size = png.readUInt32BE(at); if (png.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + size)); at += size + 12; }
  const raw = inflateSync(Buffer.concat(parts)), line = width * step, data = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) {
    const kind = raw[y * (line + 1)]!;
    for (let x = 0; x < line; x++) {
      const at = y * line + x, a = x >= step ? data[at - step]! : 0, b = y ? data[at - line]! : 0, c = x >= step && y ? data[at - line - step]! : 0, p = a + b - c;
      const da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
      data[at] = raw[y * (line + 1) + 1 + x]! + [0, a, b, (a + b) >> 1, da <= db && da <= dc ? a : db <= dc ? b : c][kind]!;
    }
  }
  return { width, height, at: (x: number, y: number) => { const i = Math.min(height - 1, Math.floor(y)) * line + Math.min(width - 1, Math.floor(x)) * step; return [data[i]!, data[i + 1]!, data[i + 2]!] as const; } };
}
type Picture = Awaited<ReturnType<typeof pixels>>;
/** 縮成 24×12 格的平均色，比對兩張畫面差多少（0～255）。 */
function difference(a: Picture, b: Picture, top = 0, bottom = 1) {
  let sum = 0, count = 0;
  for (let j = 0; j < 12; j++) for (let i = 0; i < 24; i++) for (let c = 0; c < 3; c++) {
    let da = 0, db = 0;
    for (let n = 0; n < 16; n++) { const u = (i + (n % 4 + .5) / 4) / 24, v = top + (bottom - top) * (j + (Math.floor(n / 4) + .5) / 4) / 12; da += a.at(u * a.width, v * a.height)[c]!; db += b.at(u * b.width, v * b.height)[c]!; }
    sum += Math.abs(da - db) / 16; count++;
  }
  return sum / count;
}
/** 畫面邊緣取樣，找出沒有畫到東西的黑點或透出網頁底色的地方。 */
const holes = (shot: Picture) => {
  const bad: string[] = [];
  for (let i = 0; i <= 60; i++) for (const [u, v] of [[i / 60, 0], [i / 60, .9999], [0, i / 60], [.9999, i / 60], [i / 60, .33], [i / 60, .6]] as const) {
    const [r, g, b] = shot.at(u * shot.width, v * shot.height);
    if (r + g + b < 60) bad.push(`${u.toFixed(2)},${v.toFixed(2)}`);
  }
  return bad;
};

/**
 * 拿掉天空再看一次海平線以下的邊緣：地面不夠寬時，平常會透出後面的天空，看起來像一塊沒畫的色塊。
 * 推近和震動都不改變海平線的高度，只有對齊腳底會。
 */
async function gaps(page: Page) {
  const horizon = await page.evaluate(() => {
    const { stage } = (window as unknown as { starshore: { stage: { line: number; set: { body: { scene: { children: { visible: boolean }[] } } } } } }).starshore;
    stage.set.body.scene.children[0]!.visible = false;
    return stage.line - .1986;
  });
  await wait(page, 120);
  const shot = await pixels(page), bad: string[] = [];
  for (let i = 0; i <= 80; i++) for (const u of [0, .9999, i / 80]) {
    const v = u === i / 80 ? .9999 : horizon + .03 + (.9699 - horizon) * i / 80, [r, g, b] = shot.at(u * shot.width, v * shot.height);
    if (r + g + b < 60) bad.push(`${u.toFixed(2)},${v.toFixed(2)}`);
  }
  await page.evaluate(() => { (window as unknown as { starshore: { stage: { set: { body: { scene: { children: { visible: boolean }[] } } } } } }).starshore.stage.set.body.scene.children[0]!.visible = true; });
  return bad;
}

/** 主控台的錯誤與警告也要是空的，著色器編譯失敗只會出現在那裡。 */
function listen(page: Page) {
  const heard: string[] = [];
  page.on('console', message => { if (message.type() === 'error' || /THREE|WebGL: INVALID/.test(message.text())) heard.push(message.text().slice(0, 300)); });
  return heard;
}

test('四階段的天色和海況都看得出不同，日蝕程度可以單獨調', async ({ page, site }) => {
  test.setTimeout(90_000);
  const heard = listen(page);
  await open(page, site);
  const looks: Picture[] = [];
  for (const form of [0, 1, 2, 3]) {
    await page.evaluate(form => { const { stage } = (window as unknown as Reef).starshore; stage.phase(form, 0); stage.eclipse(null, 0); }, form);
    await wait(page, 250);
    looks.push(await pixels(page));
  }
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) expect(difference(looks[a]!, looks[b]!), `第 ${a + 1} 階和第 ${b + 1} 階`).toBeGreaterThan(5);
  // 同一階靠調整日蝕也要看得出來，而且一路變暗。
  const sun: number[] = [], bright = (shot: Picture) => { let sum = 0; for (let i = 0; i < 400; i++) sum += shot.at((i % 20 + .5) / 20 * shot.width, (Math.floor(i / 20) + .5) / 20 * shot.height)[0]; return sum / 400; };
  for (const amount of [0, .5, 1]) {
    await page.evaluate(amount => { const { stage } = (window as unknown as Reef).starshore; stage.phase(0, 0); stage.eclipse(amount, 0); }, amount);
    await wait(page, 200);
    sun.push(bright(await pixels(page)));
  }
  expect(sun[0]! - sun[1]!).toBeGreaterThan(6);
  expect(sun[1]! - sun[2]!).toBeGreaterThan(6);
  expect(heard).toEqual([]);
});

test('換階段是平順轉過去，不會跳一下', async ({ page, site }) => {
  await open(page, site);
  const before = await pixels(page);
  await act(page, stage => stage.phase(2, 4));
  await wait(page, 120);
  const soon = await pixels(page);
  await act(page, stage => stage.phase(2, 0));
  await wait(page, 200);
  const after = await pixels(page), whole = difference(before, after);
  expect(whole).toBeGreaterThan(15);
  expect(difference(before, soon)).toBeLessThan(whole * .5);
});

test('各種長寬比和鏡頭極限都看不到場景邊緣', async ({ page, site }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, site);
  for (const [width, height] of [[844, 390], [667, 375], [1280, 720], [1920, 1080], [1000, 390], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    await wait(page, 250);
    expect(holes(await pixels(page)), `${width}×${height}`).toEqual([]);
    expect(await gaps(page), `${width}×${height} 的地面`).toEqual([]);
  }
  await page.setViewportSize({ width: 1000, height: 390 });
  for (const line of [.38, .72]) for (const to of [[60, 9, 0], [-60, -9, 0], [0, 1, -60]] as [number, number, number][]) {
    await page.evaluate(({ line, to }) => { const { stage } = (window as unknown as Reef).starshore; stage.footing(line); stage.push({ to, by: 1, seconds: 0, hold: 99 }); stage.shake(1.5, 3); }, { line, to });
    await wait(page, 150);
    expect(holes(await pixels(page)), `腳底 ${line}、推向 ${to}`).toEqual([]);
    expect(await gaps(page), `腳底 ${line}、推向 ${to} 的地面`).toEqual([]);
  }
});

test('簡化演出沒有震動、晃動和閃光，推近後回到原位', async ({ page, site }) => {
  await open(page, site);
  /** 一段時間內鏡頭離開起點最遠多少，以及畫面有沒有突然變亮。 */
  const watch = () => page.evaluate(async () => {
    const { stage } = (window as unknown as Reef).starshore, start = stage.camera.position.toArray();
    let far = 0, roll = 0;
    stage.shake(1.5, .5); stage.flash(.8, .5);
    const lit = (stage as unknown as { burst: { left: number } | null }).burst, on = () => !!lit && lit.left > 0;
    let flashed = on();
    for (let i = 0; i < 24; i++) {
      await new Promise(requestAnimationFrame);
      flashed ||= on();
      far = Math.max(far, Math.hypot(...stage.camera.position.toArray().map((value, i) => value - start[i]!)));
      roll = Math.max(roll, Math.abs(stage.camera.rotation.z));
    }
    return { far, roll, flashed };
  });
  await act(page, stage => { stage.calm = false; });
  const lively = await watch();
  expect(lively.far).toBeGreaterThan(.04);
  expect(lively.flashed).toBe(true);
  await act(page, stage => { stage.calm = true; stage.phase(2, 0); });
  await wait(page, 100);
  expect(await watch()).toEqual({ far: 0, roll: 0, flashed: false });
  // 第三階有閃電，簡化演出時整段都不能亮。
  const lightning = await page.evaluate(async () => {
    const { stage } = (window as unknown as Reef).starshore, { uniforms } = (stage as unknown as { set: { body: { air: { uniforms: { flash: { value: number } } } } } }).set.body.air;
    let most = 0;
    for (let i = 0; i < 90; i++) { await new Promise(requestAnimationFrame); most = Math.max(most, uniforms.flash.value); }
    return most;
  });
  expect(lightning).toBe(0);
  const home = await act(page, stage => { const at = stage.camera.position.toArray(); stage.push({ to: [3, 1, 0], by: .2, seconds: .1, hold: .05 }); return at; });
  await expect.poll(() => act(page, stage => stage.camera.position.toArray())).not.toEqual(home);
  await expect.poll(() => act(page, stage => stage.camera.position.toArray())).toEqual(home);
});

test('系統要求減少動態時，一進戰鬥就是簡化演出', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, site);
  expect(await act(page, stage => stage.calm)).toBe(true);
});

test('高、中、低三級畫質都畫得出來，低的比較省，看起來仍是同一個場景', async ({ page, site }) => {
  test.setTimeout(90_000);
  const heard = listen(page), shots: Picture[] = [], sizes: number[] = [];
  await open(page, site);
  await act(page, stage => { stage.calm = true; stage.phase(1, 0); });
  for (const level of ['high', 'mid', 'low']) {
    await page.evaluate(level => { (window as unknown as Reef).starshore.stage.quality = level; }, level);
    await wait(page, 300);
    expect(await act(page, stage => stage.level)).toBe(level);
    shots.push(await pixels(page));
    sizes.push(await page.evaluate(() => (window as unknown as Reef).starshore.stage.stats().triangles));
    expect(holes(shots.at(-1)!)).toEqual([]);
  }
  expect(difference(shots[0]!, shots[1]!)).toBeLessThan(9);
  expect(difference(shots[0]!, shots[2]!)).toBeLessThan(11);
  expect(sizes[2]!).toBeLessThan(sizes[0]!);
  expect(heard).toEqual([]);
});

test('角色站上去有影子和場景的光，離開戰鬥後資源全部釋放', async ({ page, site }) => {
  await open(page, site);
  await act(page, stage => { stage.calm = true; stage.phase(0, 0); });
  await wait(page, 150);
  const empty = await pixels(page);
  const spot = await page.evaluate(() => {
    const { stage } = (window as unknown as Reef).starshore, art = document.createElement('canvas');
    art.width = 100; art.height = 200;
    const pen = art.getContext('2d')!;
    pen.fillStyle = '#808080'; pen.fillRect(20, 0, 60, 200);
    stage.stand({ art, height: 2.5 }).place(0, 0);
    // 腳底在畫面多高，由舞台的對齊決定。
    const line = (stage as unknown as { line: number }).line;
    return { line };
  });
  await wait(page, 200);
  const stood = await pixels(page), sum = (color: readonly number[]) => color.reduce((a, b) => a + b, 0), { width, height } = stood;
  const body = [.5 * width, (spot.line - .12) * height] as const, foot = [.5 * width, (spot.line + .002) * height] as const;
  // 身體畫在畫面上、腳前的地面變暗。
  expect(sum(stood.at(...body))).not.toBe(sum(empty.at(...body)));
  expect(sum(empty.at(...foot)) - sum(stood.at(...foot))).toBeGreaterThan(22);
  // 光從左上來：左緣比中間亮。
  const half = 2.5 * .3 / (2 * Math.tan(17 * Math.PI / 180) * 14.1) * height;
  expect(sum(stood.at(.5 * width - half + 2, body[1])) - sum(stood.at(...body))).toBeGreaterThan(12);
  const left = await page.evaluate(() => (window as unknown as Reef).starshore.rebuild());
  expect(left).toMatchObject({ textures: 0, geometries: 0 });
  await arrived(page, 'battle');
  const again = await stats(page);
  const back = await page.evaluate(() => (window as unknown as Reef).starshore.rebuild());
  expect(back).toMatchObject({ textures: 0, geometries: 0 });
  await arrived(page, 'battle');
  expect((await stats(page)).textures).toBe(again.textures);
});

test('礁石的影子和腳邊白沫都印得出來', async ({ page, site }) => {
  await open(page, site);
  const [shadow, ring] = await page.evaluate(() => {
    const { renderer, set } = (window as unknown as { starshore: { stage: any } }).starshore.stage;
    let target: unknown;
    set.body.scene.traverse((item: any) => { target ??= item.material?.uniforms?.prints?.value.renderTarget; });
    const data = new Uint8Array(512 * 512 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 512, 512, data);
    const count = (channel: number) => data.reduce((sum, value, i) => sum + Number(i % 4 === channel && value > 60), 0);
    return [count(0), count(1)];
  });
  expect(shadow).toBeGreaterThan(800);
  expect(ring).toBeGreaterThan(800);
});

test('顯示卡資源被收回又還回來，筆觸和礁石的影子會重畫', async ({ page, site }) => {
  await open(page, site);
  await act(page, stage => { stage.calm = true; stage.phase(1, 0); });
  await wait(page, 150);
  const before = await pixels(page);
  await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')!, tool = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    const heard = (name: string) => new Promise(done => canvas.addEventListener(name, done, { once: true }));
    const lost = heard('webglcontextlost');
    tool.loseContext(); await lost;
    await new Promise(done => setTimeout(done, 50));
    const back = heard('webglcontextrestored');
    tool.restoreContext(); await back;
  });
  await wait(page, 400);
  expect(difference(before, await pixels(page))).toBeLessThan(10);
});
