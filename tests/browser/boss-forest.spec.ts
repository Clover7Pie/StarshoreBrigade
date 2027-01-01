import type { Page } from '@playwright/test';
import { log, type TeamWindow, until, watch } from './battle-team';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 森冠巨鹿：種子的圖和說明、選牌時寫出會回幾血、種子飛回去和枯萎、芽牌、四招，以及從港口出發到戰後接第二章。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Card { id: number; color: number; mark?: { icon: string } | null }
interface State { phase: string; wave: number; boss: number; attack: { form: number }; rows: { pairs: number; state: string; hand: Card[] }[] }
interface Plan { heal: number; chain: number; hand: Card[]; defeats: boolean }
interface Forest {
  battle: {
    seat: number; rehearse(change: object): void; actors: { el: HTMLElement };
    session: { battle: { state(): State }; shown: State; command(c: object): boolean; on(hear: (cue: { kind: string; step?: { kind: string; points: number }; entry?: { seat: number } }) => void): void };
    book: { best(): readonly [number, number] | null | undefined; partners(first: number): readonly number[]; read(a: number, b: number): Plan | null };
    hand: { dirty: boolean; picker: { pick: number | null; tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { action: string; length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null }; rebuild(): Promise<{ textures: number; geometries: number }> };
}
const view = <T, A = undefined>(page: Page, run: (window: Forest, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.FOREST_SHOTS) await page.screenshot({ path: `${process.env.FOREST_SHOTS}/${page.viewportSize()!.width}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
async function fight(page: Page, site: string, change?: object) {
  await page.goto(`${plain(site)}&battle=forest&seed=7`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  // 跳過登場後有一小段時間不收點擊
  await page.waitForSelector('.battle:not(.deaf)');
}
interface Pair { a: number; b: number; heal: number; chain: number }
/** 所有配法和核心預覽說的回血量。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: Pair[] = [];
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (plan) found.push({ a: card.id, b: hand[j]!.id, heal: plan.heal, chain: plan.chain }); } });
  return found;
});
const send = (page: Page, { a, b }: Pair) => view(page, (w, [a, b]) => { const { session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!; return session.command({ kind: 'pair', seat, indices: [a, b].map(id => hand.findIndex(card => card.id === id)) }); }, [a, b] as const);
const choose = (page: Page, id: number) => view(page, (w, id) => { const { hand } = w.battle; hand.picker.clear(); hand.picker.tap(id); hand.dirty = true; }, id);

test('種子有自己的圖；選第一張時，會回血的牌直接寫「＋N」，數字和真正的回血相同，而且不超出自己那張牌', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  await expect.poll(() => view(page, w => w.starshore.stage.current)).toBe('forest');
  const seeds = await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.filter(({ mark }) => mark).map(({ id }) => id));
  expect(seeds.length).toBeGreaterThan(0);
  for (const id of seeds) {
    const seal = page.locator(`.hand .hc[data-id="${id}"] img.seal`);
    await expect(seal).toHaveJSProperty('complete', true);
    expect(await seal.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await page.locator('.hand:not(.rescue)').innerText()).not.toContain('🌱');
  const all = await pairs(page), best = all.reduce((a, b) => b.heal > a.heal ? b : a);
  expect(best.heal).toBeGreaterThan(0);
  // 每一張可以當第一張的都檢查：該寫的都寫、不該寫的不寫、寫在自己牌裡
  const firsts = [...new Set(all.filter(({ heal }) => heal).map(({ a }) => a))].slice(0, 6);
  for (const first of [best.a, ...firsts]) {
    await choose(page, first);
    for (const { b, heal } of all.filter(({ a }) => a === first)) {
      const tag = page.locator(`.hand .hc[data-id="${b}"] .mend`);
      if (heal) await expect(tag).toHaveText(`＋${heal}`); else await expect(tag).toHaveCount(0);
    }
    const spill = await page.locator('.hand .hc .mend').evaluateAll(tags => tags.map(tag => {
      const me = tag.getBoundingClientRect(), card = tag.closest('.hc')!.getBoundingClientRect(), link = tag.parentElement!.querySelector('.link')!.getBoundingClientRect(), zoom = card.width / (tag.closest('.hc') as HTMLElement).offsetWidth;
      return { out: Math.max(card.left - me.left, me.right - card.right, card.top - me.top, me.bottom - card.bottom), over: me.bottom - link.top, wide: tag.scrollWidth - tag.clientWidth, size: parseFloat(getComputedStyle(tag).fontSize) * zoom };
    }));
    expect(spill.length).toBeGreaterThan(0);
    for (const { out, over, wide, size } of spill) { expect(out).toBeLessThanOrEqual(.5); expect(over).toBeLessThanOrEqual(3); expect(wide).toBeLessThanOrEqual(1); expect(size).toBeGreaterThanOrEqual(12); }
  }
  await choose(page, best.a);
  await shot(page, '選第一張');
  await expect(page.locator(`.hand .hc[data-id="${best.b}"]`)).toHaveAttribute('aria-label', new RegExp(`會讓巨鹿回 ${best.heal} 血`));
});

test('按住預覽：戰況列寫「巨鹿＋N」；真的配下去，種子飛回巨鹿身上，補的血和預覽一樣', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  const best = (await pairs(page)).reduce((a, b) => b.heal > a.heal ? b : a);
  await choose(page, best.a);
  // 牌發完、停在自己的位置才量，不然按下去時牌已經移開。還沒飛出來的牌也是停著的，所以要看那一點上真的是它
  const at = async (id: number) => {
    let last = [0, 0] as readonly [number, number], still = 0;
    await expect.poll(async () => {
      const [x, y, there] = await page.locator(`.hand .hc[data-id="${id}"]`).evaluate(el => { const { left, top, width, height } = el.getBoundingClientRect(), x = left + width / 2, y = top + height / 2; return [x, y, document.elementFromPoint(x, y)?.closest('.hc') === el] as const; });
      still = there && Math.hypot(x - last[0], y - last[1]) < .5 ? still + 1 : 0; last = [x, y];
      return still;
    }, { intervals: [150] }).toBeGreaterThan(2);
    return last;
  };
  await page.mouse.move(...await at(best.b));
  await page.mouse.down();
  const tag = page.locator('.rail .peek .mend');
  await expect(tag).toBeVisible({ timeout: 10_000 });
  await expect(tag).toHaveText(new RegExp(`＋${best.heal}$`));
  // 標籤、縮小的牌和「守住／扣血」各在各的位置
  const boxes = await page.locator('.rail .peek > *').evaluateAll(list => list.map(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; }));
  boxes.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(boxes[i]!.right - .5));
  const rail = (await page.locator('.rail').boundingBox())!; expect(boxes.at(-1)!.right).toBeLessThanOrEqual(rail.x + rail.width + .5);
  await shot(page, '預覽回血');
  await page.mouse.move(4, page.viewportSize()!.height - 4); await page.mouse.up();
  await view(page, w => {
    const seen = { heal: 0, seeds: 0, looks: 0, hits: 0, combos: 0, hidden: 0 }; Object.assign(w, { seen });
    // 傷害的數字壓在「＋N」上會看成別的數字，每一格都看一次
    const box = (el: Element) => el.getBoundingClientRect();
    const look = () => { for (const heal of document.querySelectorAll('.fx .mend-hit')) { seen.looks++; const a = box(heal); if ([...document.querySelectorAll('.fx :is(.damage, .mate-hit, .combo-pop)')].some(el => { const b = box(el); return el !== heal && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; })) seen.hits++; }
      // 夥伴的提醒在玩家出招時先退開，不蓋住連數
      if (document.querySelector('.fx .combo-pop')) { seen.combos++; if (document.querySelector('.whisper:not([hidden])')) seen.hidden++; }
      requestAnimationFrame(look); };
    look();
    w.battle.session.on(cue => { if (cue.kind === 'step' && cue.step!.kind === 'boss-heal' && cue.entry!.seat === w.battle.seat) seen.heal += cue.step!.points; });
    new MutationObserver(() => { seen.seeds = Math.max(seen.seeds, document.querySelectorAll('.seeds img').length); }).observe(document.querySelector('.seeds')!, { childList: true });
  });
  await expect.poll(() => send(page, best), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.fx .mend-hit').first()).toHaveText(`＋${best.heal}`, { timeout: 20_000 });
  await expect(page.locator('.seeds > *')).toHaveCount(0);
  await expect(page.locator('.fx .mend-hit')).toHaveCount(0);
  const seen = await view(page, w => (w as unknown as { seen: { heal: number; seeds: number; looks: number; hits: number; combos: number; hidden: number } }).seen);
  expect(seen.heal).toBe(best.heal); expect(seen.seeds).toBeGreaterThan(0);
  expect(seen.looks).toBeGreaterThan(5); expect(seen.hits).toBe(0);
  expect(seen.combos).toBeGreaterThan(5); expect(seen.hidden).toBe(0);
});

test('兩張有種子的牌相鄰、旁邊放大時，種莢都完整看得到', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  const all = await pairs(page);
  for (const first of [...new Set(all.map(({ a }) => a))].slice(0, 8)) {
    await choose(page, first);
    await page.waitForTimeout(260);
    const hidden = await page.locator('.hand .hc img.seal').evaluateAll(list => list.map(img => {
      // 種莢在圖的右上：這一點最上面的一定要是自己那張牌
      const box = img.getBoundingClientRect(), x = box.left + box.width * .766, y = box.top + box.height * .24, mine = img.closest('.hc')!;
      const layer = (el: Element) => Number(getComputedStyle(el).zIndex) || 0;
      return [...document.querySelectorAll('.hand .hc')].filter(other => { if (other === mine) return false; const { left, right, top, bottom } = other.querySelector('.face')!.getBoundingClientRect(); const over = x + 8 > left - 5 && x - 8 < right + 5 && y + 8 > top - 5 && y - 8 < bottom + 5; return over && (layer(other) > layer(mine) || layer(other) === layer(mine) && !!(mine.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING)); }).length;
    }));
    expect(hidden.every(n => n === 0), `第一張是 ${first}`).toBe(true);
  }
});

/** 正在看結果的牌抬起來時，預覽列要在最上面，字才不會被蓋住。 */
const onTop = (page: Page) => page.locator('.battle').evaluate(el => { const layer = (el: Element) => Number(getComputedStyle(el).zIndex) || 0; return layer(el.querySelector('.rail')!) - Math.max(...[...el.querySelectorAll('.hc')].map(layer)); });
test('第一排的牌抬起來時，不會蓋住預覽列的「巨鹿＋N」', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  const best = (await pairs(page)).reduce((a, b) => b.heal > a.heal ? b : a);
  await choose(page, best.a);
  await view(page, (w, id) => { w.battle.hand.picker.hover(id); w.battle.hand.dirty = true; }, best.b);
  await expect(page.locator('.rail .peek .mend')).toBeVisible();
  expect(await onTop(page)).toBeGreaterThan(0);
});

test('援護隊友時：種子一樣是圖，看結果就寫出巨鹿會回幾血，斬下去真的回那麼多', async ({ page, site }) => {
  // 種子 30：玩家先不動，夜月（3）沒守住；她的第一張斬下去會打到寄生種子
  await page.goto(`${plain(site)}&battle=forest&seed=30`);
  await arrived(page, 'battle');
  await canPick(page);
  await watch(page);
  await until(page, battle => battle.options(3).aid === null);
  await page.locator('.mate-card[data-seat="3"]').click();
  await expect(page.locator('.rescue .hc img.seal').first()).toBeVisible();
  expect(await page.locator('.rescue').innerText()).not.toContain('🌱');
  const card = page.locator('.rescue .hc').first();
  await card.click();
  await expect(card.locator('.mend')).toHaveText('＋2');
  await expect(card).toHaveAttribute('aria-label', /會讓巨鹿回 2 血/);
  await expect(page.locator('.rail .peek .mend')).toHaveText(/＋2$/);
  expect(await onTop(page)).toBeGreaterThan(0);
  await shot(page, '援護');
  await view(page, w => { const seen = { heal: 0 }; Object.assign(w, { seen }); w.battle.session.on(cue => { if (cue.kind === 'step' && cue.step!.kind === 'boss-heal') seen.heal += cue.step!.points; }); (w as unknown as TeamWindow).battle.session.resume('test'); });
  await card.click();
  expect((await log(page)).at(-1)).toEqual({ kind: 'aid', seat: 3, indices: [0] });
  await expect.poll(() => view(page, w => (w as unknown as { seen: { heal: number } }).seen.heal)).toBeGreaterThanOrEqual(2);
});

test('兩個人同時打到種子時，各飛各的：隊友先回血，不會把我的種子弄丟', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  const counts = await view(page, w => {
    const { session, seat, actors } = w.battle, seeds = (actors as unknown as { seeds: { pick(move: object, cards: Card[], battle: Element): void; fly(move: object, other: readonly [number, number] | null, to: () => readonly [number, number], still: boolean, done: () => void): void; clear(): void } }).seeds;
    const cards = session.battle.state().rows[seat]!.hand.filter(({ mark }) => mark), mine = {}, mate = {}, count = () => document.querySelectorAll('.seeds img').length, done = () => {};
    seeds.clear(); seeds.pick(mine, cards, document.querySelector('.battle')!);
    seeds.fly(mate, [100, 100], () => [300, 100], false, done); const first = count();
    seeds.fly(mine, null, () => [300, 100], false, done); const both = count(); seeds.clear();
    return { cards: cards.length, first, both };
  });
  expect(counts.cards).toBeGreaterThan(0);
  expect(counts).toEqual({ cards: counts.cards, first: 1, both: 1 + counts.cards });
});

test('夥伴提醒種子會回血；種子留到收招會枯掉，巨鹿沒有回血；第四形態另外提醒芽牌', async ({ page, site, isMobile }) => {
  await fight(page, site);
  const words = page.locator('.whisper .note');
  await expect(words).toBeVisible({ timeout: 20_000 });
  await expect(words).toContainText('種子');
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shot(page, '種子說明');
  // 兩對都避開種子，留到收招
  for (const rest of [1, 0]) {
    await canPick(page);
    // 前一對演完、配法重新算好才有得選
    await expect.poll(async () => { const safe = (await pairs(page)).filter(({ heal }) => !heal); return safe.length > 0 && send(page, safe.reduce((a, b) => b.chain < a.chain ? b : a)); }, { timeout: 30_000 }).toBe(true);
    await expect.poll(() => view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.pairs)).toBe(rest);
  }
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ mark }) => mark))).toBe(true);
  await view(page, w => { const seen = { wilt: 0 }; Object.assign(w, { seen }); new MutationObserver(() => { seen.wilt = Math.max(seen.wilt, document.querySelectorAll('.hand .hc .wilt').length); }).observe(document.querySelector('.hand:not(.rescue)')!, { subtree: true, attributes: true, childList: true }); });
  const end = page.getByRole('button', { name: /^收招/ });
  if (isMobile) await end.tap({ timeout: 40_000 }); else await end.click({ timeout: 40_000 });
  await expect.poll(() => view(page, w => (w as unknown as { seen: { wilt: number } }).seen.wilt), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect(page.locator('.hand .hc :is(.wilt, .seal)')).toHaveCount(0);
  if (!isMobile) return;
  await fight(page, site, { boss: 100 });
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ color }) => color === 4))).toBe(true);
  await expect(page.locator('.whisper .note')).toContainText('芽牌', { timeout: 40_000 });
  // 三排牌時戰況列往上移，提醒要跟著移，不能蓋住「再消 N 張」
  const [bottom, rail] = await page.locator('.battle').evaluate(el => [el.querySelector('.whisper')!.getBoundingClientRect().bottom, el.querySelector('.rail')!.getBoundingClientRect().top] as const);
  expect(bottom).toBeLessThanOrEqual(rail);
  await expect(page.getByRole('button', { name: /^芽牌/ }).first()).toBeAttached();
});

test('最小的手機、減少動態：標籤和預覽都放得下，回血照樣寫出來', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { boss: 100 });
  const best = (await pairs(page)).reduce((a, b) => b.heal > a.heal ? b : a);
  await choose(page, best.a);
  await expect(page.locator(`.hand .hc[data-id="${best.b}"] .mend`)).toHaveText(`＋${best.heal}`);
  await view(page, (w, id) => { w.battle.hand.picker.hover(id); w.battle.hand.dirty = true; }, best.b);
  const size = page.viewportSize()!;
  for (const box of await page.locator('.hand .hc .mend').evaluateAll(list => list.map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; }))) { expect(box.left).toBeGreaterThanOrEqual(0); expect(box.right).toBeLessThanOrEqual(size.width); expect(box.bottom).toBeLessThanOrEqual(size.height); }
  await shot(page, '最小手機');
  await expect.poll(() => send(page, best), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.fx .mend-hit').first()).toHaveText(`＋${best.heal}`, { timeout: 20_000 });
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=forest') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('forest');
  for (const act of ['sprout', 'tangle', 'awaken', 'revive']) {
    const hits = await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; w.boss.seek(length); return w.boss.heard.filter(([who, moment]) => who === act && moment === 'hit').length; }, act);
    expect(hits, act).toBe(1);
  }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
  const left = () => view(page, async w => { const { textures, geometries } = await w.starshore.rebuild(); return { textures, geometries }; }), first = await left(), again = await left();
  expect(again).toEqual(first);
});

const everyone = ['chidori', 'homura', 'yukino', 'yozuki'];
const save = { version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, story: ['prologue', 'before:crab', 'after:crab', 'join:yukino', 'before:stone', 'after:stone', 'join:yozuki'], crab: { seen: true, wins: 1 }, stone: { seen: true, wins: 1 } };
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

test('公告卡、港口用新的小圖；從港口出發，對話先說清楚種子怎麼算，看完就開打', async ({ page, site }) => {
  await port(page, site, { pending: ['unlock:forest'] }, true);
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('巨鹿', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/);
  await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  const said = await read(page, 'before-forest', '戰前');
  expect(said).toContain('先想清楚再拔'); expect(said).toContain('自己會枯');
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('森冠巨鹿');
  await grounded(page);
});

/** 看完劇情進場時鏡頭還在移動，場上的連數和傷害也不能掉到手牌上。 */
async function grounded(page: Page) {
  const [ground, rail] = await page.locator('.battle').evaluate(el => [parseFloat(el.querySelector<HTMLElement>('.actors')!.style.getPropertyValue('--ground')), parseFloat(el.querySelector<HTMLElement>('.rail')!.style.top)] as const);
  expect(ground).toBeGreaterThan(rail - 20); expect(ground).toBeLessThanOrEqual(rail);
}
for (const [id, name, story] of [['crab', '潮甲巨蟹', ['prologue']], ['stone', '蒼岩玄龜', ['prologue', 'before:crab', 'after:crab', 'join:yukino']]] as const) test(`從港口看完劇情去打${name}，場上的字也不會掉到手牌上`, async ({ page, site }) => {
  await port(page, site, { story, crab: id === 'crab' ? undefined : save.crab, stone: undefined });
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await read(page, `before-${id}`, name);
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText(name);
  await grounded(page);
});

test('打贏巨鹿之後：有人故意把碎片打進去，接到第二章的三個地方', async ({ page, site }) => {
  await port(page, site, { forest: { seen: true, wins: 1 }, story: [...save.story, 'before:forest'], pending: ['after:forest'] }, true);
  const said = await read(page, 'after-forest', '戰後');
  expect(said).toContain('第三塊碎片'); expect(said).toContain('有人要牠們失控'); expect(said).toContain('火山、雪原、遺跡');
  await arrived(page, 'port');
});
