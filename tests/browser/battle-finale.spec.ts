import { saveDrawing } from './drawing';
import type { Page, TestInfo } from '@playwright/test';
import type { Entry } from '../../src/game/core';
import type { BattleSession, Cue } from '../../src/game/battle/session';
import { expect, stats, test } from './shell-site';

// 登場、換階、最後一擊三段大場面。時鐘由測試推進，一格 16 毫秒，不受電腦快慢影響。
interface Show {
  battle: { session: BattleSession; seat: number; actors: { fighters: { down: boolean; body: { player: { action: string } } }[]; drama: { playing: string | null; past: number }; bare: boolean; opening: boolean; changing: boolean; won: boolean; effects: { veil: { mesh: { visible: boolean } } } }; rehearse(change: object): void };
  starshore: { stage: { onFrame(run: (ms: number) => void): () => void; calm: boolean; paused: boolean; burst: { left: number } | null; camera: { position: { toArray(): number[] }; fov: number; view: { offsetX: number; offsetY: number } | null }; renderer: { render(): void }; hold(why: string): void; resume(why: string): void; standees: Set<unknown> }; rebuild(): Promise<unknown>; nav: { back(): void; open(id: string): void } };
  log: string[]; scenes: { name: string; ms: number }[]; views: string[]; glare: number; killer: string;
}
type Scene = 'opening' | 'evolve' | 'finish';
type Way = 'play' | 'skip';
const view = <T, A = undefined>(page: Page, run: (window: Show, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
const walk = (page: Page, ms: number) => page.clock.runFor(ms);
const mouse = (info: TestInfo) => info.project.name === '桌面滑鼠';
test.describe.configure({ timeout: 240_000 });

let noise: string[];
const listen = (page: Page) => page.on('console', message => { if (['error', 'warning'].includes(message.type()) && !/GPU stall|GL Driver/.test(message.text())) noise.push(message.text()); });
test.beforeEach(({ page }) => { noise = []; listen(page); });
test.afterEach(() => expect(noise, '主控台不能有錯誤或警告').toEqual([]));

/** 一格一格走，走到 done 成立的那一格就停。 */
async function until<A>(page: Page, what: string, done: (window: Show, input: A) => boolean, input?: A, most = 30_000, step = 16) {
  for (let past = 0; past <= most; past += step) { if (await view(page, done as (window: Show, input: A | undefined) => boolean, input)) return past; await walk(page, step); }
  throw Error(`等不到：${what}`);
}
/** 載入要等真的網路，時鐘慢慢推。揭開畫面的那一格停下來。 */
async function ready(page: Page) {
  for (let i = 0; i < 1500; i++) { if (await page.evaluate(() => document.documentElement.dataset.screen === 'battle')) return; await walk(page, 32); await new Promise(done => setTimeout(done, 10)); }
  throw Error('進不了戰鬥');
}
async function open(page: Page, site: string, query: string, change?: object) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1008);
  await page.goto(`${site}&battle=${query}`);
  await ready(page);
  if (change) await again(page, change);
}
/** 重建同一場，可以順便改首領的血。打贏之後就改不了了，要先重建一次。 */
async function again(page: Page, change?: object) {
  await view(page, (w, change) => { if (change) w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change);
  await ready(page);
}
/** 記下每一段大場面演了多久、鏡頭去過哪裡、有沒有閃光或壓暗。 */
const watch = (page: Page) => view(page, w => {
  const { battle: { actors }, starshore: { stage } } = w;
  w.scenes = []; w.views = []; w.glare = 0;
  let before: string | null = null;
  stage.onFrame(ms => {
    const { playing } = actors.drama, { position, fov, view } = stage.camera;
    if (playing) { if (playing !== before) w.scenes.push({ name: playing, ms: 0 }); w.scenes.at(-1)!.ms += ms; }
    before = playing;
    const at = JSON.stringify([position.toArray(), fov, view?.offsetX, view?.offsetY]);
    if (!w.views.includes(at)) w.views.push(at);
    if (actors.effects.veil.mesh.visible || stage.burst && stage.burst.left > 0) w.glare++;
  });
});
const press = (page: Page) => view(page, () => { document.querySelector('.battle')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
/** 整隊交給電腦，援護一律保留。idle 是玩家那一席不交出去，站著不動。 */
const automatic = (page: Page, idle = false) => view(page, (w, idle) => {
  const { session } = w.battle;
  if (!idle) session.command({ kind: 'delegate', seat: 0 });
  w.starshore.stage.onFrame(() => { if (session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); });
}, idle);
/** 玩家打出連數最多的那一對。 */
const strike = (page: Page) => view(page, w => {
  const { session, seat } = w.battle, { battle } = session, n = battle.state().rows[seat]!.hand.length;
  let best: { chain: number; indices: number[] } | null = null;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const plan = i === j ? null : battle.previewPair(seat, i, j); if (plan && (!best || plan.chain > best.chain)) best = { chain: plan.chain, indices: [i, j] }; }
  return session.command({ kind: 'pair', seat, indices: best!.indices } as never);
});
const held = (page: Page) => view(page, w => [...(w.battle.session as unknown as { held: Set<string> }).held]);
const kinds = (page: Page) => view(page, () => [...document.querySelectorAll<HTMLElement>('.titles .title')].map(el => `${el.dataset.kind}：${el.querySelector('.big')?.textContent}`));

/** 首領血量剛好在第二階的門檻上面，打一下就換階。 */
const brink = { boss: 652 };
/** 走到某一段大場面剛開始的那一格。 */
async function reach(page: Page, site: string, scene: Scene) {
  await open(page, site, 'crab&seed=242', scene === 'evolve' ? brink : scene === 'finish' ? { boss: 12 } : undefined);
  await watch(page);
  if (scene !== 'opening') { await press(page); await walk(page, 64); await automatic(page); }
  await until(page, scene, (w, scene) => w.battle.actors.drama.playing === scene, scene);
}

// ── 登場 ──

test('登場：介面先收起來，演完牌才發下來；大約兩秒', async ({ page, site }) => {
  await open(page, site, 'crab&seed=242&crew=1');
  await watch(page);
  expect(await view(page, w => [w.battle.actors.bare, w.battle.session.holding('cast'), w.battle.session.battle.time])).toEqual([true, true, 0]);
  await until(page, '名牌', () => !!document.querySelector('.title[data-kind=name]:not(.faint)'));
  expect(await kinds(page)).toEqual(['name：潮甲巨蟹']);
  await until(page, '介面回來', w => !w.battle.actors.bare);
  await until(page, '可以出牌', () => document.querySelector<HTMLElement>('.battle')!.dataset.state === 'pick');
  const [scene, ...more] = await view(page, w => w.scenes);
  expect(more).toEqual([]);
  expect(scene!.name).toBe('opening'); expect(scene!.ms).toBeGreaterThan(1500); expect(scene!.ms).toBeLessThan(2900);
  expect(await held(page)).toEqual([]);
  expect(await strike(page)).toBe(true);
});

test('登場點一下就能出牌；下一波、重試都不重播', async ({ page, site }) => {
  await open(page, site, 'crab&seed=242', { seats: { 0: { health: 3 } } });
  await watch(page);
  await until(page, '開始登場', w => w.battle.actors.drama.past > 300);
  await page.mouse.click(200, 120);
  await walk(page, 16);
  expect(await view(page, w => [w.battle.actors.bare, w.battle.actors.drama.playing, document.querySelector<HTMLElement>('.battle')!.dataset.state])).toEqual([false, null, 'pick']);
  expect(await held(page)).toEqual([]);
  // 故意打得差，讓玩家倒下。
  await view(page, w => {
    const { session } = w.battle, { battle } = session;
    w.starshore.stage.onFrame(() => {
      if (session.shown.phase !== 'play' || session.holding('cast') || session.shown.wave > 1) return;
      for (const kind of ['keep-aid', 'finish', 'settle'] as const) { const order = { kind, seat: 0 } as never; if (battle.refusal(order) === null) { session.command(order); return; } }
      if (battle.refusal({ kind: 'pair', seat: 0, indices: [] }) !== 'pick-two') return;
      const n = battle.state().rows[0]!.hand.length;
      let worst: number[] | null = null, least = 99;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const plan = battle.previewPair(0, i, j); if (plan && plan.chain < least) { least = plan.chain; worst = [i, j]; } }
      if (worst) session.command({ kind: 'pair', seat: 0, indices: worst });
    });
  });
  await until(page, '玩家倒下', w => !w.battle.session.shown.rows[0]!.health, undefined, 60_000, 96);
  await until(page, '重試鈕', () => !!document.querySelector('.results[data-armed]'), undefined, 10_000, 96);
  await page.locator('.results [data-act=retry]').dispatchEvent('click');
  await walk(page, 1500);
  expect(await view(page, w => [w.battle.actors.bare, w.battle.session.holding('cast'), w.battle.session.shown.rows[0]!.health > 0])).toEqual([false, false, true]);
  expect((await view(page, w => w.scenes)).map(({ name }) => name)).toEqual(['opening']);
});

// ── 換階 ──

test('換階接在扣血之後，演的時候不給「下一波」；大約一秒，點一下就跳過', async ({ page, site }) => {
  await reach(page, site, 'evolve');
  // 傷害先看清楚了才開始。
  expect(await view(page, w => [w.battle.session.shown.phase, w.battle.actors.changing, document.querySelectorAll('.next-go:not([disabled])').length])).toEqual(['end', true, 0]);
  await until(page, '名稱大字', () => !!document.querySelector('.title[data-kind=form]'));
  expect((await kinds(page))[0]).toMatch(/^form：.+/);
  await until(page, '演完', w => !w.battle.actors.changing);
  await until(page, '下一波', () => !!document.querySelector('.next-go'), undefined, 1500);
  const scene = (await view(page, w => w.scenes)).at(-1)!;
  expect(scene.name).toBe('evolve'); expect(scene.ms).toBeGreaterThan(950); expect(scene.ms).toBeLessThan(1500);
  expect(await held(page)).toEqual([]);
  // 再來一次，這次不等。
  await again(page, brink);
  await watch(page); await press(page); await walk(page, 64); await automatic(page);
  await until(page, '換階', w => w.battle.actors.drama.playing === 'evolve' && w.battle.actors.drama.past > 300);
  await press(page); await walk(page, 32);
  expect(await view(page, w => [w.battle.actors.changing, w.battle.actors.bare])).toEqual([false, false]);
  // 首領也一起跳到最後，不會在介面回來後還在演。
  expect(await view(page, w => (w.battle.actors as unknown as { foe: { boss: { player: { action: string } } } }).foe.boss.player.action)).not.toMatch(/^evolve/);
  expect(await kinds(page)).toEqual([]);
});

// ── 最後一擊 ──

/** 誰打出最後一刀。血量是挑過的，剛好死在那一下。 */
const killers = [
  { who: '玩家', query: 'crab&seed=32&crew=1', boss: 24, last: 'hit 0' },
  { who: '隊友', query: 'crab&seed=242', boss: 12, last: 'hit [123]' },
  { who: '反擊', query: 'crab&seed=5', boss: 115, last: 'counter' },
  { who: '合力攻擊', query: 'thunder&seed=1', boss: 130, last: 'team-hit' },
  { who: '追擊', query: 'crab&seed=242', boss: 92, last: 'pursuit' },
] as const;
for (const { who, query, boss, last } of killers) test(`${who}打出最後一刀：演完停在勝利，跳過也一樣`, async ({ page, site }) => {
  const run = async (way: Way) => {
    await watch(page);
    await press(page); await walk(page, 64);
    await view(page, w => { w.killer = ''; w.battle.session.on((cue: Cue) => { if (cue.kind !== 'step' || w.killer || w.battle.session.shown.boss) return; w.killer = cue.step.kind + (cue.entry.type === 'move' ? ' ' + cue.entry.seat : ''); }); });
    if (who === '玩家') expect(await strike(page)).toBe(true); else await automatic(page, who === '隊友');
    await until(page, '最後一擊', w => w.battle.actors.drama.playing === 'finish');
    if (way === 'skip') { await until(page, '可以跳過', w => w.battle.actors.drama.past > 560); await press(page); await walk(page, 32); expect(await view(page, w => w.battle.actors.drama.playing)).toBe(null); }
    await until(page, '演完', w => !w.battle.actors.drama.playing && w.battle.actors.won, undefined, 8000);
    const ms = (await view(page, w => w.scenes)).at(-1)!.ms;
    // 大字先留一下，再換成結算。
    const titles = await kinds(page), covered = await page.locator('.results').count();
    await walk(page, 6000);
    return { ms, covered, titles, killer: await view(page, w => w.killer), end: { left: await kinds(page), sheet: await page.locator('.results.win[data-armed]').count(), held: await held(page), ...await view(page, w => ({ won: w.battle.actors.won, bare: w.battle.actors.bare, boss: w.battle.session.shown.boss, action: w.battle.actors.fighters.map(({ body }) => body.player.action), look: document.querySelector('.battle')!.classList.contains('won'), next: document.querySelectorAll('.next-go').length })) } };
  };
  await open(page, site, query, { boss });
  const full = await run('play');
  await again(page);
  const cut = await run('skip');
  expect(full.killer).toMatch(new RegExp('^' + last)); expect(cut.killer).toBe(full.killer);
  for (const { titles, covered } of [full, cut]) expect([titles, covered]).toEqual([['win：討伐成功！'], 0]);
  expect(full.end).toMatchObject({ left: [], sheet: 1, next: 0, held: ['won'], won: true, bare: false, boss: 0, look: true });
  expect(full.end.action.every(action => action === 'win')).toBe(true);
  // 看不見的按鈕也不能按、不能用 Tab 選到，只剩結算的。
  expect(await view(page, () => [...document.querySelectorAll<HTMLElement>('.battle button')].filter(el => el.checkVisibility({ visibilityProperty: true })).filter(el => !el.closest('.results')).length)).toBe(0);
  expect(cut.end).toEqual(full.end);
  expect(full.ms).toBeGreaterThan(2500); expect(full.ms).toBeLessThan(5500); expect(cut.ms).toBeLessThan(700);
});

// ── 規則不受演出影響 ──

type Mode = '一般' | '簡化' | '2 倍速' | '全部跳過';
/** 自動打到分出勝負，傳回整場的演出清單和最後的戰況。操作只在規則時間的固定刻度下，各種速度才比得起來。 */
async function whole(page: Page, site: string, mode: Mode) {
  await page.emulateMedia({ reducedMotion: mode === '簡化' ? 'reduce' : 'no-preference' });
  await open(page, site, 'crab&seed=5', { boss: 480 });
  await watch(page);
  await view(page, (w, mode) => {
    const { session } = w.battle, { battle } = session, { stage } = w.starshore, tapped = document.querySelector('.battle')!;
    // 這裡只看規則，不用真的畫。
    stage.renderer.render = () => {};
    w.log = [];
    let ended = 0, begun = 0;
    session.on((cue: Cue) => { if (cue.kind === 'end') ended = cue.entry.at; if (cue.kind === 'wave') begun = cue.entry.at; });
    if (mode === '2 倍速') session.speed = 2;
    const advance = battle.advance.bind(battle), command = battle.command.bind(battle), keep = (show: readonly Entry[]) => { for (const entry of show) w.log.push(JSON.stringify(entry)); };
    battle.advance = ms => { const show = advance(ms); keep(show); return show; };
    // 介面自己請隊友等一下的指令（aim）是看到的那一格送的，倍速不同會差一格，不算玩家的操作。
    battle.command = order => { const done = command(order); if (order.kind !== 'aim') w.log.push(JSON.stringify([order.kind, done.accepted, battle.time])); keep(done.show); return done; };
    stage.onFrame(() => {
      if (mode === '全部跳過') tapped.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      if (session.holding('cast') || session.holding('strike') || !session.shown.boss || Math.round(battle.time) % 32) return;
      // 這一波結束之後規則時間照走。固定過這麼久才按下一波，換階一定演得完，各種演法也都在同一刻按。
      if (battle.time < (session.shown.phase === 'end' ? ended + 3200 : begun + 64)) return;
      for (const kind of ['keep-aid', 'next', 'finish', 'settle'] as const) { const order = { kind, seat: 0 } as never; if (battle.refusal(order) === null && (kind !== 'next' || session.shown.phase === 'end')) { session.command(order); return; } }
      if (battle.refusal({ kind: 'pair', seat: 0, indices: [] }) !== 'pick-two') return;
      const n = battle.state().rows[0]!.hand.length;
      let best: number[] | null = null, most = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const plan = i === j ? null : battle.previewPair(0, i, j); if (plan && plan.chain > most) { most = plan.chain; best = [i, j]; } }
      if (best) session.command({ kind: 'pair', seat: 0, indices: best });
    });
  }, mode);
  const over = (w: Show) => !w.battle.session.shown.boss || w.battle.session.shown.rows.some(({ health }) => !health);
  for (let i = 0; i < 120 && !await view(page, over); i++) await walk(page, 1000);
  await walk(page, 7000);
  return { over: await view(page, over), held: await held(page), ...await view(page, w => ({ calm: w.starshore.stage.calm, log: w.log, scenes: w.scenes, won: w.battle.actors.won, shown: JSON.stringify({ ...w.battle.session.shown, busySeats: 0 }), core: JSON.stringify({ ...w.battle.session.battle.state(), busySeats: 0 }) })) };
}
test('同一場用一般、簡化、2 倍速、全部跳過打完，每一步和結果完全相同', async ({ page, site, browser }) => {
  const runs = new Map<Mode, Awaited<ReturnType<typeof whole>>>();
  for (const mode of ['一般', '簡化', '2 倍速', '全部跳過'] as const) {
    const context = await browser.newContext({ viewport: page.viewportSize()! });
    await saveDrawing(context);
    const tab = await context.newPage();
    listen(tab);
    runs.set(mode, await whole(tab, site, mode));
    await context.close();
  }
  const full = runs.get('一般')!, names = full.scenes.map(({ name }) => name);
  expect(full.log.length).toBeGreaterThan(12);
  // 三段都真的演到了，登場和最後一擊各只有一次。
  expect(names[0]).toBe('opening'); expect(names.at(-1)).toBe('finish'); expect(names.slice(1, -1).length).toBeGreaterThan(0);
  expect(new Set(names.slice(1, -1))).toEqual(new Set(['evolve']));
  for (const [mode, run] of runs) {
    expect(run.calm, mode).toBe(mode === '簡化');
    expect([run.over, run.won, run.held], mode).toEqual([true, true, ['won']]);
    const other = run.log.findIndex((line, i) => line !== full.log[i]);
    expect(run.log[other], `${mode}：第 ${other} 步開始不同`).toBe(full.log[other]);
    expect(run.log.length, mode).toBe(full.log.length);
    expect(run.core, mode).toBe(full.core); expect(run.shown, mode).toBe(run.core);
    expect(run.scenes.map(({ name }) => name), mode).toEqual(names);
  }
  const total = (mode: Mode) => runs.get(mode)!.scenes.reduce((sum, { ms }) => sum + ms, 0);
  // 跳過真的有跳到，2 倍速真的演得比較快。
  expect(total('全部跳過')).toBeLessThan(total('一般') * .35);
  expect(total('2 倍速') / total('一般')).toBeCloseTo(.5, 1);
});

test('簡化演出：三段大場面鏡頭都不動、不閃光、不壓暗，大字照樣看得到', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const scene of ['opening', 'evolve', 'finish'] as const) {
    if (scene === 'opening') await reach(page, site, scene);
    else { await again(page, scene === 'evolve' ? brink : { boss: 12 }); await watch(page); await press(page); await walk(page, 64); await automatic(page); await until(page, scene, (w, scene) => w.battle.actors.drama.playing === scene, scene); }
    const seen = new Set<string>();
    for (let i = 0; i < 400 && await view(page, w => w.battle.actors.drama.playing !== null); i++) { for (const kind of await kinds(page)) seen.add(kind.split('：')[0]!); await walk(page, 32); }
    expect([...seen], scene).toContain({ opening: 'name', evolve: 'form', finish: 'win' }[scene]);
    expect(await view(page, w => w.views.length), scene).toBe(1);
    expect(await view(page, w => w.glare), scene).toBe(0);
  }
});

// ── 演到一半被打斷 ──

for (const scene of ['opening', 'evolve', 'finish'] as const) test(`${{ opening: '登場', evolve: '換階', finish: '最後一擊' }[scene]}演到一半：切到背景、轉直拿、重建、離開都不會卡住`, async ({ page, site }, info) => {
  await reach(page, site, scene);
  await walk(page, 208);
  const now = () => view(page, w => [w.battle.actors.drama.playing, w.battle.actors.drama.past, w.battle.session.battle.time]);
  const frozen = async (stop: () => Promise<unknown>, go: () => Promise<unknown>) => {
    // 轉螢幕的通知要等真的時間，不只是走時鐘。
    const until = async (paused: boolean) => expect.poll(async () => { await walk(page, 16); return view(page, w => w.starshore.stage.paused); }).toBe(paused);
    await stop(); await until(true);
    const before = await now();
    await walk(page, 5000);
    expect(await now()).toEqual(before); expect(before[0]).toBe(scene);
    await go(); await until(false); await walk(page, 64);
    // 回來從同一格接著演，不補播。
    const after = await now();
    expect(after[1]).toBeGreaterThan(before[1] as number); expect(after[1] as number - (before[1] as number)).toBeLessThan(200);
  };
  await frozen(() => view(page, w => w.starshore.stage.hold('background')), () => view(page, w => w.starshore.stage.resume('background')));
  if (!mouse(info)) { const size = page.viewportSize()!; await frozen(() => page.setViewportSize({ width: size.height, height: size.width }), () => page.setViewportSize(size)); }
  await until(page, '演完', w => w.battle.actors.drama.playing === null, undefined, 8000);
  await walk(page, 1500);
  expect(await held(page)).toEqual(scene === 'finish' ? ['won'] : []);
  // 演到一半重建：新的這一場從頭來，照樣能打。
  await again(page);
  await reachAgain(page, scene);
  await walk(page, 208);
  await again(page); await again(page, { boss: 900 });
  await press(page); await walk(page, 64);
  expect(await held(page)).toEqual([]);
  expect(await strike(page)).toBe(true);
  const blood = await view(page, w => w.battle.session.shown.boss);
  await until(page, '扣血', (w, blood) => w.battle.session.shown.boss < blood, blood);
  // 演到一半離開：東西都收走，也沒有留下錯誤。
  await again(page, scene === 'evolve' ? brink : scene === 'finish' ? { boss: 12 } : { boss: 900 });
  await reachAgain(page, scene);
  await walk(page, 208);
  const people = await view(page, w => w.starshore.stage.standees.size);
  await view(page, w => w.starshore.nav.back());
  for (let i = 0; i < 400 && await page.evaluate(() => ['battle', ''].includes(document.documentElement.dataset.screen ?? '')); i++) { await walk(page, 32); await new Promise(done => setTimeout(done, 10)); }
  expect(await page.evaluate(() => document.documentElement.dataset.screen)).not.toBe('battle');
  expect(await page.evaluate(() => document.querySelectorAll('.battle').length)).toBe(0);
  expect(await view(page, w => w.starshore.stage.standees.size)).toBeLessThan(people);
  // 沒有把鏡頭留在特寫的位置，也沒有留下停住舞台的理由。
  expect(await view(page, w => w.starshore.stage.paused)).toBe(false);
});
/** 重建之後再走到同一段。 */
async function reachAgain(page: Page, scene: Scene) {
  if (scene !== 'opening') { await press(page); await walk(page, 64); await automatic(page); }
  await until(page, scene, (w, scene) => w.battle.actors.drama.playing === scene, scene);
}

test('從登場打到勝利再離開，連續三次，用掉的資源不會越來越多', async ({ page, site }) => {
  await open(page, site, 'crab&seed=242', { boss: 12 });
  const battles = [], outside = [], count = async () => { const { textures, geometries, programs } = await stats(page) as Awaited<ReturnType<typeof stats>> & { programs: number }; return { textures, geometries, programs, people: await view(page, w => w.starshore.stage.standees.size) }; };
  for (let i = 0; i < 3; i++) {
    if (i) { await view(page, w => w.starshore.nav.open('battle')); await ready(page); }
    await until(page, '登場演完', w => !w.battle.actors.opening && !w.battle.actors.bare && !w.battle.session.holding('cast'), undefined, 8000, 64);
    const { programs } = await count();
    await automatic(page);
    await until(page, '勝利', w => w.battle.actors.won && !w.battle.actors.drama.playing, undefined, 30_000, 64);
    await walk(page, 2000);
    const end = await count();
    // 打到最後都不用再編譯新的著色器。
    expect(end.programs).toBe(programs);
    battles.push(end);
    await view(page, w => w.starshore.nav.back());
    let last = '', same = 0;
    while (same < 6) { await walk(page, 500); await new Promise(done => setTimeout(done, 200)); const text = JSON.stringify(await count()); same = text === last ? same + 1 : 0; last = text; }
    outside.push(last);
  }
  expect(battles[1]).toEqual(battles[0]); expect(battles[2]).toEqual(battles[0]);
  expect(outside[1]).toEqual(outside[0]); expect(outside[2]).toEqual(outside[0]);
});
