import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 月冠白龍：牌角和預覽的月亮、兩個人合力破月（頭像嵌在月亮上、「破月！」和別的字不互相蓋住）、夥伴先打中、沒破時砸下來、一個人出戰、破月同一刀打倒、換階、減少動態、低畫質、四招，以及從港口出發到戰後。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Row { health: number; pairs: number; state: string; loss: number; hand: { id: number; color: number }[] }
interface State { phase: string; wave: number; boss: number; roarLoss: number; moonHits: number[]; brokenBy: string; attack: { id: string; form: number }; rows: Row[] }
interface Plan { chain: number; defeats: boolean; moon?: { kind: string; by: string }; roar?: number }
interface Box { left: number; right: number; top: number; bottom: number }
interface Seen { order: string[]; faces: number; mine: number; clash: string[]; skips: number; big: number; small: number; fall: number; open: number; lunar: string[]; loss: string[]; said: string[]; whisper: number; text: string[]; /** 一看到「破月！」就接著打這一對。 */ reply?: Pair; /** 「破月！」和自己的連數一起看得到多久（毫秒）。 */ both: number }
interface Dragon {
  battle: {
    seat: number; rehearse(change: object): void; actors: { won: boolean; changing: boolean };
    session: { speed: number; battle: { state(): State; refusal(c: object): string | null }; shown: State; command(c: object): boolean; hold(why: string): void; resume(why: string): void };
    book: { partners(first: number): readonly number[]; read(a: number, b: number): Plan | null };
    hand: { dirty: boolean; picker: { tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null; quality: string; moon: { now: { crack: number; burst: number; fall: number; here: number; open: number } } | null }; rebuild(): Promise<{ textures: number; geometries: number }> };
  seen: Seen;
}
const view = <T, A = undefined>(page: Page, run: (window: Dragon, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.DRAGON_SHOTS) await page.screenshot({ path: `${process.env.DRAGON_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
const pause = (page: Page) => view(page, w => w.battle.session.hold('test')), go = (page: Page) => view(page, w => w.battle.session.resume('test'));
const state = (page: Page) => view(page, w => w.battle.session.shown);
/** 一個人、兩個人、四個人時，從首領剩幾血開始是滿月咆哮、月蝕咆哮。第一波的牌只由種子決定。 */
const full = { 1: 87, 2: 174, 4: 367 } as const, dark = { 1: 39, 2: 77, 4: 163 } as const;
/** 進場之後規則時間先停著，隊友不會搶先出招。 */
async function fight(page: Page, site: string, { seed, crew, boss, seats }: { seed: number; crew: 1 | 2 | 4; boss: number; seats?: Record<number, { health: number }> }) {
  await page.goto(`${plain(site)}&battle=dragon&seed=${seed}${crew < 4 ? `&crew=${crew}` : ''}`);
  await arrived(page, 'battle');
  await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, { boss, ...seats ? { seats } : {} });
  await arrived(page, 'battle');
  await pause(page);
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  await page.waitForSelector('.battle:not(.deaf)');
}
type Pair = readonly [number, number];
interface Choice { at: Pair; ids: Pair; plan: Plan }
/** 所有配法和核心預覽的結果。打得到月亮的排前面，同樣打得到的連數多的在前。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: Choice[] = [];
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (plan) found.push({ at: [i, j], ids: [card.id, hand[j]!.id], plan: { chain: plan.chain, defeats: plan.defeats, ...plan.moon ? { moon: plan.moon } : {}, ...plan.roar ? { roar: plan.roar } : {} } }); } });
  return found.sort((a, b) => Number(!!b.plan.moon) - Number(!!a.plan.moon) || b.plan.chain - a.plan.chain);
});
const send = (page: Page, at: Pair) => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices }), at);
/** 打一招能打中月亮的。 */
const strike = async (page: Page, kind: 'crack' | 'break') => { const [best] = await pairs(page); expect(best!.plan.moon).toEqual({ kind, by: 'chain' }); expect(await send(page, best!.at)).toBe(true); };
/** 畫面演到裂月、破月的那一格就停住（`spy` 每格都在看）。大字照畫面時間收掉，所以寫了什麼看 `seen`，不去量畫面。 */
const struck = async (page: Page, what: 'crack' | 'break') => { await page.waitForFunction(what => { const w = window as unknown as Dragon; if (!w.seen.order.includes(what)) return false; w.battle.session.hold('test'); return true; }, what, { timeout: 30_000 }); };
/** 自己打到收招：能收招就收，還不能就再配一對。 */
const finish = async (page: Page) => {
  await expect.poll(() => view(page, w => {
    const { session, seat } = w.battle, now = session.battle.state(), { hand, state } = now.rows[seat]!;
    if (now.phase === 'end' || state === 'ready') return true;
    const end = document.querySelector<HTMLButtonElement>('.acts .end-turn'); if (end) { end.click(); return false; }
    for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (session.command({ kind: 'pair', seat, indices: [a, b] })) return false;
    return false;
  }), { timeout: 40_000 }).toBe(true);
};
const ended = (page: Page) => page.waitForFunction(() => (window as unknown as Dragon).battle.session.shown.phase === 'end', null, { timeout: 60_000 });

/** 月亮上的頭像、大字都只出現一下：每一格都看，互相蓋住就記下來。 */
const spy = (page: Page) => view(page, w => {
  const seen: Seen = w.seen = { order: [], faces: 0, mine: 0, clash: [], skips: 0, big: 0, small: 0, fall: 0, open: 0, lunar: [], loss: [], said: [], whisper: 0, text: [], both: 0 };
  const sr = document.querySelector('.battle .sr')!; new MutationObserver(() => seen.said.push(sr.textContent!)).observe(sr, { childList: true, characterData: true, subtree: true });
  // 扣血的字一寫出來就記。電腦慢的時候，月亮的 −3 和後面的總數會落在同一格，每格看一次會漏掉前一個。
  new MutationObserver(list => { for (const { addedNodes } of list) for (const el of addedNodes) if (el instanceof HTMLElement && el.matches('.loss')) { const text = (el.querySelector('.lunar') ? '月亮' : '') + el.textContent!; if (!seen.loss.includes(text)) seen.loss.push(text); } }).observe(document.querySelector('.battle .fx')!, { childList: true, subtree: true });
  const fx = document.querySelector<HTMLElement>('.battle .fx')!, zoom = () => fx.getBoundingClientRect().width / fx.offsetWidth;
  // 大字斜著、彈出來時外框會變大：取中心，用平常的大小量
  const size = (el: HTMLElement) => { const { a, b } = new DOMMatrix(getComputedStyle(el).transform); return Math.hypot(a, b) * Number(getComputedStyle(el).scale.split(' ')[0]!.replace('none', '1')); };
  const box = (el: HTMLElement): Box => { const r = el.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, k = zoom() / 2, wide = el.offsetWidth * k, tall = el.offsetHeight * k; return { left: x - wide, right: x + wide, top: y - tall, bottom: y + tall }; };
  const hit = (a: Box, b: Box, slack: number) => a.left < b.right - slack && a.right > b.left + slack && a.top < b.bottom - slack && a.bottom > b.top + slack;
  const first = (name: string) => { if (!seen.order.includes(name)) seen.order.push(name); };
  let before = performance.now();
  const look = () => {
    requestAnimationFrame(look);
    const now = performance.now(), gap = now - before; before = now;
    const all = (css: string) => [...document.querySelectorAll<HTMLElement>(css)].filter(el => el.checkVisibility({ visibilityProperty: true }) && Number(getComputedStyle(el).opacity) > .35);
    const faces = all('.moon-faces i'), crack = all('.moon-word'), broke = all('.fx .shout[data-tone=moon]'), calm = (el: HTMLElement) => size(el) < 1.1;
    for (const el of [...crack, ...broke]) if (!seen.text.includes(el.textContent!)) seen.text.push(el.textContent!);
    seen.faces = Math.max(seen.faces, faces.length); seen.mine = Math.max(seen.mine, faces.filter(el => el.matches('.mine')).length);
    if (crack.length) { first('crack'); seen.small = Math.max(seen.small, parseFloat(getComputedStyle(crack[0]!).fontSize)); }
    if (broke.length) { first('break'); if (seen.reply) { w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: seen.reply }); delete seen.reply; } if (all('.fx .combo-pop').length) seen.both += gap; seen.big = Math.max(seen.big, parseFloat(getComputedStyle(broke[0]!).fontSize)); }
    const banner = document.querySelector<HTMLElement>('.banner')!;
    if ((crack.length || broke.length) && banner.dataset.kind === 'skip') seen.skips++;
    if ((crack.length || broke.length) && all('.whisper').length) seen.whisper++;
    const moon = w.starshore.stage.moon!.now; seen.fall = Math.max(seen.fall, moon.fall); seen.open = Math.max(seen.open, moon.open);
    for (const el of all('.blown.lunar')) if (el.closest('.fx') && !seen.lunar.includes(el.textContent!)) seen.lunar.push(el.textContent!);
    const signs = all('.banner:not(:empty), .foe-next .big, .foe-bar'), words = all('.fx .combo-pop, .fx .extra, .fx .damage, .fx .mate-hit, .fx .shout:not([data-tone=moon])');
    // 頭像剛蓋上去、彈大的那一下不算；字也等彈完
    for (const face of faces) if (calm(face)) for (const other of [...signs, ...crack, ...broke, ...words.filter(calm)]) if (hit(box(face), box(other), 3)) seen.clash.push(`頭像 和 ${other.className}「${other.textContent!.trim()}」`);
    for (const word of [...crack, ...broke]) if (calm(word)) for (const other of [...signs, ...words.filter(calm)]) if (hit(box(word), box(other), 3)) seen.clash.push(`${word.textContent} 和 ${other.className}「${other.textContent!.trim()}」`);
    for (const word of broke) if (calm(word)) { const { left, right, bottom } = box(word); if (left < 0 || right > innerWidth || bottom > document.querySelector('.rail')!.getBoundingClientRect().top + 3) seen.clash.push('破月超出戰場'); }
  };
  look();
});
const seen = (page: Page) => view(page, w => w.seen);

test('牌角和預覽照核心寫：選一張後，會打裂月亮的牌才有月亮，預覽寫裂月；沒破時要扣的血含月亮 3 點', async ({ page, site, isMobile }) => {
  await fight(page, site, { seed: 1, crew: 4, boss: full[4] });
  await expect(page.locator('.banner .slot')).toHaveCount(2); await expect(page.locator('.banner .slot.ok')).toHaveCount(0);
  const all = await pairs(page), best = all[0]!; expect(best.plan).toMatchObject({ moon: { kind: 'crack', by: 'chain' }, roar: 3 });
  await view(page, (w, [id]) => { w.battle.hand.picker.tap(id); w.battle.hand.dirty = true; }, best.ids);
  const wanted = all.filter(({ ids, plan }) => ids[0] === best.ids[0] && plan.moon).map(({ ids }) => ids[1]).sort((a, b) => a - b);
  await expect.poll(() => page.locator('.hand .hc:has(.gather.lunar)').evaluateAll(list => list.map(el => Number((el as HTMLElement).dataset.id)).sort((a, b) => a - b))).toEqual(wanted);
  await page.locator(`.hand .hc[data-id="${best.ids[1]}"]`).hover();
  await view(page, (w, [, id]) => { w.battle.hand.picker.hover(id); w.battle.hand.dirty = true; }, best.ids);
  await expect(page.locator('.rail .peek .gather.lunar')).toContainText('裂月');
  await expect(page.locator('.rail .blown.lunar').first()).toHaveText('含−3');
  if (isMobile) await expectTidy(page, { ignore: '.sr, .fx' });
  await shot(page, '預覽');
});

/** 兩個人合力破月。血量剛過第三階的尾巴，所以「跳過第四階」也會跳出來。 */
const sizes = [null, { width: 667, height: 375 }] as const;
for (const size of sizes) test(`兩人合力破月${size ? '（667×375）' : ''}：自己打裂、夥伴打碎，頭像完整，「破月！」最大，橫條和別的字都讓開`, async ({ page, site, isMobile }) => {
  test.skip(!!size && !isMobile, '小手機只跑一次');
  if (size) await page.setViewportSize(size);
  await fight(page, site, { seed: 1, crew: 4, boss: 262 });
  await spy(page); await strike(page, 'crack'); await go(page);
  await struck(page, 'crack');
  await expect(page.locator('.moon-faces i')).toHaveCount(1); await expect(page.locator('.moon-faces i.mine')).toHaveCount(1);
  await expect(page.locator('.banner .slot.ok')).toHaveCount(1); await shot(page, '裂月');
  await go(page); await struck(page, 'break'); await shot(page, '破月');
  const { moonHits } = await state(page); expect(moonHits[0]).toBe(0);
  await expect(page.locator('.mate-card .struck:not([hidden])')).toHaveCount(1); await expect(page.locator(`.mate-card[data-seat="${moonHits[1]}"]`)).toHaveAttribute('aria-label', /打中月亮了/);
  await expect(page.locator('.moon-faces i')).toHaveCount(0); await expect(page.locator('.fx .shout[data-tone=moon]')).toHaveCount(0);
  const all = await seen(page);
  expect([...new Set(all.clash)]).toEqual([]);
  expect(all).toMatchObject({ order: ['crack', 'break'], faces: 2, mine: 1, skips: 0, whisper: 0, fall: 0, text: ['月亮裂了！', '破月！'] });
  expect(all.big).toBeGreaterThan(all.small * 2.5);
  expect(all.said.join()).toContain('打裂了月亮'); expect(all.said.join()).toContain('打碎了月亮');
  // 那一刻過去，「跳過第四階」才出來
  await go(page);
  await expect(page.locator('.banner')).toHaveAttribute('data-kind', 'skip'); await expect(page.locator('.banner')).toContainText('跳過第四階！');
});

test('最窄的手機排成三排牌時，戰場最矮：「破月！」照樣夠大，不被牌子蓋住；「月亮裂了」沒地方就不寫', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '小手機只跑一次');
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { seed: 11, crew: 4, boss: dark[4] });
  await spy(page); await go(page);
  // 戰場這麼矮時「月亮裂了」可能沒地方寫，所以等戰況裡有人打中
  await page.waitForFunction(() => { const w = window as unknown as Dragon; if (!w.battle.session.shown.moonHits.length || !document.querySelector('.moon-faces i')) return false; w.battle.session.hold('test'); return true; }, null, { timeout: 30_000 });
  await shot(page, '三排-裂月');
  expect(await page.evaluate(() => document.querySelector('.rail')!.getBoundingClientRect().top)).toBeLessThan(160);
  await strike(page, 'break'); await go(page); await struck(page, 'break'); await shot(page, '三排-破月');
  await expect(page.locator('.banner')).toBeHidden(); await go(page);
  await expect(page.locator('.fx .shout[data-tone=moon]')).toHaveCount(0);
  const all = await seen(page);
  expect([...new Set(all.clash)]).toEqual([]); expect(all.text).toContain('破月！'); expect(all.faces).toBe(2); expect(all.big).toBeGreaterThan(50);
  await expect(page.locator('.banner')).toBeVisible();
});

test('夥伴先打裂，自己補上就破月；月蝕那一階也一樣，收招時月亮不會砸下來', async ({ page, site }) => {
  await fight(page, site, { seed: 11, crew: 4, boss: dark[4] });
  await spy(page); await go(page); await struck(page, 'crack');
  expect((await state(page)).moonHits).toEqual([2]); await expect(page.locator('.moon-faces i:not(.mine)')).toHaveCount(1);
  await strike(page, 'break'); await go(page); await struck(page, 'break'); await shot(page, '自己打碎');
  await go(page);
  const all = await seen(page); expect([...new Set(all.clash)]).toEqual([]); expect(all).toMatchObject({ faces: 2, mine: 1, order: ['crack', 'break'] });
  await finish(page); await ended(page);
  const after = await state(page); expect(after.roarLoss).toBe(0); expect(await seen(page)).toMatchObject({ fall: 0, lunar: [] });
});

test('夥伴兩個人搶先破月：看得到是誰，自己照樣能出招', async ({ page, site }) => {
  await fight(page, site, { seed: 2, crew: 4, boss: full[4] });
  await spy(page); await go(page); await struck(page, 'break'); await shot(page, '夥伴破月');
  const { moonHits } = await state(page); expect(moonHits).toHaveLength(2); expect(moonHits).not.toContain(0);
  await expect(page.locator('.banner .slot.ok')).toHaveCount(2); await expect(page.locator('.mate-card .struck:not([hidden])')).toHaveCount(2);
  const all = await seen(page); expect([...new Set(all.clash)]).toEqual([]); expect(all).toMatchObject({ mine: 0 });
  expect((await pairs(page)).some(({ plan }) => plan.moon)).toBe(false);
  await canPick(page); expect(await send(page, (await pairs(page))[0]!.at)).toBe(true);
});

test('破月之後馬上接著打：「破月！」留著，自己的連數寫在旁邊', async ({ page, site }) => {
  await fight(page, site, { seed: 2, crew: 4, boss: full[4] });
  const { at } = (await pairs(page))[0]!;
  await spy(page); await view(page, (w, at) => { w.seen.reply = at; }, at); await go(page);
  await expect.poll(async () => (await seen(page)).both, { timeout: 30_000 }).toBeGreaterThan(80);
  await expect(page.locator('.fx .shout[data-tone=moon]')).toHaveCount(0);
  expect([...new Set((await seen(page)).clash)]).toEqual([]);
});

test('沒破月：收招時月亮砸下來，每個人多扣 3 血，寫得出是月亮砸的', async ({ page, site }) => {
  await fight(page, site, { seed: 5, crew: 2, boss: full[2] });
  const before = (await state(page)).rows.map(({ health }) => health);
  await spy(page); await strike(page, 'crack'); await go(page);
  await finish(page); await ended(page);
  const after = await state(page); expect(after.brokenBy).toBe(''); expect(after.roarLoss).toBe(3);
  after.rows.forEach((row, seat) => expect(before[seat]! - row.health, `第 ${seat + 1} 席`).toBe(Math.min(before[seat]!, row.loss)));
  await expect.poll(async () => (await seen(page)).fall, { timeout: 20_000 }).toBe(1);
  await expect.poll(async () => (await seen(page)).lunar.join()).toContain('−3'); await shot(page, '砸下來');
  await expect(page.locator('.moon-faces i')).toHaveCount(0);
  // 月亮先落地，寫一次 −3；牌的傷害接著落下，寫總數，裡面還是標出月亮那 3 點
  await expect.poll(async () => (await seen(page)).loss.some(text => /^月亮−\d+−3$/.test(text)), { timeout: 20_000 }).toBe(true);
  const { loss, order } = await seen(page); expect(order).toEqual(['crack']);
  expect(loss[0]).toBe('月亮−3');
});

test('剩下的血不到 3：月亮砸下來時只寫真的扣的血', async ({ page, site }) => {
  await fight(page, site, { seed: 5, crew: 2, boss: full[2], seats: { 0: { health: 2 }, 1: { health: 1 } } });
  await spy(page); await go(page); await finish(page); await ended(page);
  expect(await state(page)).toMatchObject({ brokenBy: '', roarLoss: 3, rows: [{ loss: 2, health: 0 }, { loss: 1, health: 0 }] });
  await expect.poll(async () => [...(await seen(page)).lunar].sort().join(), { timeout: 20_000 }).toBe('−1,−2');
});
test('一個人出戰：打中一次就破月，收招沒有月亮砸下來，也不扣那 3 血', async ({ page, site }) => {
  await fight(page, site, { seed: 10, crew: 1, boss: full[1] });
  await expect(page.locator('.banner .slot')).toHaveCount(1);
  const before = (await state(page)).rows[0]!.health;
  await expect(page.locator('.rail .blown.lunar')).toHaveText('含−3');
  await spy(page); await strike(page, 'break'); await go(page); await struck(page, 'break'); await shot(page, '一個人破月');
  await expect(page.locator('.banner')).toHaveAttribute('data-kind', 'done'); await expect(page.locator('.rail .blown.lunar')).toHaveCount(0);
  await go(page); await finish(page); await ended(page);
  const after = await state(page), all = await seen(page);
  expect(after.roarLoss).toBe(0); expect(before - after.rows[0]!.health).toBe(after.rows[0]!.loss);
  // 要扣的是框外的牌，那 3 血沒有了：同一手牌收招前的戰況列寫的就是這個數
  expect([...new Set(all.clash)]).toEqual([]); expect(all).toMatchObject({ order: ['break'], faces: 1, mine: 1, fall: 0, lunar: [], text: ['破月！'] });
});

test('破月同一刀打倒：直接演打倒，不寫破月；打贏後月亮完整、天亮起來', async ({ page, site }) => {
  await fight(page, site, { seed: 10, crew: 1, boss: 12 });
  const best = (await pairs(page)).sort((a, b) => b.plan.chain - a.plan.chain)[0]!; expect(best.plan.defeats).toBe(true); expect(best.plan.moon).toBeUndefined();
  await spy(page); await send(page, best.at); await go(page);
  await page.waitForSelector('.battle.won', { timeout: 60_000 }); await shot(page, '同一刀打倒');
  expect((await seen(page)).order).toEqual([]); await expect(page.locator('.moon-faces i')).toHaveCount(0);
  await expect.poll(() => view(page, w => { const { crack, burst, fall, here } = w.starshore.stage.moon!.now; return [crack, burst, fall, here]; }), { timeout: 30_000 }).toEqual([0, 0, 0, 1]);
});

test('破月之後打贏：平靜下來時月亮拼回完整，天空也恢復', async ({ page, site }) => {
  await fight(page, site, { seed: 10, crew: 1, boss: 22 });
  await spy(page); await strike(page, 'break'); await go(page); await struck(page, 'break'); await go(page);
  await expect.poll(async () => (await seen(page)).open).toBe(1);
  await finish(page); await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await expect.poll(() => view(page, w => { const { crack, burst, fall, here, open } = w.starshore.stage.moon!.now; return [crack, burst, fall, here, open]; }), { timeout: 30_000 }).toEqual([0, 0, 0, 1, 0]);
  await shot(page, '破月後打贏');
});

test('破月的同一波打進第四階：換階演完，新的月亮是完整的，兩格也清空', async ({ page, site }) => {
  await fight(page, site, { seed: 1, crew: 4, boss: 262 });
  await spy(page); await strike(page, 'crack'); await go(page);
  await struck(page, 'break'); await go(page);
  await finish(page); await ended(page);
  await page.waitForFunction(() => { const { actors } = (window as unknown as Dragon).battle; return !actors.changing && document.querySelector('.acts .next-go'); }, null, { timeout: 60_000 });
  await page.locator('.acts .next-go').click();
  await expect.poll(async () => { const { attack, phase } = await state(page); return [attack.form, phase]; }, { timeout: 60_000 }).toEqual([3, 'play']);
  await expect.poll(() => view(page, w => { const { crack, burst, here } = w.starshore.stage.moon!.now, hits = w.battle.session.shown.moonHits.length; return hits ? null : [crack, burst, here]; }), { timeout: 20_000 }).toEqual([0, 0, 1]);
  await expect(page.locator('.banner .slot')).toHaveCount(2); await shot(page, '第四階開波');
});

test('減少動態：月亮不掉下來，字和頭像照樣說清楚', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '跑一次就好');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fight(page, site, { seed: 5, crew: 2, boss: full[2] });
  await spy(page); await strike(page, 'crack'); await go(page); await struck(page, 'crack');
  await expect(page.locator('.moon-faces i')).toHaveCount(1); await shot(page, '減少動態-裂月'); await go(page);
  await finish(page); await ended(page);
  await expect.poll(async () => (await seen(page)).lunar.join(), { timeout: 20_000 }).toContain('−3');
  expect(await seen(page)).toMatchObject({ fall: 0 });
});

test('減少動態時破月：頭像直接換到字的兩邊，不留在字的後面', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '跑一次就好');
  await page.setViewportSize({ width: 667, height: 375 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await fight(page, site, { seed: 1, crew: 4, boss: 262 });
  await spy(page); await strike(page, 'crack'); await go(page); await struck(page, 'break'); await shot(page, '減少動態-破月'); await go(page);
  await expect(page.locator('.fx .shout[data-tone=moon]')).toHaveCount(0);
  const all = await seen(page); expect([...new Set(all.clash)]).toEqual([]); expect(all).toMatchObject({ faces: 2, mine: 1 });
});

test('低畫質：一樣破得了月', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '跑一次就好');
  await page.addInitScript(() => localStorage.setItem('starshore-quality-wanted', 'low'));
  await fight(page, site, { seed: 1, crew: 4, boss: full[4] });
  await view(page, w => { w.starshore.stage.quality = 'low'; });
  await spy(page); await strike(page, 'crack'); await go(page); await struck(page, 'break'); await shot(page, '低畫質-破月');
  expect([...new Set((await seen(page)).clash)]).toEqual([]);
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=dragon') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('dragon');
  for (const act of ['sweep', 'breath', 'fullmoon', 'eclipse']) {
    const hits = await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; w.boss.seek(length); return w.boss.heard.filter(([who, moment]) => who === act && moment === 'hit').length; }, act);
    expect(hits, act).toBe(1);
  }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
  const left = () => view(page, async w => { const { textures, geometries } = await w.starshore.rebuild(); return { textures, geometries }; }), first = await left(), again = await left();
  expect(again).toEqual(first);
});

const everyone = ['chidori', 'homura', 'yukino', 'yozuki'], won = { seen: true, wins: 1 }, foes = ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk'];
const save = { version: 26, team: 4, maxTeam: 4, scene: 'port', partners: everyone, party: everyone, story: ['prologue', 'join:yukino', 'join:yozuki', ...foes.flatMap(id => ['before:' + id, 'after:' + id])], ...Object.fromEntries(foes.map(id => [id, won])) };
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
  await page.addInitScript(([key, text]) => { if (localStorage.getItem(key!)) return; localStorage.setItem(key!, text!); localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, whole({ ...save, pending: ['unlock:dragon'] })] as const);
  await page.goto(plain(site)); await arrived(page, 'title');
  await startButton(page).click();
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('白龍', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/); await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐，月冠白龍/ }).click();
  expect((await read(page, 'before-dragon', '戰前')).length).toBeGreaterThan(60);
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('月冠白龍');
  // 同一場只剩最後一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle'); await canPick(page);
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await page.waitForTimeout(600); await shot(page, '打贏後平靜');
  await expect(page.locator('.results')).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 30 && !await page.locator('.story[data-story=after-dragon]').count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  expect((await read(page, 'after-dragon', '戰後')).length).toBeGreaterThan(40);
});
