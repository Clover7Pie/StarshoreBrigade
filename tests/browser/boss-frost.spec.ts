import type { Page } from '@playwright/test';
import { log, type TeamWindow, until, watch } from './battle-team';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 霜鏡九尾狐：冰封牌的圖和提醒、點了怎麼說、預覽寫出破冰幾張、打掉當場碎冰、隊友和援護斬、四招，以及從港口出發到戰後。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Card { id: number; color: number; mark?: { icon: string; locked?: boolean } | null }
interface Row { pairs: number; state: string; health: number; hand: Card[] }
interface State { phase: string; wave: number; boss: number; busySeats: number[]; rows: Row[] }
interface Plan { chain: number; freed: number; safe: boolean; hand: Card[] }
interface Frost {
  battle: {
    seat: number; rehearse(change: object): void;
    session: { battle: { state(): State; refusal(c: object): string | null }; shown: State; command(c: object): boolean };
    book: { partners(first: number): readonly number[]; read(a: number, b: number): Plan | null };
    hand: { dirty: boolean; picker: { pick: number | null; tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { action: string; length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null }; rebuild(): Promise<{ textures: number; geometries: number }> };
  seen: { mine: number; mates: number; word: string; clash: string[] };
}
const view = <T, A = undefined>(page: Page, run: (window: Frost, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));


const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.FROST_SHOTS) await page.screenshot({ path: `${process.env.FROST_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
async function fight(page: Page, site: string, change?: object, seed = 7) {
  await page.goto(`${plain(site)}&battle=frost&seed=${seed}`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  await page.waitForSelector('.battle:not(.deaf)');
}
type Pair = readonly [number, number];
interface Choice { at: Pair; ids: Pair; chain: number; freed: number; broken: number[] }
/** 所有配法，核心預覽說會破幾張，和實際上是哪幾張。破最多的排前面。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: Choice[] = [];
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (!plan) continue; const left = new Set(plan.hand.map(({ id }) => id));
    found.push({ at: [i, j], ids: [card.id, hand[j]!.id], chain: plan.chain, freed: plan.freed, broken: hand.filter(({ id, mark }) => mark?.locked && !left.has(id)).map(({ id }) => id) }); } });
  return found.sort((a, b) => b.freed - a.freed);
});
const locked = (page: Page) => view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.filter(({ mark }) => mark?.locked).map(({ id }) => id));
const send = (page: Page, at: Pair) => expect.poll(() => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices }), at), { timeout: 30_000 }).toBe(true);
const choose = (page: Page, first: number, over: number | null = null) => view(page, (w, [first, over]) => { const { hand } = w.battle; hand.picker.clear(); hand.picker.tap(first!); hand.picker.hover(over!); hand.dirty = true; }, [first, over]);
const card = (page: Page, id: number, where = '.hand:not(.rescue)') => page.locator(`${where} .hc[data-id="${id}"]`);
const loaded = (page: Page, id: number, where?: string) => expect.poll(() => card(page, id, where).locator('img.seal').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
const seal = (page: Page, id: number, where?: string) => card(page, id, where).locator('img.seal').getAttribute('src');
/** 每一格都看，把一閃而過的演出記下來。連數、傷害和「破冰」疊在一起也記。 */
const spy = (page: Page) => view(page, w => {
  const seen: Frost['seen'] = w.seen = { mine: 0, mates: 0, word: '', clash: [] };
  const all = (css: string) => [...document.querySelectorAll<HTMLElement>(css)];
  const look = () => {
    seen.mine = Math.max(seen.mine, all('.hand:not(.rescue) > .shatter').length); seen.mates = Math.max(seen.mates, all('.fx .shatter').length);
    const word = all('.fx .thaw')[0];
    if (word) seen.word = word.textContent!;
    // 剛彈出來的那一下會放大，落定之後才量
    if (word && (word.getAnimations()[0]?.currentTime as number ?? 999) > 160) {
      const a = word.getBoundingClientRect(), rail = document.querySelector('.rail')!.getBoundingClientRect();
      if (a.bottom > rail.top + 2) seen.clash.push('手牌');
      const combo = all('.fx .combo-pop')[0]?.getBoundingClientRect();
      if (combo && combo.right > a.left + 14 && combo.bottom > a.top) seen.clash.push('連數');
    }
    requestAnimationFrame(look);
  };
  look();
});
/** 搖頭只有 0.42 秒，用數的才不會漏看：每多一組晃動線算搖一次。 */
const countShakes = (page: Page) => page.evaluate(() => {
  const all = window as unknown as { shakes: number[] }; all.shakes = [];
  new MutationObserver(list => { for (const { addedNodes } of list) for (const node of addedNodes) if ((node as Element).classList?.contains('jolt')) all.shakes.push(Number((node.parentElement as HTMLElement).dataset.id)); }).observe(document.querySelector('.hand:not(.rescue)')!, { childList: true, subtree: true });
});
const shakes = (page: Page) => page.evaluate(() => (window as unknown as { shakes: number[] }).shakes);
const boxes = (page: Page, css: string) => page.locator(css).evaluateAll(list => list.filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; }));
/** 預覽列裡的東西各在各的位置，也不超出預覽列。 */
async function peekFits(page: Page) {
  const parts = await boxes(page, '.rail .peek > *'), rail = (await page.locator('.rail').boundingBox())!;
  parts.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(parts[i]!.right - .5));
  expect(Math.max(...parts.map(({ right }) => right))).toBeLessThanOrEqual(rail.x + rail.width + .5);
}

test('冰封牌有自己的圖；點了會搖頭、說怎麼破冰，原本選的那張留著，鍵盤也一樣', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  await expect.poll(() => view(page, w => w.starshore.stage.current)).toBe('frost');
  const ice = await locked(page), free = (await pairs(page))[0]!.ids[0];
  expect(ice).toHaveLength(4);
  for (const id of ice) await loaded(page, id);
  expect(await page.locator('.battle').innerText()).not.toContain('🔒');
  await expect(card(page, ice[0]!)).toHaveAttribute('aria-label', /冰封，不能直接配/);
  await choose(page, free);
  await countShakes(page);
  // 牌還在往上移時量到的位置會按到別張，hover 會等它停穩
  await card(page, ice[0]!).hover();
  // 夥伴的第一句提醒正等著說，不能搶在「為什麼不行」前面
  await page.evaluate(() => { const all = window as unknown as { said: string[] }, sr = document.querySelector('.battle .sr')!; all.said = []; new MutationObserver(() => all.said.push(sr.textContent!)).observe(sr, { childList: true }); });
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => (window as unknown as { said: string[] }).said[0])).toBe('不能配，連消或援護斬破冰');
  await shot(page, '點冰封牌');
  expect(await view(page, w => w.battle.hand.picker.pick)).toBe(free);
  // 按久一點才放開也只搖一次
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual(['不能配，連消或援護斬破冰']);
  await page.mouse.up();
  await expect(card(page, ice[0]!)).not.toHaveClass(/nope/);
  expect(await shakes(page)).toEqual([ice[0]]);
  await expect(page.locator('.hc .jolt')).toHaveCount(0);
  // 沒選牌的時候看得到同一句提示
  await view(page, w => { w.battle.hand.picker.clear(); w.battle.hand.dirty = true; });
  await card(page, ice[1]!).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => shakes(page)).toEqual([ice[0], ice[1]]);
  await expect(page.locator('.toast')).toHaveText('不能配，連消或援護斬破冰');
  await expect(page.locator('.toast')).toBeVisible();
  expect(await view(page, w => w.battle.hand.picker.pick)).toBeNull();
});

test('選第一張時標出破冰幾張，冰裡的花色不變灰；預覽時會破的冰先裂開，張數和核心相同', async ({ page, site }) => {
  await fight(page, site);
  const best = (await pairs(page))[0]!;
  expect(best.freed).toBeGreaterThan(0); expect(best.freed).toBe(best.broken.length);
  const whole = await seal(page, best.broken[0]!);
  await choose(page, best.ids[0]);
  await expect(card(page, best.ids[1]).locator('.link')).toHaveText(new RegExp(`^${best.chain} 連(破冰)?${best.freed}$`));
  await expect(card(page, best.ids[1])).toHaveAttribute('aria-label', new RegExp(`破冰 ${best.freed} 張`));
  // 變暗的冰封牌只壓暗，沒有那層灰藍色
  const dim = card(page, best.broken[0]!);
  await expect(dim).toHaveClass(/dim/);
  await expect.poll(() => dim.locator('.face').evaluate(el => getComputedStyle(el, '::after').opacity)).toBe('0');
  expect(await dim.locator('.face img').evaluate(el => getComputedStyle(el).filter)).toContain('brightness');
  // 標籤不蓋到上一排的牌，也不碰到戰況列
  const rail = (await page.locator('.rail').boundingBox())!;
  for (const { top } of await boxes(page, '.hc.frees .link')) expect(top).toBeGreaterThan(rail.y + rail.height);
  await shot(page, '選第一張');
  await choose(page, best.ids[0], best.ids[1]);
  await expect(page.locator('.rail .peek .freed')).toHaveText(new RegExp(`^(破冰 )?${best.freed}$`));
  await peekFits(page);
  for (const id of best.broken) { expect(await seal(page, id)).not.toBe(whole); await loaded(page, id); await expect(card(page, id)).toHaveAttribute('aria-label', /這一招會破/); }
  await expect(page.locator('.battle .sr')).toHaveText(new RegExp(`破冰 ${best.freed} 張`));
  await shot(page, '預覽');
  await choose(page, best.ids[0]);
  await expect.poll(() => seal(page, best.broken[0]!)).toBe(whole);
});

test('連消破冰：冰當場碎開，「破冰」寫在戰場上，不蓋手牌也不疊到連數；隊友破冰也看得到', async ({ page, site }) => {
  await fight(page, site);
  await spy(page);
  const best = (await pairs(page))[0]!;
  await send(page, best.at);
  await expect.poll(() => view(page, w => w.seen.mine), { timeout: 20_000 }).toBeGreaterThan(0);
  await expect.poll(() => view(page, w => w.seen.word), { timeout: 20_000 }).toMatch(/^破冰/);
  await expect(page.locator('.hand > .shatter')).toHaveCount(0);
  await expect(page.locator('.fx .thaw')).toHaveCount(0);
  await expect.poll(() => view(page, w => w.seen.mates), { timeout: 60_000 }).toBeGreaterThan(0);
  expect(await view(page, w => w.seen.clash)).toEqual([]);
});

test('快碎的冰封牌正好被點到：搖頭讓給碎開的動作，不會搖著消失', async ({ page, site }) => {
  // 守住了也能繼續配，出招途中點冰封牌才會搖頭
  await fight(page, site + '&follow=ask');
  const best = (await pairs(page))[0]!;
  // 出招前就一直點，碎開那一刻才一定正在搖
  await page.evaluate(id => {
    const seen = (window as unknown as { met: object }).met = { poked: 0, burst: 0, stuck: 0 } as { poked: number; burst: number; stuck: number };
    const look = () => {
      const card = document.querySelector<HTMLElement>(`.hand:not(.rescue) .hc[data-id="${id}"]`);
      if (card && !card.matches('.burst, .nope')) { card.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })); if (card.classList.contains('nope')) seen.poked++; }
      if (card?.classList.contains('burst')) { seen.burst++; if (card.matches('.nope') || card.querySelector('.jolt') || getComputedStyle(card).animationName === 'nope') seen.stuck++; }
      requestAnimationFrame(look);
    };
    look();
  }, best.broken[0]!);
  await send(page, best.at);
  const met = () => page.evaluate(() => (window as unknown as { met: { poked: number; burst: number; stuck: number } }).met);
  await expect.poll(async () => (await met()).burst, { timeout: 20_000 }).toBeGreaterThan(0);
  expect((await met()).poked).toBeGreaterThan(0);
  expect((await met()).stuck).toBe(0);
});

test('援護斬可以直接斬冰封的牌：先裂開、寫破冰幾張，斬下去碎冰從她身邊散開', async ({ page, site }) => {
  // 種子 124：玩家先不動，夜月（3）等援護，第三張是冰封牌，斬下去打 3 連
  await page.goto(`${plain(site)}&battle=frost&seed=124`);
  await arrived(page, 'battle');
  await canPick(page);
  await watch(page);
  await until(page, battle => battle.options(3).aid === null);
  await page.getByRole('button', { name: /^夜月求援/ }).click({ timeout: 30_000 });
  const ice = page.locator('.rescue .hc').nth(2), peek = page.locator('.rail .peek');
  await expect(ice).toHaveClass(/cased/);
  await expect(ice.locator('.link')).toHaveText(/^3 連(破冰)?1$/);
  await shot(page, '援護選牌');
  const whole = await ice.locator('img.seal').getAttribute('src');
  await ice.click();
  await expect(peek.locator('.freed')).toHaveText(/^(破冰 )?1$/);
  await peekFits(page);
  await expect(ice.locator('img.seal')).not.toHaveAttribute('src', whole!);
  await shot(page, '援護預覽');
  await spy(page);
  await view(page, w => (w as unknown as TeamWindow).battle.session.resume('test'));
  await ice.click();
  expect((await log(page)).at(-1)).toEqual({ kind: 'aid', seat: 3, indices: [2] });
  await expect.poll(() => view(page, w => w.seen.mates), { timeout: 20_000 }).toBeGreaterThan(0);
  if (process.env.FROST_SHOTS) await shot(page, '援護破冰');
});

test('夥伴提醒冰封牌怎麼破；第四形態另外提醒鏡牌', async ({ page, site, isMobile }) => {
  await fight(page, site);
  const words = page.locator('.whisper .note');
  await expect(words).toBeVisible({ timeout: 20_000 });
  await expect(words).toContainText('連消');
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shot(page, '破冰提醒');
  if (!isMobile) return;
  await fight(page, site, { boss: 100 });
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ color }) => color === 4))).toBe(true);
  await expect(words).toContainText('鏡牌', { timeout: 40_000 });
  await expect(page.getByRole('button', { name: /^鏡牌/ }).first()).toBeAttached();
});

test('最小的手機、減少動態：標籤不出界，冰不動也看得出碎了', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { boss: 100 });
  await spy(page);
  const best = (await pairs(page))[0]!;
  expect(best.freed).toBeGreaterThan(0);
  await choose(page, best.ids[0], best.ids[1]);
  await expect(page.locator('.rail .peek .freed')).toBeVisible();
  await peekFits(page);
  await choose(page, best.ids[0]);
  await expect(card(page, best.ids[1]).locator('.link')).toBeVisible();
  // 花色在牌的正中間，標籤蓋不到
  const [link] = await boxes(page, `.hc[data-id="${best.ids[1]}"] .link`), at = (await card(page, best.ids[1]).boundingBox())!;
  expect(link!.top).toBeGreaterThan(at.y + at.height / 2);
  const rail = (await page.locator('.rail').boundingBox())!;
  for (const { top } of await boxes(page, '.hc.frees .link')) expect(top).toBeGreaterThan(rail.y + rail.height);
  await view(page, w => w.battle.hand.picker.clear());
  await send(page, best.at);
  await expect.poll(() => view(page, w => w.seen.mine), { timeout: 20_000 }).toBeGreaterThan(0);
  expect(await view(page, w => w.seen.clash)).toEqual([]);
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=frost') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('frost');
  for (const act of ['fang', 'mirror', 'blizzard', 'zero']) {
    const hits = await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; w.boss.seek(length); return w.boss.heard.filter(([who, moment]) => who === act && moment === 'hit').length; }, act);
    expect(hits, act).toBe(1);
  }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
  const left = () => view(page, async w => { const { textures, geometries } = await w.starshore.rebuild(); return { textures, geometries }; }), first = await left(), again = await left();
  expect(again).toEqual(first);
});

const everyone = ['chidori', 'homura', 'yukino', 'yozuki'], won = { seen: true, wins: 1 };
const save = { version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, story: ['prologue', 'before:crab', 'after:crab', 'join:yukino', 'before:stone', 'after:stone', 'join:yozuki', 'before:forest', 'after:forest'], crab: won, stone: won, forest: won };
async function port(page: Page, site: string, data: object, replay = false) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text, replay]) => { if (localStorage.getItem(key!)) return; localStorage.setItem(key!, text!); if (replay) localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, whole({ ...save, ...data }), replay ? '1' : ''] as const);
  await page.goto(plain(site));
  await arrived(page, 'title');
  await startButton(page).click();
}
/** 一句一句看完，回傳每個人說了什麼。 */
async function read(page: Page, id: string, name: string) {
  const story = page.locator(`.story[data-story=${id}]`), heard: string[] = [];
  await expect(story).toBeVisible({ timeout: 40_000 });
  for (let i = 0; i < 40 && await story.count(); i++) {
    const text = (await story.innerText({ timeout: 2000 }).catch(() => '')).replace(/\s+/g, '');
    if (text && heard.at(-1) !== text) { heard.push(text); await page.waitForTimeout(500); if (await story.count()) { await expectTidy(page, { ignore: '.story-tap' }); await shot(page, `${name}-${heard.length}`); } }
    await page.locator('.story-tap').click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  return heard.join('\n');
}

test('公告卡、港口用新的小圖；從港口出發，看完戰前開打，打贏接著看戰後', async ({ page, site }) => {
  await port(page, site, { pending: ['unlock:frost'], lava: won }, true);
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('九尾狐', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/);
  await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐，霜鏡九尾狐/ }).click();
  const before = await read(page, 'before-frost', '戰前');
  expect(before).toContain('連消接過去冰就碎了'); expect(before).toContain('援護斬');
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('霜鏡九尾狐');
  // 同一場只剩最後一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await canPick(page);
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await page.waitForTimeout(600); await shot(page, '打贏後平靜');
  const results = page.locator('.results');
  await expect(results).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 30 && !await page.locator('.story[data-story=after-frost]').count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  const after = await read(page, 'after-frost', '戰後');
  expect(after).toContain('是機器'); expect(after).toContain('我來關');
});
