import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 幽絲蛛后：牌角的絲結和絲線、頭像旁的小牌、預覽「帶動雪乃 2 連」、光沿著絲跑過去、隊友的消牌列、被隊友帶動、等援護、一個人打、換人和重來、減少動態、三排牌時縮小的「下一招」、四招，以及從港口出發到戰後。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Card { id: number; color: number; mark?: { icon: string; link?: number } | null }
interface State { phase: string; wave: number; boss: number; encounter: { pending: number[] }; rows: { pairs: number; state: string; hand: Card[] }[] }
interface Linked { seat: number; chain: number; cards: number[] }
interface Plan { chain: number; linked?: Linked[]; hand: Card[]; defeats: boolean }
interface Seen { rows: { text: string; mates: number; at: number }[]; by: string[]; lights: number; heads: number; clash: string[]; most: number; combo: number; said: string[] }
interface Silk {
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
const view = <T, A = undefined>(page: Page, run: (window: Silk, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.SILK_SHOTS) await page.screenshot({ path: `${process.env.SILK_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
const pause = (page: Page) => view(page, w => w.battle.session.hold('test')), go = (page: Page) => view(page, w => w.battle.session.resume('test'));
interface Way { boss?: string; seed?: number; crew?: number; change?: object }
/** 進場之後規則時間先停著，隊友不會搶先消牌。 */
async function fight(page: Page, site: string, { boss = 'silk', seed = 7, crew = 4, change }: Way = {}) {
  await page.goto(`${plain(site)}&battle=${boss}&seed=${seed}${crew < 4 ? `&crew=${crew}` : ''}`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await pause(page);
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  await page.waitForSelector('.battle:not(.deaf)');
}
type Pair = readonly [number, number];
interface Choice { at: Pair; ids: Pair; chain: number; linked: Linked[]; defeats: boolean; first: number | null }
/** 所有配法和核心預覽的結果。帶動最多連的排前面。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { rows } = session.battle.state(), { hand } = rows[seat]!, found: Choice[] = [];
  // 選起來的那張自己連著誰
  const peer = (card: Card) => { const at = rows.findIndex((row, other) => row.hand.some(({ id, mark }) => id !== card.id && mark?.link != null && mark.link === card.mark?.link && (other !== seat || rows.length < 2))); return at < 0 ? null : at; };
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (plan) found.push({ at: [i, j], ids: [card.id, hand[j]!.id], chain: plan.chain, linked: plan.linked ?? [], defeats: plan.defeats, first: peer(card) }); } });
  const sum = ({ linked }: Choice) => linked.reduce((all, { chain }) => all + 5 + chain, 0);
  return found.sort((a, b) => sum(b) - sum(a));
});
const send = (page: Page, at: Pair) => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices }), at);
const choose = (page: Page, first: number, over: number | null = null) => view(page, (w, [first, over]) => { const { hand } = w.battle; hand.picker.clear(); hand.picker.tap(first!); hand.picker.hover(over!); hand.dirty = true; }, [first, over]);
/** 畫面上每條絲連著誰，從核心的戰況算。 */
const threads = (page: Page) => view(page, w => {
  const all = new Map<number, { seat: number; id: number; color: number }[]>();
  w.battle.session.shown.rows.forEach(({ hand }, seat) => { for (const { id, color, mark } of hand) if (mark?.link) all.set(mark.link, [...all.get(mark.link) ?? [], { seat, id, color }]); });
  return [...all].map(([link, ends]) => ({ link, ends }));
});
const rects = (page: Page, css: string) => page.locator(css).evaluateAll(list => list.filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; }));
/** 介面滑回定位、牌發完。開場收掉的介面會從上下兩邊滑回來，滑到一半量到的位置不是玩家要按的位置。 */
const settled = (page: Page) => page.waitForFunction(() => !document.querySelector('.battle.back') && [...document.querySelectorAll('.battle > :is(.rail, .hand, .foe, .mates), .foe-next, .hand .hc')].every(el => el.getAnimations().every(({ playState }) => playState !== 'running')));
type Box = { left: number; right: number; top: number; bottom: number };
const touch = (a: Box, b: Box) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
const names = ['千鳥', '焰華', '雪乃', '夜月'], suits = ['火', '冰', '雷', '暗', '絲'];

/** 光、消牌列、大字都只出現一下：每一格都看，重疊、超過兩列就記下來。 */
const spy = (page: Page) => view(page, w => {
  const seen: Seen = w.seen = { rows: [], by: [], lights: 0, heads: 0, clash: [], most: 0, combo: 0, said: [] }, from = performance.now(), known = new Set<Element>(), lit = new Set<Element>(), box = (el: Element) => el.getBoundingClientRect();
  const sr = document.querySelector('.battle .sr')!; new MutationObserver(() => seen.said.push(sr.textContent!)).observe(sr, { childList: true, characterData: true, subtree: true });
  const look = () => {
    requestAnimationFrame(look);
    for (const el of document.querySelectorAll('.web-over svg > g')) if (!lit.has(el)) { lit.add(el); seen.lights++; if (getComputedStyle(el.querySelector('circle')!).display !== 'none') seen.heads++; }
    const boards = [...document.querySelectorAll<HTMLElement>('.fx .web-row')], words = [...document.querySelectorAll<HTMLElement>('.fx .combo-pop, .fx .extra, .fx .mate-hit, .fx .damage')].filter(el => Number(getComputedStyle(el).opacity) > .1);
    if (words.some(el => el.matches('.combo-pop')) && !seen.combo) seen.combo = performance.now() - from;
    seen.most = Math.max(seen.most, boards.filter(el => !el.matches('.by')).length);
    for (const el of boards) if (!known.has(el)) { known.add(el); if (el.matches('.by')) seen.by.push(el.textContent!); else seen.rows.push({ text: '', mates: Number(el.dataset.seat), at: performance.now() - from }); }
    const shown = boards.filter(el => !el.matches('.by')); for (const [i, el] of shown.entries()) { void i; const row = seen.rows.filter(({ mates }) => mates === Number(el.dataset.seat)).at(-1); if (row) row.text = el.querySelector('b')!.textContent!; }
    const plate = box(document.querySelector('.foe-next')!), rail = box(document.querySelector('.rail')!);
    boards.forEach((el, i) => {
      const a = box(el), hit = (b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      for (const other of [...words, ...boards.slice(i + 1)]) if (hit(box(other))) seen.clash.push(`${el.textContent} 和 ${other.className}「${other.textContent}」`);
      if (hit(plate)) seen.clash.push('下一招'); if (a.bottom > rail.top + 2) seen.clash.push('戰況列'); if (a.right > innerWidth) seen.clash.push('畫面外');
      for (const card of document.querySelectorAll('.mate-card')) if (hit(box(card))) seen.clash.push('頭像');
    });
  };
  look();
});

test('牌角的絲結、絲線和頭像旁的小牌都照核心：連著誰、連著什麼牌，不印編號，不碰到弱點和頭像', async ({ page, site, isMobile }) => {
  for (const change of [undefined, { boss: 100 }]) {
    if (isMobile && change) await page.setViewportSize({ width: 667, height: 375 });
    await fight(page, site, { change });
    await expect.poll(() => view(page, w => w.starshore.stage.current)).toBe('silk');
    await settled(page);
    const all = await threads(page); expect(all).toHaveLength(change ? 4 : 1);
    for (const { link, ends } of all) for (const [i, end] of ends.entries()) {
      const peer = ends[1 - i]!;
      if (end.seat === 0) {
        const card = page.locator(`.hand:not(.rescue) .hc[data-id="${end.id}"]`);
        await expect(card.locator('.knot')).toHaveCount(1); await expect(card).toHaveAttribute('aria-label', new RegExp(`連著${names[peer.seat]}的${suits[peer.color]}牌`));
        const face = await card.locator('.knot .face-art').getAttribute('src'), theirs = await page.locator(`.mate-card[data-seat="${peer.seat}"] .face-art`).getAttribute('src'); expect(face).toBe(theirs);
        // 絲結不蓋住花色正中間，也不高過手牌區太多。三個位置在同一格量。
        const at = await card.evaluate(el => { const box = el.getBoundingClientRect(), knot = el.querySelector('.knot')!.getBoundingClientRect(); return { left: box.left, wide: box.width, knot: knot.left, top: knot.top, rail: document.querySelector('.rail')!.getBoundingClientRect().bottom }; });
        expect(at.knot).toBeGreaterThan(at.left + at.wide * .55); expect(at.top).toBeGreaterThan(at.rail - 6);
      } else await expect(page.locator(`.web-ends [data-link="${link}"]`).first()).toBeVisible();
    }
    await expect(page.locator('.web-lines g')).toHaveCount(all.length);
    await expect(page.locator('.web-ends i')).toHaveCount(all.flatMap(({ ends }) => ends).filter(({ seat }) => seat).length);
    expect(await page.locator('.battle').innerText()).not.toMatch(/[①②③④]/);
    const small = await rects(page, '.web-ends i'), others = [...await rects(page, '.foe-weak'), ...await rects(page, '.mate-card')];
    small.forEach((box, i) => { for (const other of [...others, ...small.slice(i + 1)]) expect(touch(box, other), `第 ${i + 1} 張小牌`).toBe(false); });
    // 絲線不從臉的高度橫過場地：離開頭像旁之後都貼著手牌上緣
    const floor = (await rects(page, '.rail'))[0]!.top, right = Math.max(...small.map(({ right }) => right));
    for (const points of await page.locator('.web-lines g:not(.far) .rim').evaluateAll(list => (list as unknown as SVGPathElement[]).map(path => { const m = path.getScreenCTM()!, long = path.getTotalLength(); return Array.from({ length: 60 }, (_, i) => { const p = path.getPointAtLength(long * i / 59).matrixTransform(m); return [p.x, p.y] as const; }); })))
      for (const [x, y] of points) if (x > right + 60) expect(y).toBeGreaterThan(floor - 45);
    await shot(page, change ? '第四階' : '開場');
  }
});

test('按住預覽寫帶動誰、幾連，數字和核心相同，也唸得出來；候選的牌只標比第一張多帶動到的人', async ({ page, site, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { change: { boss: 100 } });
  const all = await pairs(page), [best] = all; expect(best!.linked.length).toBeGreaterThan(0);
  await choose(page, best!.ids[0]);
  await expect.poll(async () => { const wrong: string[] = []; for (const { ids, linked, first } of all.filter(({ ids }) => ids[0] === best!.ids[0])) {
    const more = [...new Set(linked.map(({ seat }) => seat))].filter(seat => seat !== first && seat), marks = await page.locator(`.hand:not(.rescue) .hc[data-id="${ids[1]}"] .pull i`).count();
    if (marks !== more.length) wrong.push(`${ids[1]}：${marks}／${more.length}`);
  } return wrong; }, { timeout: 20_000 }).toEqual([]);
  await shot(page, '選第一張');
  await spy(page); await choose(page, best!.ids[0], best!.ids[1]);
  const tag = page.locator('.rail .peek .pulls'); await expect(tag).toBeVisible();
  const seats = [...new Set(best!.linked.map(({ seat }) => seat))], chains = seats.map(seat => best!.linked.filter(one => one.seat === seat).map(({ chain }) => chain));
  await expect(tag.locator('em')).toHaveText(chains.map(list => list.join('＋')));
  await expect(page.locator('.web-ends .gain')).toHaveCount(seats.filter(Boolean).length); await expect(page.locator('.web-lines g.on')).not.toHaveCount(0);
  for (const [i, seat] of seats.entries()) expect((await view(page, w => w.seen.said)).join()).toMatch(new RegExp(`帶動${seat ? names[seat] : '你'} ${chains[i]!.join('、')} 連`));
  const parts = await rects(page, '.rail .peek > *'), rail = (await rects(page, '.rail'))[0]!;
  parts.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(parts[i]!.right - .5));
  expect(Math.max(...parts.map(({ right }) => right))).toBeLessThanOrEqual(rail.right + .5);
  await shot(page, '預覽');
});

test('這一下會打倒首領時只寫「打倒」，不寫帶動', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await fight(page, site, { change: { boss: 1 } });
  const card = (await threads(page)).flatMap(({ ends }) => ends).filter(({ seat }) => !seat).map(({ id }) => id), all = await pairs(page), one = all.find(({ ids }) => ids.some(id => card.includes(id))) ?? all[0]!;
  expect(all.every(({ defeats, linked }) => defeats && !linked.length)).toBe(true);
  await choose(page, one.ids[0]); await expect(page.locator('.hc .pull')).toHaveCount(0);
  await choose(page, one.ids[0], one.ids[1]);
  await expect(page.locator('.rail .peek .fate')).toContainText('打倒'); await expect(page.locator('.rail .peek .pulls, .web-ends .gain')).toHaveCount(0);
  await expect(page.locator('.battle .sr')).not.toHaveText(/帶動/);
});

test('觸發：自己的連數先出來，光沿著絲跑到隊友那邊，她的消牌列才出現；字都不疊在一起，一次最多兩列，演完收乾淨', async ({ page, site, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { change: { boss: 300 } });
  await view(page, w => { w.battle.session.speed = 1; });
  const best = (await pairs(page)).find(({ linked, defeats }) => linked.some(({ seat }) => seat) && !defeats)!, others = best.linked.filter(({ seat }) => seat);
  await spy(page);
  expect(await send(page, best.at)).toBe(true); await go(page);
  await expect.poll(() => view(page, w => w.seen.rows.length), { timeout: 20_000 }).toBeGreaterThanOrEqual(Math.min(2, others.length));
  await expect(page.locator('.fx .web-row:not(.by)')).toHaveCount(0, { timeout: 20_000 });
  const seen = await view(page, w => w.seen);
  expect(seen.clash).toEqual([]); expect(seen.most).toBeLessThanOrEqual(2); expect(seen.lights).toBeGreaterThanOrEqual(others.length);
  expect(seen.combo).toBeGreaterThan(0); expect(seen.rows[0]!.at).toBeGreaterThan(seen.combo + 250);
  for (const { text, mates } of seen.rows) expect(others.filter(({ seat }) => seat === mates).map(({ chain }) => `${chain} 連`)).toContain(text);
  expect(seen.said.join()).toMatch(new RegExp(`帶動${names[others[0]!.seat]} ${others[0]!.chain} 連`));
  await expect(page.locator('.web-over svg > g')).toHaveCount(0);
});

test('被隊友帶動：寫出是誰，也唸出來', async ({ page, site }) => {
  // 這幾場的隊友會先消掉和我連著的那張
  await fight(page, site, { seed: 3 });
  await view(page, w => { w.battle.session.speed = 1; }); await spy(page); await go(page);
  await expect.poll(() => view(page, w => w.seen.by.length), { timeout: 30_000 }).toBeGreaterThan(0);
  const seen = await view(page, w => w.seen);
  expect(seen.by[0]).toMatch(/^(焰華|雪乃|夜月)帶動！$/); expect(seen.said.join()).toMatch(/(焰華|雪乃|夜月)帶動了你的.牌/); expect(seen.clash).toEqual([]);
  await expect(page.locator('.fx .web-row')).toHaveCount(0, { timeout: 20_000 });
});

test('正在選援護的牌時被隊友帶動：先等著，寫清楚在等什麼；選完才消', async ({ page, site, isMobile }) => {
  // 種子 2：我配完兩對、等援護的時候，隊友剛好消掉和我連著的那張
  await fight(page, site, { seed: 2 });
  await view(page, w => { w.battle.session.speed = 1; }); await spy(page);
  // 一有得配就配，能請人援護就馬上按援護斬
  await view(page, w => {
    const { session, seat } = w.battle, step = () => {
      const core = session.battle, { hand } = core.state().rows[seat]!;
      if (!document.querySelector<HTMLElement>('.hand.rescue')!.hidden) return;
      if (!core.refusal({ kind: 'aim', seat })) { document.querySelector<HTMLElement>('.act-aid button')!.click(); return void requestAnimationFrame(step); }
      for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!core.refusal({ kind: 'pair', seat, indices: [a, b] })) { session.command({ kind: 'pair', seat, indices: [a, b] }); return void requestAnimationFrame(step); }
      requestAnimationFrame(step);
    };
    session.resume('test'); step();
  });
  const wait = page.locator('.web-wait'); await expect(wait).toBeVisible({ timeout: 40_000 });
  await expect(wait).toHaveText('等援護選完，這張就會消');
  const [id] = await view(page, w => w.battle.session.battle.state().encounter.pending), held = page.locator(`.hand.rescue .hc[data-id="${id}"]`);
  await expect(held.locator('.knot .glass')).toBeVisible(); await expect(held).toHaveAttribute('aria-label', /等援護選完，這張就會消/);
  await page.waitForTimeout(300); await shot(page, '等待援護');
  // 說明對著那張牌，不蓋住首領的名稱、弱點和「選一張」那句
  const [told] = await rects(page, '.web-wait'), away = [...await rects(page, '.foe-bar'), ...await rects(page, '.ask:not([hidden])'), ...await rects(page, '.foe-next'), ...await rects(page, '.hand.rescue .hc')];
  for (const box of away) expect(told!.right <= box.left + 1 || told!.left >= box.right - 1 || told!.bottom <= box.top + 1 || told!.top >= box.bottom - 1).toBe(true);
  if (isMobile) await expectTidy(page, { ignore: '.sr, .fx, .tally, .loss' });
  // 斬另一張，等著的那張接著被帶動
  const other = page.locator(`.hand.rescue .hc:not([data-id="${id}"])`).first(); await other.click(); await other.click();
  await expect.poll(() => view(page, (w, id) => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(card => card.id === id), id!), { timeout: 20_000 }).toBe(false);
  await expect(wait).toHaveCount(0); await expect(page.locator('.glass')).toHaveCount(0);
});

test('一個人打：兩端都在自己手上，用同一球絲認，預覽和觸發都有', async ({ page, site }) => {
  await fight(page, site, { crew: 1, change: { boss: 60 } });
  const all = await threads(page); expect(all.length).toBeGreaterThan(1);
  await expect(page.locator('.hand:not(.rescue) .knot.one .ball')).toHaveCount(all.length * 2); await expect(page.locator('.knot .pic, .web-ends i')).toHaveCount(0); await expect(page.locator('.web-lines g')).toHaveCount(all.length);
  await expect(page.locator(`.hand:not(.rescue) .hc[data-id="${all[0]!.ends[0]!.id}"]`)).toHaveAttribute('aria-label', /和第 \d+ 張.牌連著/);
  const best = (await pairs(page))[0]!; expect(best.linked.length).toBeGreaterThan(0);
  await spy(page); await choose(page, best.ids[0], best.ids[1]);
  await expect(page.locator('.rail .peek .pulls')).toHaveText(new RegExp(`^蛛絲 ${best.linked.map(({ chain }) => chain).join('＋')} 連$`));
  await expect.poll(() => view(page, w => w.seen.said.join())).toMatch(/蛛絲帶動另一端 \d+/); await shot(page, '一個人打-預覽');
  await view(page, w => w.battle.hand.picker.clear());
  expect(await send(page, best.at)).toBe(true); await go(page);
  await expect.poll(() => view(page, w => w.seen.lights), { timeout: 20_000 }).toBeGreaterThan(0);
  await expect.poll(async () => { const { id } = all.find(({ ends }) => ends.some(end => best.linked[0]!.cards.includes(end.id)))!.ends[0]!; return page.locator(`.hand .hc[data-id="${id}"]:not(.burst)`).count(); }, { timeout: 20_000 }).toBe(0);
  expect((await view(page, w => w.seen)).clash).toEqual([]);
});

test('換人操作、重來一波：絲結和小牌跟著換，不留舊的', async ({ page, site }) => {
  await fight(page, site, { change: { boss: 100 } });
  const check = async () => {
    const me = await view(page, w => w.battle.seat), all = await threads(page);
    await expect(page.locator('.hand:not(.rescue) .hc:not(.burst) .knot')).toHaveCount(all.flatMap(({ ends }) => ends).filter(({ seat }) => seat === me).length);
    await expect(page.locator('.web-ends i')).toHaveCount(all.flatMap(({ ends }) => ends).filter(({ seat }) => seat !== me).length);
    await expect(page.locator('.web-over svg > g, .fx .web-row')).toHaveCount(0);
  };
  await check();
  await page.locator('.mate-card[data-seat="2"]').click();
  await expect.poll(() => view(page, w => w.battle.seat)).toBe(2); await check();
  // 光跑到一半就重來
  const best = (await pairs(page))[0]!; await send(page, best.at); await go(page);
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: '暫停' }).click(); await page.getByRole('button', { name: '重試這波' }).click();
  const sure = page.getByRole('button', { name: /^(重試|確定)/ }); if (await sure.count()) await sure.last().click().catch(() => {});
  await canPick(page); await pause(page);
  await expect.poll(async () => (await threads(page)).filter(({ ends }) => ends.length === 2).length).toBeGreaterThan(0);
  if (await view(page, w => w.battle.session.shown.rows.every(({ pairs }) => pairs === 2))) await check();
});

test('減少動態：絲亮一下，不跑過去；消牌列照樣說清楚', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '跑一次就好');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fight(page, site, { change: { boss: 300 } });
  const best = (await pairs(page)).find(({ linked }) => linked.some(({ seat }) => seat))!;
  await spy(page); await send(page, best.at); await go(page);
  await expect.poll(() => view(page, w => w.seen.rows.length), { timeout: 20_000 }).toBeGreaterThan(0);
  expect(await view(page, w => w.seen)).toMatchObject({ heads: 0, clash: [] });
});

test('手牌排成三排時「下一招」只留圖示和張數，按住和朗讀還是有名稱；兩排時照舊', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.setViewportSize({ width: 667, height: 375 });
  for (const boss of ['silk', 'sand', 'thunder']) {
    await fight(page, site, { boss, change: { boss: 100 } });
    const plate = page.locator('.foe-next'), name = plate.locator('.move-name');
    await expect(plate).toHaveClass(/short/); await expect(name).toBeHidden(); await expect(plate.locator('.deal-size')).toBeVisible();
    const title = (await name.textContent())!; expect(title.length).toBeGreaterThan(1); await expect(plate).toHaveAttribute('aria-label', new RegExp(title));
    if (boss !== 'silk') continue;
    await settled(page);
    const [box] = await rects(page, '.foe-next'); await page.mouse.move(box!.left + 20, box!.top + 16); await page.mouse.down();
    await expect(page.locator('.told')).toContainText(title); await page.mouse.up();
  }
  await fight(page, site); await expect(page.locator('.foe-next')).not.toHaveClass(/short/); await expect(page.locator('.move-name')).toBeVisible();
});

test('夥伴提醒絲會一起消；第四形態另外提醒絲牌', async ({ page, site, isMobile }) => {
  // 種子 3：第一波就有我的牌被綁著
  await fight(page, site, { seed: 3 });
  const words = page.locator('.whisper .note');
  await expect(words).toBeVisible({ timeout: 20_000 }); await expect(words).toContainText(/絲|消/);
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (!isMobile) return;
  await fight(page, site, { change: { boss: 100 } });
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ color }) => color === 4))).toBe(true);
  await expect(words).toContainText('絲牌', { timeout: 40_000 });
  await expect(page.getByRole('button', { name: /^絲牌/ }).first()).toBeAttached();
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=silk') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('silk');
  for (const act of ['thread', 'cast', 'wind', 'doom']) {
    const hits = await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; w.boss.seek(length); return w.boss.heard.filter(([who, moment]) => who === act && moment === 'hit').length; }, act);
    expect(hits, act).toBe(1);
  }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
  const left = () => view(page, async w => { const { textures, geometries } = await w.starshore.rebuild(); return { textures, geometries }; }), first = await left(), again = await left();
  expect(again).toEqual(first);
});

const everyone = ['chidori', 'homura', 'yukino', 'yozuki'], won = { seen: true, wins: 1 };
const save = { version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, story: ['prologue', 'before:crab', 'after:crab', 'join:yukino', 'before:stone', 'after:stone', 'join:yozuki', 'before:forest', 'after:forest', 'before:lava', 'after:lava', 'before:frost', 'after:frost', 'before:sand', 'after:sand', 'before:thunder', 'after:thunder'], crab: won, stone: won, forest: won, lava: won, frost: won, sand: won, thunder: won };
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
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(([key, text]) => { if (localStorage.getItem(key!)) return; localStorage.setItem(key!, text!); localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, whole({ ...save, pending: ['unlock:silk'] })] as const);
  await page.goto(plain(site)); await arrived(page, 'title');
  await startButton(page).click();
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('蛛后', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/); await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐，幽絲蛛后/ }).click();
  expect((await read(page, 'before-silk', '戰前')).length).toBeGreaterThan(60);
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('幽絲蛛后');
  // 同一場只剩最後一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle'); await canPick(page);
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await page.waitForTimeout(600); await shot(page, '打贏後平靜');
  await expect(page.locator('.results')).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 30 && !await page.locator('.story[data-story=after-silk]').count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  expect((await read(page, 'after-silk', '戰後')).length).toBeGreaterThan(60);
});
