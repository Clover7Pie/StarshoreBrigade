import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 金沙帝蠍：牌列上的流沙範圍和方向、預覽「流沙後」、第一對打完的移動演出和收乾淨、換人和重來、減少動態、四招，以及從港口出發到戰後。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Card { id: number; color: number; mark?: { icon: string } | null }
interface State { phase: string; wave: number; boss: number; rows: { pairs: number; state: string; hand: Card[] }[] }
interface Plan { chain: number; moved: number[]; hand: Card[]; defeats: boolean }
interface Seen { flows: number; calm: number; belts: number; mounds: number; words: string[]; spans: number[]; clash: string[]; late: number }
interface Sand {
  battle: {
    seat: number; rehearse(change: object): void;
    session: { speed: number; battle: { state(): State; refusal(c: object): string | null }; shown: State; command(c: object): boolean; hold(why: string): void; resume(why: string): void };
    book: { partners(first: number): readonly number[]; read(a: number, b: number): Plan | null };
    hand: { dirty: boolean; picker: { pick: number | null; tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { action: string; length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null }; rebuild(): Promise<{ textures: number; geometries: number }> };
  seen: Seen;
}
const view = <T, A = undefined>(page: Page, run: (window: Sand, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.SAND_SHOTS) await page.screenshot({ path: `${process.env.SAND_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
async function fight(page: Page, site: string, change?: object, seed = 7) {
  await page.goto(`${plain(site)}&battle=sand&seed=${seed}`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  await page.waitForSelector('.battle:not(.deaf)');
}
type Pair = readonly [number, number];
interface Choice { at: Pair; ids: Pair; chain: number; moved: number[]; order: number[]; left: number }
/** 所有配法和核心預覽的結果。帶走最多張的排前面。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: Choice[] = [];
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (!plan) continue; const kept = new Set(plan.hand.map(({ id }) => id));
    found.push({ at: [i, j], ids: [card.id, hand[j]!.id], chain: plan.chain, moved: [...plan.moved], order: plan.hand.map(({ id }) => id), left: hand.filter(({ id, mark }) => mark && kept.has(id)).length }); } });
  return found.sort((a, b) => b.moved.length - a.moved.length);
});
const send = (page: Page, at: Pair) => expect.poll(() => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices }), at), { timeout: 30_000 }).toBe(true);
const choose = (page: Page, first: number, over: number | null = null) => view(page, (w, [first, over]) => { const { hand } = w.battle; hand.picker.clear(); hand.picker.tap(first!); hand.picker.hover(over!); hand.dirty = true; }, [first, over]);
/** 牌在網頁裡的順序，螢幕閱讀器照這個唸。 */
const order = (page: Page) => page.locator('.hand:not(.rescue) .hc:not(.burst)').evaluateAll(list => list.map(el => Number((el as HTMLElement).dataset.id)));
const boxes = (page: Page, css: string) => page.locator(css).evaluateAll(list => list.filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; }));
/** 流沙移動只有不到半秒：用觀察器數，不靠剛好看到。大字的位置落定以後量，蓋到手牌就記下來。 */
const spy = (page: Page) => view(page, w => {
  const seen: Seen = w.seen = { flows: 0, calm: 0, belts: 0, mounds: 0, words: [], spans: [], clash: [], late: 0 }, hand = document.querySelector<HTMLElement>('.hand:not(.rescue)')!;
  let on = false, from = 0;
  new MutationObserver(list => {
    for (const { addedNodes } of list) for (const node of addedNodes) {
      const { classList } = node as HTMLElement;
      if (classList?.contains('flow-belt')) seen.belts++;
      if (classList?.contains('flow-mound')) seen.mounds++;
      if (classList?.contains('thaw') && classList.contains('flow')) {
        seen.words.push(node.textContent!);
        setTimeout(() => { const box = (node as HTMLElement).getBoundingClientRect(), rail = document.querySelector('.rail')!.getBoundingClientRect(); if (box.bottom > rail.top + 2) seen.clash.push('狀態列'); if (box.left < 0 || box.right > innerWidth) seen.clash.push('畫面外'); }, 180);
      }
    }
    const now = hand.classList.contains('flows');
    if (now && !on) { seen.flows++; from = performance.now(); if (hand.classList.contains('calm')) seen.calm++; }
    if (!now && on) { seen.spans.push(performance.now() - from); if (hand.querySelector('.flow-belt, .flow-mound, .flowing')) seen.late++; }
    on = now;
  }).observe(document.querySelector('.battle')!, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
});
const bed = '.hand:not(.rescue) .flow-bed', rows = `${bed} .flow-rows > i`;
/** 沙帶每一塊都對得上流沙上的牌：左右包住頭尾，也不會鋪到別張底下。 */
const fits = (page: Page) => page.evaluate(() => {
  const box = (el: Element) => el.getBoundingClientRect(), hand = document.querySelector('.hand:not(.rescue)')!, all = [...hand.querySelectorAll<HTMLElement>('.hc:not(.burst)')];
  const strips = [...hand.querySelectorAll('.flow-rows > i')].map(box), mid = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2] as const;
  return all.filter(el => { const [x, y] = mid(box(el)), on = strips.some(s => x > s.left && x < s.right && y > s.top && y < s.bottom); return on !== !!el.querySelector('.seal'); }).length;
});

test('流沙鋪在牌底下：範圍、方向和張數都和核心相同，箭頭有朗讀文字', async ({ page, site }) => {
  await fight(page, site);
  await expect.poll(() => view(page, w => w.starshore.stage.current)).toBe('sand');
  await expect(page.locator(bed)).toBeVisible();
  await expect(page.locator('.hand:not(.rescue) img.seal')).toHaveCount(4);
  for (const img of await page.locator('.hand:not(.rescue) img.seal, .hand:not(.rescue) .flow-pit').all()) await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => fits(page)).toBe(0);
  await expect(page.locator('.hand:not(.rescue) .hc:has(.seal)').first()).toHaveAttribute('aria-label', /流沙/);
  expect(await page.locator('.battle').innerText()).not.toMatch(/[←→]/);
  // 箭頭在牌的上緣，不蓋花色
  const card = (await page.locator('.hand:not(.rescue) .hc:has(.seal)').first().boundingBox())!, mark = (await page.locator('.hand:not(.rescue) img.seal').first().boundingBox())!;
  expect(mark.y + mark.height).toBeLessThan(card.y + card.height * .3);
});

test('按住預覽看得到流沙移動後的牌面：框住的就是核心說會動的那幾張，也唸得出來', async ({ page, site, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 667, height: 375 });
  for (const change of [undefined, { boss: 100 }]) {
    await fight(page, site, change);
    const best = (await pairs(page))[0]!;
    expect(best.moved.length).toBeGreaterThan(2);
    await choose(page, best.ids[0], best.ids[1]);
    const moved = page.locator('.rail .peek .minis i.moved');
    await expect(moved).toHaveCount(best.moved.length);
    const shown = await page.locator('.rail .peek .minis i').evaluateAll(list => list.flatMap((el, i) => el.classList.contains('moved') ? [i] : []));
    expect(shown).toEqual(best.moved);
    await expect(page.locator('.rail .peek .flow-ring')).toBeVisible(); await expect(page.locator('.rail .peek .flowed')).toBeVisible();
    await expect(page.locator('.battle .sr')).toHaveText(/流沙移動後，第 \d+ 到 \d+ 張換了位置/);
    // 各在各的位置，不超出預覽列；框正好包住動的那幾張
    const parts = await boxes(page, '.rail .peek > *'), rail = (await page.locator('.rail').boundingBox())!, [ring] = await boxes(page, '.rail .peek .flow-ring'), marked = await boxes(page, '.rail .peek .minis i.moved');
    parts.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(parts[i]!.right - .5));
    expect(Math.max(...parts.map(({ right }) => right))).toBeLessThanOrEqual(rail.x + rail.width + .5);
    expect(Math.abs(ring!.left - marked[0]!.left)).toBeLessThan(8); expect(Math.abs(ring!.right - marked.at(-1)!.right)).toBeLessThan(8);
    await shot(page, change ? '預覽-第四階' : '預覽');
  }
});

test('第一對打完流沙移一格：半秒內演完，停在核心的牌序，沙和箭頭都收乾淨，第二對不再動', async ({ page, site }) => {
  await fight(page, site);
  await spy(page);
  await view(page, w => { w.battle.session.speed = 1; });
  const best = (await pairs(page)).find(({ order }) => order.length > 8)!;
  // 拿著鍵盤焦點的牌換了順序，焦點還在
  const held = best.order[best.moved[0]!]!;
  await page.locator(`.hand:not(.rescue) .hc[data-id="${held}"]`).focus();
  await send(page, best.at);
  await expect.poll(() => view(page, w => w.seen.spans.length), { timeout: 20_000 }).toBe(1);
  const seen = await view(page, w => w.seen);
  expect(seen).toMatchObject({ flows: 1, calm: 0, late: 0, words: ['流沙移動！'] });
  expect(seen.belts).toBeGreaterThan(0); expect(seen.mounds % 2).toBe(0); expect(seen.mounds).toBeGreaterThan(0);
  // 測試機器忙的時候計時器會晚一點，多留一些
  expect(seen.spans[0]!).toBeLessThan(700);
  await expect(page.locator(bed)).toBeHidden(); await expect(page.locator('.hand:not(.rescue) .seal, .hand:not(.rescue) .flow-pit')).toHaveCount(0);
  await expect.poll(() => order(page)).toEqual(best.order);
  expect(await page.evaluate(() => Number((document.activeElement as HTMLElement).dataset.id))).toBe(held);
  await expect.poll(() => view(page, w => w.seen.clash)).toEqual([]);
  // 第二對
  await expect.poll(async () => (await pairs(page)).length, { timeout: 20_000 }).toBeGreaterThan(0);
  const second = (await pairs(page))[0]!;
  expect(second.moved).toEqual([]);
  await choose(page, second.ids[0], second.ids[1]);
  await expect(page.locator('.rail .peek .minis')).toBeVisible(); await expect(page.locator('.rail .peek .flow-ring')).toHaveCount(0);
  await view(page, w => w.battle.hand.picker.clear());
  await send(page, second.at);
  await expect.poll(() => view(page, w => w.battle.session.shown.rows[w.battle.seat]!.pairs), { timeout: 20_000 }).toBe(0);
  expect((await view(page, w => w.seen)).flows).toBe(1);
});

test('流沙移過之後換人操作再換回來，唸牌的順序仍照牌序', async ({ page, site }) => {
  await fight(page, site);
  const best = (await pairs(page)).find(({ order }) => order.some((id, i) => i && id < order[i - 1]!))!;
  await send(page, best.at);
  await expect.poll(() => order(page), { timeout: 20_000 }).toEqual(best.order);
  // 換人操作會把整手牌收掉重拿
  await view(page, w => { const hand = w.battle.hand as unknown as { reset(): void; dirty: boolean }; hand.reset(); hand.dirty = true; });
  await expect.poll(() => order(page)).toEqual(await view(page, w => w.battle.session.shown.rows[w.battle.seat]!.hand.map(({ id }) => id)));
});

test('流沙上只剩一張以下就不會動：不演、不寫大字、預覽也不框', async ({ page, site }) => {
  await fight(page, site, undefined, 2);
  await spy(page);
  const few = (await pairs(page)).find(({ left }) => left < 2)!;
  expect(few.moved).toEqual([]);
  await choose(page, few.ids[0], few.ids[1]);
  await expect(page.locator('.rail .peek .minis')).toBeVisible(); await expect(page.locator('.rail .peek .flow-ring, .rail .peek .flowed')).toHaveCount(0);
  await view(page, w => w.battle.hand.picker.clear());
  await send(page, few.at);
  await expect.poll(() => view(page, w => w.battle.session.shown.rows[w.battle.seat]!.pairs), { timeout: 20_000 }).toBeLessThan(2);
  await expect(page.locator('.hand:not(.rescue) .seal')).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(() => order(page)).toEqual(few.order);
  await expect(page.locator(bed)).toBeHidden();
  expect(await view(page, w => w.seen)).toMatchObject({ flows: 0, belts: 0, words: [] });
});

test('最小的手機、第四階、減少動態：三排都接得起來，直接換位再閃一下範圍', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { boss: 100 });
  expect(await page.locator(rows).count()).toBeGreaterThan(1);
  expect(await page.locator(`${bed} .flow-turns path`).count()).toBeGreaterThan(0);
  await expect.poll(() => fits(page)).toBe(0);
  await spy(page);
  const best = (await pairs(page))[0]!;
  await send(page, best.at);
  await expect.poll(() => view(page, w => w.seen.spans.length), { timeout: 20_000 }).toBe(1);
  expect(await view(page, w => w.seen)).toMatchObject({ flows: 1, calm: 1, belts: 0, mounds: 0, clash: [] });
  await expect.poll(() => order(page)).toEqual(best.order);
  await expect(page.locator(bed)).toBeHidden();
});

test('隊友的流沙不打擾玩家；換到隊友那排看得到她的流沙，移動到一半換回來也不留東西', async ({ page, site }) => {
  await fight(page, site);
  await spy(page);
  const me = await view(page, w => w.battle.seat);
  // 隊友自己打完第一對，我的牌不動、不寫大字
  await expect.poll(() => view(page, w => w.battle.session.shown.rows.some(({ pairs }, id) => id !== w.battle.seat && pairs < 2)), { timeout: 60_000 }).toBe(true);
  expect(await view(page, w => w.seen)).toMatchObject({ flows: 0, words: [] });
  await expect(page.locator(bed)).toBeVisible(); await expect.poll(() => fits(page)).toBe(0);
  // 出招後在流沙移動的那一刻換人
  const best = (await pairs(page))[0]!;
  await view(page, () => { const hand = document.querySelector('.hand:not(.rescue)')!; new MutationObserver((_, watch) => { if (!hand.classList.contains('flows')) return; watch.disconnect(); [...document.querySelectorAll<HTMLElement>('.mate-card')].find(el => !/求援/.test(el.getAttribute('aria-label')!))!.click(); }).observe(hand, { attributes: true, attributeFilter: ['class'] }); });
  await send(page, best.at);
  await expect.poll(() => view(page, w => w.battle.seat), { timeout: 20_000 }).not.toBe(me);
  await expect(page.locator('.flow-belt, .flow-mound, .hc.flowing, .hand.flows')).toHaveCount(0);
  await expect.poll(() => view(page, w => { const { hand } = w.battle.session.shown.rows[w.battle.seat]!; return hand.filter(({ mark }) => mark).length - document.querySelectorAll('.hand:not(.rescue) .hc:not(.burst) .seal').length; }), { timeout: 20_000 }).toBe(0);
  await expect.poll(() => fits(page)).toBe(0);
});

test('夥伴提醒流沙會動；第四形態另外提醒砂牌', async ({ page, site, isMobile }) => {
  await fight(page, site);
  const words = page.locator('.whisper .note');
  await expect(words).toBeVisible({ timeout: 20_000 });
  await expect(words).toContainText(/流沙/);
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shot(page, '流沙提醒');
  if (!isMobile) return;
  await fight(page, site, { boss: 100 });
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ color }) => color === 4))).toBe(true);
  await expect(words).toContainText('砂牌', { timeout: 40_000 });
  await expect(page.getByRole('button', { name: /^砂牌/ }).first()).toBeAttached();
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=sand') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('sand');
  for (const act of ['sting', 'whirl', 'storm', 'burial']) {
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
  await port(page, site, { pending: ['unlock:sand'], lava: won, frost: won }, true);
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('帝蠍', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/);
  await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐，金沙帝蠍/ }).click();
  const before = await read(page, 'before-sand', '戰前');
  expect(before).toContain('往箭頭移一格'); expect(before).toContain('按住牌');
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('金沙帝蠍');
  // 同一場只剩最後一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await canPick(page);
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await page.waitForTimeout(600); await shot(page, '打贏後平靜');
  const results = page.locator('.results');
  await expect(results).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 30 && !await page.locator('.story[data-story=after-sand]').count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  const after = await read(page, 'after-sand', '戰後');
  expect(after).toContain('藏著機器'); expect(after).toContain('關好了');
});
