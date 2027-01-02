import type { Page } from '@playwright/test';
import { statSync } from 'node:fs';
import { expectTidy } from './shell-audit';
import { arrived, expect, stats, test } from './story-site';

interface Look { shown: boolean; there: number; figure: { mood: string; light: number; shut: number; now: number }; root: { visible: boolean; children: { geometry: { attributes: { position: { array: Float32Array } } } }[] } }
type Tale = {
  story: { teller: { index: number; phase: string; shown: number }; portraits: Map<string, Look>; paintings: Map<string, { lens: { toArray(): number[] }; advance(ms: number, view: object): void }>; loaded: Promise<void>; done: Promise<string> };
  ending?: string;
  starshore: { stage: { line: number | null; standees: Set<unknown>; camera: { position: { z: number } }; current: string }; nav: { path: string[]; back(): void; open(id: string): void }; rebuild(): Promise<{ textures: number; geometries: number }> };
};
const view = <T, A>(page: Page, run: (window: Tale, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
const story = (page: Page) => page.locator('.story');
const phase = (page: Page, now: string) => expect(story(page)).toHaveAttribute('data-phase', now, { timeout: 12_000 });
const line = (page: Page, now: number) => expect(story(page)).toHaveAttribute('data-line', String(now));
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('starshore.hunt.port.26'));
const seen = async (page: Page) => (JSON.parse(await saved(page) ?? '{"story":[]}') as { story: string[] }).story;
/** 點畫面中間偏左的空處，不是按鈕。 */
const tap = (page: Page) => page.mouse.click(300, 60);
const start = async (page: Page, url: string) => { await page.goto(url); await arrived(page, 'story'); };

let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

test('點一下整句出來，再點一下換下一句；演完回到原本的畫面，記進存檔', async ({ page, site }) => {
  await start(page, site + 'before-crab');
  await phase(page, 'typing'); await line(page, 1);
  await tap(page);
  await phase(page, 'waiting'); await line(page, 1);
  await expect(page.locator('.said')).toHaveText('好大！……管他的，我先上！');
  await tap(page);
  await line(page, 2); await phase(page, 'typing');
  await expect(page.locator('.story-name')).toHaveText('焰華');
  for (let i = 0; i < 6; i++) await tap(page);
  await line(page, 5);
  expect(await seen(page)).toEqual([]);
  await tap(page); await tap(page);
  await arrived(page, 'title');
  expect(await seen(page)).toEqual(['before:crab']);
});

test('略過先看一句前情，再點就離開；略過也算看過', async ({ page, site }) => {
  await start(page, site + 'prologue');
  await page.getByRole('button', { name: '略過' }).click();
  await phase(page, 'recap');
  await expect(page.locator('.story-recap-text')).toContainText('巨蟹核心失控');
  // 看到前情就算數，這時關掉網頁也不必重看。
  expect(await seen(page)).toEqual(['prologue']);
  await expectTidy(page);
  // 前情剛出來的 0.4 秒內不收點擊，見下一個測試。
  await page.waitForTimeout(500);
  await page.locator('.story-recap').click();
  await arrived(page, 'title');
  expect(await seen(page)).toEqual(['prologue']);
  // 圖鑑館的劇情回顧靠這個標「略過了」
  expect(await page.evaluate(() => localStorage.getItem('starshore.hunt.port.26'))).toContain('story:skipped:prologue');
});

test('連點兩下略過，前情還在；隔一下再點才離開', async ({ page, site }) => {
  await start(page, site + 'prologue');
  await page.getByRole('button', { name: '略過' }).dblclick();
  await page.waitForTimeout(500);
  await phase(page, 'recap');
  await page.locator('.story-recap').click();
  await arrived(page, 'title');
});

test('一段直接接下一段：3D 場景跟著換，返回一次就離開', async ({ page, site }) => {
  await start(page, site + 'prologue,before-crab,after-crab');
  const now = () => view(page, w => [w.starshore.stage.current, w.starshore.stage.line, w.starshore.nav.path.join()]), chapter = (id: string) => expect(story(page).last()).toHaveAttribute('data-story', id, { timeout: 25_000 });
  const over = async () => { await page.keyboard.press('Escape'); await phase(page, 'recap'); await page.keyboard.press('Enter'); };
  expect(await now()).toEqual(['harbor', null, 'title,story']);
  await over(); await chapter('before-crab'); await expect(story(page)).toHaveCount(1); await arrived(page, 'story');
  expect(await now()).toEqual(['reef', .62, 'title,story']);
  // 同一個場景接著演：前一段收掉時，不能清掉這一段設好的腳底線，也不能留下前一段的巨蟹。
  await over(); await chapter('after-crab'); await expect(story(page)).toHaveCount(1); await arrived(page, 'story');
  expect(await now()).toEqual(['reef', .62, 'title,story']);
  expect(await view(page, w => w.starshore.stage.standees.size)).toBe(1);
  await page.goBack();
  await arrived(page, 'title');
});

test('開場圖沒載到：重試後照演，場上只有一隻巨蟹', async ({ page, site }) => {
  // 建置後的檔名看不出是誰的圖，用檔案大小認出千鳥。
  const sizes = ['full', 'small'].map(name => statSync(`src/assets/portraits/chidori/${name}.webp`).size);
  let broken = 0;
  await page.route('**/*.webp', async route => {
    // 換頁時瀏覽器會丟掉還沒讀完的圖，那一張不用管。
    const response = await route.fetch(), body = await response.body().catch(() => null);
    if (!body) return route.abort().catch(() => {});
    if (sizes.includes(body.length) && !broken++) await route.abort(); else await route.fulfill({ response, body }).catch(() => {});
  });
  await page.goto(site + 'after-crab');
  await page.getByRole('button', { name: '再試一次' }).click({ timeout: 25_000 });
  await arrived(page, 'story');
  expect(broken).toBeGreaterThan(1);
  expect(await view(page, w => w.starshore.stage.standees.size)).toBe(1);
  noise = [];
});

test('重播不會再寫一次存檔', async ({ page, site }) => {
  const play = async () => { await start(page, site + 'after-crab'); await page.keyboard.press('Escape'); await phase(page, 'recap'); await page.keyboard.press('Enter'); await arrived(page, 'title'); };
  await play();
  const first = await saved(page);
  expect(first).toContain('after:crab');
  await play();
  expect(await saved(page)).toBe(first);
});

test('鍵盤：Enter 和空白鍵往下，Esc 略過而不是返回，按住不會連跳', async ({ page, site }) => {
  await start(page, site + 'prologue&line=5');
  await page.keyboard.press('Enter'); await phase(page, 'waiting');
  await page.keyboard.press('Space'); await line(page, 6);
  await page.keyboard.press('Enter'); await phase(page, 'waiting');
  await page.keyboard.down('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await line(page, 7);
  await page.keyboard.press('Escape');
  await phase(page, 'recap');
  expect(await view(page, w => w.starshore.nav.path.at(-1))).toBe('story');
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
});

test('自動播放：按一下開始，會自己走到下一句；焦點在按鈕上時 Enter 只按那顆', async ({ page, site }) => {
  await start(page, site + 'before-crab');
  const auto = page.getByRole('button', { name: '自動' });
  await auto.focus(); await page.keyboard.press('Enter');
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await line(page, 1);
  await expect(story(page)).toHaveAttribute('data-line', '3', { timeout: 20_000 });
  await auto.click();
  await expect(auto).toHaveAttribute('aria-pressed', 'false');
});

test('換人說話：表情換掉、說話的人亮、聽的人暗，兩個人都還在動', async ({ page, site }) => {
  await start(page, site + 'prologue&line=5');
  const look = () => view(page, w => Object.fromEntries([...w.story.portraits].map(([id, p]) => [id, { mood: p.figure.mood, light: p.figure.light, shown: p.shown }])));
  await expect.poll(look).toMatchObject({ chidori: { mood: 'angry', light: 1, shown: true }, homura: { shown: false } });
  await tap(page); await tap(page); await line(page, 6);
  await expect.poll(look).toEqual({ chidori: { mood: 'surprised', light: 0, shown: true }, homura: { mood: 'happy', light: 1, shown: true } });
  // 肩膀附近的頂點在動，最下面一排不動。
  const spots = () => view(page, w => [...w.story.portraits.values()].map(p => { const all = p.root.children[0]!.geometry.attributes.position.array; const row = 39 * 3; return [all.slice(row * 20, row * 20 + 9), all.slice(-9)].map(part => Array.from(part, value => Math.round(value * 10) / 10)); }));
  const before = await spots();
  await page.waitForTimeout(700);
  const after = await spots();
  for (const i of [0, 1]) { expect(after[i]![0]).not.toEqual(before[i]![0]); expect(after[i]![1]).toEqual(before[i]![1]); }
});

test('劇情圖出現時立繪收起來，換回場景再出來', async ({ page, site }) => {
  await start(page, site + 'prologue&line=4');
  await view(page, w => w.story.loaded);
  const who = () => view(page, w => [...w.story.portraits.values()].filter(p => p.root.visible).length);
  expect(await who()).toBe(0);
  await tap(page); await tap(page); await line(page, 5);
  await expect.poll(who).toBe(1);
  await start(page, site + 'prologue&line=13');
  await view(page, w => w.story.loaded);
  await expect.poll(who).toBe(2);
  await tap(page); await tap(page); await line(page, 14);
  await expect.poll(who).toBe(0);
});

test('每一句都放得下：不超出畫面、最多兩行', async ({ page, site }) => {
  test.setTimeout(90_000);
  for (const [id, count] of [['prologue', 15], ['before-crab', 5], ['after-crab', 3]] as const) {
    await start(page, site + id);
    for (let i = 1; i <= count; i++) {
      await line(page, i);
      await tap(page); await phase(page, 'waiting');
      const [height, one, bottom, box] = await page.locator('.story-text').evaluate(el => { const text = document.createRange(); text.selectNodeContents(el); return [text.getBoundingClientRect().height, parseFloat(getComputedStyle(el).lineHeight) * parseFloat(document.documentElement.style.getPropertyValue('--u')), text.getBoundingClientRect().bottom, el.parentElement!.getBoundingClientRect().bottom]; });
      expect(height, `${id} 第 ${i} 句`).toBeLessThan(one! * 2.2);
      expect(bottom).toBeLessThan(box!);
      if (i === 1 || i === count) await expectTidy(page);
      await tap(page);
    }
    await arrived(page, 'title');
  }
});

test('減少動態：整句直接出來，立繪不動', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, site + 'prologue&line=6');
  await phase(page, 'waiting');
  await view(page, w => w.story.loaded);
  await page.waitForTimeout(500);
  const spots = () => view(page, w => [...w.story.portraits.values()].map(p => Array.from(p.root.children[0]!.geometry.attributes.position.array.slice(3000, 3060))));
  const before = await spots();
  await page.waitForTimeout(400);
  expect(await spots()).toEqual(before);
  await tap(page); await phase(page, 'waiting'); await line(page, 7);
});

test('手機直拿時停住，轉回來接著演', async ({ page, site }, info) => {
  test.skip(info.project.name !== '橫向觸控模擬', '只有手機要轉向');
  await start(page, site + 'prologue');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#rotate')).toBeVisible();
  const at = await view(page, w => w.story.teller.shown);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await view(page, w => [w.story.teller.shown, w.story.teller.index])).toEqual([at, 0]);
  await page.setViewportSize({ width: 844, height: 390 });
  await phase(page, 'waiting');
});

test('用系統返回中途離開不算看過', async ({ page, site }) => {
  await start(page, site + 'before-crab');
  await tap(page);
  await view(page, w => { void w.story.done.then(how => { w.ending = how; }); });
  await page.goBack();
  await arrived(page, 'title');
  expect(await seen(page)).toEqual([]);
  // 等著這段演完的程式也要收到通知，不會永遠卡住。
  expect(await view(page, w => w.ending)).toBe('left');
});

test('疊在現有戰場上演：不放巨蟹，也不動鏡頭', async ({ page, site }) => {
  await start(page, site + 'before-crab&bare');
  const near = await stats(page), camera = () => view(page, w => w.starshore.stage.camera.position.z);
  const before = await camera();
  await page.waitForTimeout(900);
  expect(Math.abs(await camera() - before)).toBeLessThan(.12);
  await start(page, site + 'before-crab');
  expect((await stats(page)).textures).toBeGreaterThan(near.textures);
  const from = await camera();
  await page.waitForTimeout(900);
  expect(from - await camera()).toBeGreaterThan(.04);
});

test('打贏接戰後對話：鏡頭先回到鏡位，首領的位置和直接開那一段時一樣', async ({ page, site }) => {
  test.setTimeout(180_000);
  /** 巨蟹胸口那一點在畫面的哪裡。等慢慢推近開始一下再量，兩邊量的是同一刻。 */
  const spot = async () => {
    await expect(story(page)).toHaveAttribute('data-story', 'after-crab', { timeout: 25_000 }); await arrived(page, 'story');
    await page.waitForTimeout(1500);
    return view(page, w => [...(w.starshore.stage as unknown as { screen(x: number, y: number, z: number): readonly [number, number] }).screen(1.2, 2, -4)]);
  };
  await start(page, site + 'after-crab');
  const direct = await spot();
  await page.addInitScript(() => localStorage.setItem('starshore.hunt.port.26', JSON.stringify({ version: 26, team: 2, maxTeam: 2, scene: 'port', story: ['prologue', 'before:crab'] })));
  await page.goto(site.replace('&story=', '&save&battle=crab&seed=7')); await arrived(page, 'battle');
  // 剩一點血，配一對就打倒
  await page.evaluate(() => { const w = window as unknown as { battle: { rehearse(change: object): void }; starshore: { rebuild(): Promise<unknown> } }; w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle'); await page.waitForSelector('.battle[data-state=pick]:not(.deaf)', { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => {
    const { battle: { session, seat } } = window as unknown as { battle: { seat: number; session: { command(c: object): boolean; battle: { state(): { boss: number; rows: { hand: unknown[] }[] }; refusal(c: object): string | null } } } }, { boss, rows } = session.battle.state(), { length } = rows[seat]!.hand;
    if (!boss) return true;
    for (let a = 0; a < length; a++) for (let b = a + 1; b < length; b++) if (!session.battle.refusal({ kind: 'pair', seat, indices: [a, b] })) { session.command({ kind: 'pair', seat, indices: [a, b] }); return false; }
    return false;
  }), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.results')).toBeVisible({ timeout: 60_000 });
  // 收尾的鏡頭還停在隊伍那邊，這個測試才有意義
  expect(await view(page, w => (w.starshore.stage as unknown as { away: boolean }).away)).toBe(true);
  for (let i = 0; i < 40 && !await story(page).count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(300);
  }
  const [x, y] = await spot();
  expect(Math.abs(x! - direct[0]!)).toBeLessThan(.02); expect(Math.abs(y! - direct[1]!)).toBeLessThan(.02);
});

test('重進十次，貼圖和模型不會越用越多', async ({ page, site }) => {
  test.setTimeout(120_000);
  // loaded 只等資產。立繪第一格還沒走進來，Three 尚未登記它的貼圖與模型。
  // 每次都在同一句、千鳥完整入場並畫過之後量，保留原本至少 400 毫秒的等待。
  const ready = async () => {
    await view(page, w => w.story.loaded);
    await Promise.all([
      page.waitForTimeout(400),
      page.waitForFunction(() => (window as unknown as Tale).story.portraits.get('chidori')?.there === 1),
    ]);
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => done())));
    await line(page, 1);
  };
  await start(page, site + 'before-crab');
  await ready();
  const count = async () => { const { textures, geometries } = await stats(page); return { textures, geometries }; };
  await view(page, w => w.starshore.rebuild());
  await ready();
  const first = await count(), empty = await view(page, w => w.starshore.rebuild());
  for (let i = 0; i < 9; i++) await view(page, w => w.starshore.rebuild());
  await ready();
  expect(await count()).toEqual(first);
  expect(await view(page, w => w.starshore.rebuild())).toMatchObject({ textures: empty.textures, geometries: empty.geometries });
});

test('結局和第三章的圖：說到那幾句才出現，接著收掉、人站回來', async ({ page, site }) => {
  // 減少動態時整句直接出來，點一下就換一句。
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const picture = (id: string) => expect(story(page)).toHaveAttribute('data-picture', id, { timeout: 30_000 });
  const people = () => view(page, w => [...w.story.portraits.values()].filter(({ shown }) => shown).length);
  // 第一幕有 11 句，第二幕從第 12 句接著數。
  for (const [from, script, first, shots] of [[1, 'ending', 1, ['', 'blackout-end', 'blackout-end', 'blackout-end', '', '', 'reunion', 'reunion', 'reunion', '']], [12, 'ending', 1, ['', 'blockade', 'blockade', '']], [27, 'ending', 16, ['', 'departure']], [2, 'chapter-3', 2, ['', 'homeworld', 'homeworld', 'homeworld', '']]] as const) {
    await start(page, site + script + '&line=' + from);
    for (const [i, id] of shots.entries()) {
      await line(page, first + i); await picture(id);
      if (id) expect(await people(), '圖在的時候人要退場').toBe(0);
      if (i < shots.length - 1) { await phase(page, 'waiting'); await tap(page); }
    }
  }
});

/** 兩張截圖差多少：差得看得出來（超過 6 階）的像素有幾個，以及最大差幾階。顯示卡算同一格會有一階的誤差，不算在動。 */
const gap = (page: Page, one: Buffer, two: Buffer) => page.evaluate(async shots => {
  const [a, b] = await Promise.all(shots.map(async text => {
    const map = await createImageBitmap(await (await fetch('data:image/png;base64,' + text)).blob()), pen = new OffscreenCanvas(map.width, map.height).getContext('2d')!;
    pen.drawImage(map, 0, 0); return pen.getImageData(0, 0, map.width, map.height).data;
  }));
  let most = 0, many = 0;
  for (let i = 0; i < a!.length; i += 4) { const far = Math.max(...[0, 1, 2].map(c => Math.abs(a![i + c]! - b![i + c]!))); most = Math.max(most, far); if (far > 6) many++; }
  return { most, many };
}, [one, two].map(shot => shot.toString('base64')) as [string, string]);
for (const [script, from, id] of [['ending', 2, 'blackout-end'], ['ending', 7, 'reunion'], ['ending', 13, 'blockade'], ['ending', 28, 'departure'], ['chapter-3', 3, 'homeworld']] as const) test(`${id}：減少動態時停成靜圖，一出來就是亮的；平常會動`, async ({ page, site }) => {
  const clip = () => { const { width, height } = page.viewportSize()!; return page.screenshot({ clip: { x: 0, y: 0, width: width * .7, height: height * .55 } }); };
  for (const calm of [true, false]) {
    await page.emulateMedia({ reducedMotion: calm ? 'reduce' : 'no-preference' });
    await start(page, site + script + '&line=' + from);
    await expect(story(page)).toHaveAttribute('data-picture', id, { timeout: 30_000 });
    await page.waitForTimeout(1500); const before = await clip(); await page.waitForTimeout(1500);
    const { most, many } = await gap(page, before, await clip());
    if (calm) expect(most, id + ' 要停著').toBeLessThanOrEqual(2); else expect(many, id + ' 要會動').toBeGreaterThan(200);
  }
});

test('劇情圖的重點不會被右上角的按鈕和對話框擋住，三種尺寸都一樣', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '尺寸自己指定，只要在一個專案跑'); test.setTimeout(180_000); // 要重新打開九次
  // 原圖上不能被擋住的地方：黑日、夜月的頭、小狼（推近那一句黑日會離開畫面，不算）；千鳥舉高的拳頭、每個人的臉。[左, 上, 右, 下]
  const spots = [['chapter-3', 3, 'homeworld', [[164, 50, 290, 176], [1240, 168, 1295, 266], [1302, 422, 1375, 530]]], ['chapter-3', 5, 'homeworld', [[1240, 168, 1295, 266], [1302, 422, 1375, 530]]], ['ending', 28, 'departure', [[1448, 146, 1488, 188], [1300, 168, 1445, 271], [165, 161, 290, 266], [610, 154, 720, 256], [825, 144, 965, 261], [415, 326, 555, 436]]]] as const;
  for (const [width, height] of [[667, 375], [844, 390], [1280, 720]] as const) for (const [script, from, id, boxes] of spots) {
    await page.setViewportSize({ width, height });
    await start(page, site + script + '&line=' + from);
    await expect(story(page)).toHaveAttribute('data-picture', id, { timeout: 30_000 });
    const ui = await page.locator('.story-tools .plate, .story-box, .story-name').evaluateAll(all => all.map(el => { const { left, top, right, bottom } = el.getBoundingClientRect(); return [left, top, right, bottom]; }));
    // 一出來、推到一半、推到底。不用真的等，直接把圖快轉。
    for (const ms of [0, 5000, 30_000]) {
      const lens = await view(page, (w, { id, ms, width, height }) => { const painting = w.story.paintings.get(id)!; painting.advance(ms, { width, height, unit: 1, floor: height }); return painting.lens.toArray(); }, { id, ms, width, height });
      for (const [x0, y0, x1, y1] of boxes) {
        const spot = [(x0 - lens[0]!) * lens[2]!, (y0 - lens[1]!) * lens[2]!, (x1 - lens[0]!) * lens[2]!, (y1 - lens[1]!) * lens[2]!] as const, name = `${id} ${width}x${height} [${x0},${y0}]`;
        expect(Math.min(spot[0], spot[1]), name + ' 要在畫面裡').toBeGreaterThanOrEqual(0); expect(spot[2], name).toBeLessThanOrEqual(width);
        for (const [left, top, right, bottom] of ui) expect(spot[0] < right! && spot[2] > left! && spot[1] < bottom! && spot[3] > top!, `${name} 被擋住：${spot.map(Math.round)} 碰到 ${[left, top, right, bottom].map(n => Math.round(n!))}`).toBe(false);
      }
    }
  }
});
