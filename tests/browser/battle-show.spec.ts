import type { Page, TestInfo } from '@playwright/test';
import type { Entry } from '../../src/game/core';
import type { BattleSession, Cue } from '../../src/game/battle/session';
import { arrived, expect, stats, test } from './shell-site';

// 這裡的時鐘由測試推進，一格就是一格，不受電腦快慢影響。
interface Fighter { x: number; lift: number; down: boolean; busy: boolean; body: { player: { action: string } } }
interface Show {
  battle: { session: BattleSession; seat: number; actors: { fighters: Fighter[]; foe: { push: number; flash: number; still: number; boss: { player: { action: string; now: number } } }; effects: { now: number; veil: { mesh: { visible: boolean } } } }; rehearse(change: object): void };
  starshore: { stage: { onFrame(run: (ms: number) => void): () => void; calm: boolean; burst: { left: number } | null; camera: { position: { toArray(): number[] }; fov: number; view: { offsetX: number; offsetY: number } | null }; renderer: { render(): void }; hold(why: string): void; resume(why: string): void; standees: Set<unknown> }; rebuild(): Promise<unknown>; nav: { back(): void; open(id: string): void } };
  frames: Frame[]; log: string[];
}
interface Frame { rule: number; boss: number; health: number[]; hits: number; damage: number; combo: string; flash: number; push: number; crab: string; striking: boolean; action: string[]; x: number[]; loss: number; held: number; camera: string; veil: boolean; lit: boolean }
const view = <T, A = undefined>(page: Page, run: (window: Show, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
test.describe.configure({ timeout: 240_000 });
const mouse = (info: TestInfo) => info.project.name === '桌面滑鼠';

let noise: string[];
const listen = (page: Page) => page.on('console', message => { if (['error', 'warning'].includes(message.type()) && !/GPU stall|GL Driver/.test(message.text())) noise.push(message.text()); });
test.beforeEach(({ page }) => { noise = []; listen(page); });
test.afterEach(() => expect(noise, '主控台不能有錯誤或警告').toEqual([]));

/** 進場、停住時鐘。之後只有 `walk` 會讓時間往前走。 */
async function open(page: Page, site: string, query: string, change?: object) {
  const settled = async () => { for (let i = 0; i < 600; i++) { if (await page.evaluate(() => document.documentElement.dataset.screen === 'battle')) return; await page.clock.runFor(96); await new Promise(done => setTimeout(done, 20)); } throw Error('進不了戰鬥'); };
  await page.clock.install({ time: 0 });
  // 留一秒餘裕：電腦忙的時候，停得太早會變成「停在過去」。要是 16 的倍數，規則時間才對得齊。
  await page.clock.pauseAt(1008);
  await page.goto(`${site}&battle=${query}`);
  await settled();
  if (change) {
    await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change);
    await settled();
  }
}
const walk = (page: Page, ms: number) => page.clock.runFor(ms);
/** 每格畫圖之前記下畫面上的狀況。 */
const watch = (page: Page) => view(page, w => {
  const { battle, starshore: { stage } } = w, { session, actors: { fighters, foe, effects } } = battle, count = (selector: string) => document.querySelectorAll('.fx ' + selector).length;
  w.frames = []; let hits = 0;
  session.on((cue: Cue) => { if (cue.kind === 'step' && ['hit', 'pursuit', 'flames'].includes(cue.step.kind)) hits++; });
  stage.onFrame(() => {
    const { position, fov, view } = stage.camera;
    w.frames.push({ rule: session.battle.time, boss: session.shown.boss, health: session.shown.rows.map(row => row.health), hits, damage: count('.damage.mine:not(.old)'), combo: document.querySelector('.fx .combo-pop i')?.textContent ?? '', flash: foe.flash, push: foe.push, crab: foe.boss.player.action, striking: session.holding('strike'), action: fighters.map(({ body }) => body.player.action), x: fighters.map(({ x }) => x), loss: count('.loss'), held: count('.held'),
      camera: JSON.stringify([position.toArray(), fov, view?.offsetX, view?.offsetY]), veil: effects.veil.mesh.visible, lit: !!stage.burst && stage.burst.left > 0 });
  });
});
const pair = (page: Page, indices: readonly number[]) => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices } as never), indices);
/** 種子 245、只有自己一人：這一對剛好五連，後面接一次追擊。 */
const five = [4, 6] as const, solo = 'crab&seed=245&crew=1';

for (const speed of [1, 2]) test(`${speed} 倍速：揮劍碰到、扣血、數字、連數和首領受擊都在同一格`, async ({ page, site }) => {
  await open(page, site, solo);
  await walk(page, 3000);
  await watch(page);
  await view(page, (w, speed) => { w.battle.session.speed = speed; }, speed);
  const home = await view(page, w => w.battle.actors.fighters[0]!.x);
  expect(await pair(page, five)).toBe(true);
  // 揮到一半玩家去看別的東西：規則時間停住，劍和特效也停在那裡，不會跑掉。
  await walk(page, 96 / speed);
  await view(page, w => w.battle.session.hold('deck'));
  await walk(page, 32);
  const still = await view(page, w => [w.battle.actors.effects.now, w.battle.actors.fighters[0]!.x]);
  await walk(page, 800);
  expect(await view(page, w => [w.battle.actors.effects.now, w.battle.actors.fighters[0]!.x])).toEqual(still);
  await view(page, w => w.battle.session.resume('deck'));
  await walk(page, 2600);
  const frames = await view(page, w => w.frames), blows = frames.flatMap((frame, i) => i && frame.hits > frames[i - 1]!.hits ? [{ now: frame, before: frames[i - 1]! }] : []);
  expect(blows).toHaveLength(6);
  const swings = ['slash', 'chop', 'heavy', 'skill', 'heavy'];
  blows.forEach(({ now, before }, i) => {
    expect(now.boss, `第 ${i + 1} 刀扣血`).toBeLessThan(before.boss);
    expect(now.flash, `第 ${i + 1} 刀首領受擊`).toBeGreaterThan(before.flash);
    // 每一下都馬上被推開一次，重新開始受擊；被震碎時趴著，也還是會被推開。
    expect(now.push, `第 ${i + 1} 刀首領被推開`).toBeGreaterThan(before.push + .04);
    expect(now.crab).toBe(i < 3 ? 'hurt' : 'broken');
    expect(now.damage).toBe(1);
    if (i < 5) { expect(now.combo).toBe(String(i + 1)); expect(now.action[0]).toBe(swings[i]); }
    // 人已經在首領面前，不是在原位隔空揮。
    expect(now.x[0]! - home).toBeGreaterThan(1);
  });
  // 打完自己跑回去。
  await walk(page, 1500);
  expect(await view(page, w => w.battle.actors.fighters[0]!.x)).toBeCloseTo(home, 2);
});

test('分頁切到背景再回來：不補播，回來後照樣同一格命中', async ({ page, site }) => {
  await open(page, site, solo);
  await walk(page, 3000);
  await watch(page);
  await pair(page, five);
  await walk(page, 100);
  const before = await view(page, w => { w.starshore.stage.hold('background'); return [w.frames.length, w.battle.session.battle.time]; });
  await walk(page, 20_000);
  expect(await view(page, w => [w.frames.length, w.battle.session.battle.time])).toEqual(before);
  await view(page, w => w.starshore.stage.resume('background'));
  await walk(page, 64);
  expect((await view(page, w => w.frames)).at(-1)!.hits).toBeLessThanOrEqual(1);
  await walk(page, 2400);
  const frames = await view(page, w => w.frames), blows = frames.filter((frame, i) => i && frame.hits > frames[i - 1]!.hits);
  expect(blows).toHaveLength(6);
  for (const { flash, damage } of blows) { expect(flash).toBeGreaterThan(.6); expect(damage).toBe(1); }
});

test('首領的攻擊落下、扣血、有人被擊退或守住在同一格；倒下的人跪著，重試就站起來', async ({ page, site }) => {
  await open(page, site, 'crab&seed=242', { seats: { 0: { health: 3 } } });
  await walk(page, 1600);
  await watch(page);
  await view(page, w => {
    const { session } = w.battle, { battle } = session;
    w.starshore.stage.onFrame(() => {
      if (session.shown.phase !== 'play' || session.holding('cast')) return;
      if (battle.refusal({ kind: 'keep-aid' }) === null) { session.command({ kind: 'keep-aid' }); return; }
      for (const kind of ['finish', 'settle'] as const) if (battle.refusal({ kind, seat: 0 }) === null) { session.command({ kind, seat: 0 }); return; }
      if (battle.refusal({ kind: 'pair', seat: 0, indices: [] }) !== 'pick-two') return;
      const n = battle.state().rows[0]!.hand.length;
      let worst: number[] | null = null, least = 99;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const plan = battle.previewPair(0, i, j); if (plan && plan.chain < least) { least = plan.chain; worst = [i, j]; } }
      if (worst) session.command({ kind: 'pair', seat: 0, indices: worst });
    });
  });
  for (let i = 0; i < 40 && !await view(page, w => w.frames.some(({ loss }) => loss > 0)); i++) await walk(page, 400);
  await walk(page, 1200);
  const frames = await view(page, w => w.frames), at = frames.findIndex(({ health }) => !health[0]), now = frames[at]!, before = frames[at - 1]!;
  expect(at).toBeGreaterThan(0);
  expect(before.loss).toBe(0);
  expect([now.loss, now.held]).toEqual([1, 3]);
  // 從開始蓄力到打中不拖拖拉拉，又看得到蓄力。這裡一格 16 毫秒。
  const wind = (at - frames.findIndex(({ striking }) => striking)) * 16;
  expect(wind).toBeGreaterThan(550); expect(wind).toBeLessThan(760);
  expect([before.crab, now.crab]).toEqual(['claws', 'claws']);
  expect(now.action).toEqual(['fall', 'guard', 'guard', 'guard']);
  expect(await view(page, w => w.battle.actors.fighters.map(({ down }) => down))).toEqual([true, false, false, false]);
  await expect.poll(async () => { await walk(page, 200); return page.locator('.next-go').count(); }).toBe(1);
  expect((await view(page, w => w.frames)).at(-1)!.action[0]).toBe('fall');
  await page.locator('.next-go').dispatchEvent('click');
  await walk(page, 700);
  expect(await view(page, w => w.battle.actors.fighters.map(({ down, body }) => [down, body.player.action]))).toEqual([0, 1, 2, 3].map(() => [false, 'idle']));
});

/** 自動打到分出勝負，傳回整場的演出清單和最後的戰況。 */
async function wholeBattle(page: Page, site: string, calm: boolean) {
  await page.emulateMedia({ reducedMotion: calm ? 'reduce' : 'no-preference' });
  await open(page, site, 'crab&seed=242', { boss: 480 });
  await view(page, w => {
    const { session } = w.battle, { battle } = session, { stage } = w.starshore;
    // 這裡只看規則，不用真的畫。
    stage.renderer.render = () => {};
    w.log = [];
    const advance = battle.advance.bind(battle), command = battle.command.bind(battle), keep = (show: readonly Entry[]) => { for (const entry of show) w.log.push(JSON.stringify(entry)); };
    battle.advance = ms => { const show = advance(ms); keep(show); return show; };
    battle.command = order => { const done = command(order); w.log.push(JSON.stringify([order.kind, done.accepted, battle.time])); keep(done.show); return done; };
    stage.onFrame(() => {
      if (session.holding('cast') || session.holding('strike') || !session.shown.boss) return;
      for (const kind of ['keep-aid', 'next', 'finish', 'settle'] as const) { const order = { kind, seat: 0 } as never; if (battle.refusal(order) === null && (kind !== 'next' || session.shown.phase === 'end')) { session.command(order); return; } }
      if (battle.refusal({ kind: 'pair', seat: 0, indices: [] }) !== 'pick-two') return;
      const n = battle.state().rows[0]!.hand.length;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (battle.refusal({ kind: 'pair', seat: 0, indices: [i, j] }) === null) { session.command({ kind: 'pair', seat: 0, indices: [i, j] }); return; }
    });
  });
  for (let i = 0; i < 90 && await view(page, w => !!w.battle.session.shown.boss && w.battle.session.shown.rows.every(({ health }) => health)); i++) await walk(page, 1000);
  await walk(page, 1500);
  return view(page, w => ({ calm: w.starshore.stage.calm, log: w.log, over: !w.battle.session.shown.boss || w.battle.session.shown.rows.some(({ health }) => !health), shown: JSON.stringify({ ...w.battle.session.shown, busySeats: 0 }), core: JSON.stringify({ ...w.battle.session.battle.state(), busySeats: 0 }) }));
}
test('同一場用一般演出和簡化演出打完，每一步和結果完全相同', async ({ page, site, browser }) => {
  const full = await wholeBattle(page, site, false), other = await (await browser.newContext({ viewport: page.viewportSize()! })).newPage();
  listen(other);
  const plain = await wholeBattle(other, site, true);
  await other.context().close();
  expect([full.calm, plain.calm]).toEqual([false, true]);
  expect([full.over, plain.over]).toEqual([true, true]);
  expect(full.log.length).toBeGreaterThan(20);
  expect(plain.log.findIndex((line, i) => line !== full.log[i])).toBe(-1);
  expect(plain.log.length).toBe(full.log.length);
  expect(plain.core).toBe(full.core);
  expect(full.shown).toBe(full.core);
});

test('簡化演出：鏡頭不動、不閃光、不壓暗，連數和傷害照樣看得到', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, site, solo);
  await walk(page, 3000);
  await watch(page);
  const home = await view(page, w => w.battle.actors.fighters[0]!.x);
  await pair(page, five);
  await walk(page, 2400);
  const frames = await view(page, w => w.frames), blows = frames.filter((frame, i) => i && frame.hits > frames[i - 1]!.hits);
  expect(new Set(frames.map(({ camera }) => camera)).size).toBe(1);
  expect(frames.some(({ veil, lit }) => veil || lit)).toBe(false);
  expect(blows.map(({ combo }) => combo)).toEqual(['1', '2', '3', '4', '5', '5']);
  for (const { damage, x } of blows) { expect(damage).toBe(1); expect(x[0]! - home).toBeGreaterThan(1); }
});

test('重試、離開、再進場，資源不會越用越多；第一次命中不用再編譯著色器', async ({ page, site }) => {
  const ready = async () => { await arrived(page, 'battle'); await page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 }); };
  const count = async () => { const { textures, geometries, programs } = await stats(page) as Awaited<ReturnType<typeof stats>> & { programs: number }; return { textures, geometries, programs, people: await view(page, w => w.starshore.stage.standees.size) }; };
  // 種子 242 的這一對是五連，每一級的特效都會用到。
  const struck = async () => { const before = await view(page, w => w.battle.session.shown.boss); await pair(page, [10, 11]); await page.waitForFunction(before => (window as unknown as Show).battle.session.shown.boss < before, before, { timeout: 60_000 }); await page.waitForTimeout(3200); };
  await page.goto(`${site}&battle=crab&seed=242`);
  await ready();
  const { programs } = await count(), battles = [], outside = [];
  for (let i = 0; i < 3; i++) {
    if (i) { await view(page, w => w.starshore.nav.open('battle')); await ready(); }
    await struck();
    expect((await count()).programs).toBe(programs);
    await view(page, async w => { await w.starshore.rebuild(); });
    await ready();
    const { textures, people } = await count();
    battles.push({ textures, people });
    await view(page, w => w.starshore.nav.back());
    await page.waitForFunction(() => document.documentElement.dataset.screen !== 'battle');
    await page.waitForTimeout(500);
    outside.push(await count());
  }
  expect(battles[1]).toEqual(battles[0]); expect(battles[2]).toEqual(battles[0]);
  // 離開戰鬥之後，這一場用過的東西全部還回去。
  expect(outside[1]).toEqual(outside[0]); expect(outside[2]).toEqual(outside[0]);
});

test('還沒有動作素材的九隻首領也能打', async ({ page, site }, info) => {
  test.skip(!mouse(info), '和螢幕大小無關，跑一次就好');
  for (const boss of ['lava', 'forest', 'thunder', 'sand', 'frost', 'eclipse', 'stone', 'silk', 'dragon']) {
    await page.goto(`${site}&battle=${boss}&seed=242`);
    await arrived(page, 'battle');
    await page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
    const [lost, flash] = await view(page, w => {
      const { session, actors: { foe } } = w.battle, n = session.battle.state().rows[0]!.hand.length, before = session.shown.boss;
      for (let i = 0, done = false; i < n && !done; i++) for (let j = i + 1; j < n; j++) if (session.command({ kind: 'pair', seat: 0, indices: [i, j] })) { done = true; break; }
      return new Promise<[number, number]>(done => { let most = 0; const off = w.starshore.stage.onFrame(() => { most = Math.max(most, foe.flash); if (session.shown.boss < before) { off(); done([before - session.shown.boss, most]); } }); });
    });
    expect(lost, boss).toBeGreaterThan(0);
    expect(flash, boss).toBeGreaterThan(0);
  }
});

test('四人同時出招：場上的字互不重疊，也不壓到「下一招」', async ({ page, site }) => {
  await open(page, site, 'crab&seed=242');
  // 等隊友都動起來，玩家再打出五連。
  for (let i = 0; i < 60; i++) await page.clock.runFor(16);
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  const seen = await page.evaluate(() => {
    const w = window as unknown as { words: string[]; most: number; seats: Set<string>; battle: { session: { command(c: object): void } } };
    w.words = []; w.most = 0; w.seats = new Set();
    const name = (el: Element) => `${el.className}「${el.textContent}」`;
    const look = () => {
      requestAnimationFrame(look);
      const plate = document.querySelector('.foe-next')!.getBoundingClientRect(), all = [...document.querySelectorAll<HTMLElement>('.fx > *')].filter(el => !el.matches('.shout') && Number(getComputedStyle(el).opacity) > .02).map(el => ({ el, box: el.getBoundingClientRect() }));
      const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
      const own = (el: Element) => el.matches('.combo-pop, .extra');
      all.forEach(({ el, box }, i) => {
        if (hit(box, plate)) w.words.push(`${name(el)} 壓到下一招`);
        for (const other of all.slice(i + 1)) if (!(own(el) && own(other.el)) && hit(box, other.box)) w.words.push(`${name(el)} 和 ${name(other.el)}`);
      });
      const mates = all.filter(({ el }) => el.matches('.mate-hit'));
      w.most = Math.max(w.most, mates.length); for (const { el } of mates) w.seats.add(el.dataset.seat!);
    };
    look();
    w.battle.session.command({ kind: 'pair', seat: 0, indices: [10, 11] });
    return true;
  });
  expect(seen).toBe(true);
  // 網頁動畫跟著真的時間走，所以每一格也把它們推到同樣的進度。
  for (let i = 0; i < 130; i++) { await page.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = Number(a.currentTime ?? 0) + 16; } }); await page.clock.runFor(16); }
  const { words, most, seats } = await page.evaluate(() => { const w = window as unknown as { words: string[]; most: number; seats: Set<string> }; return { words: [...new Set(w.words)], most: w.most, seats: w.seats.size }; });
  expect(words).toEqual([]);
  // 三位隊友都寫過字，而且真的有同時出現的時候。
  expect(seats).toBe(3); expect(most).toBeGreaterThanOrEqual(2);
});
