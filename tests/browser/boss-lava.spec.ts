import type { Page } from '@playwright/test';
import { log, type TeamWindow, until, watch } from './battle-team';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 熔獄炎蜥：炸彈的圖和提醒、預覽寫出炸彈扣幾血、留到收招在牌上爆開、打掉就熄滅、四招，以及從港口出發到戰後。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Card { id: number; color: number; mark?: { icon: string } | null }
interface Row { pairs: number; state: string; health: number; hand: Card[] }
interface State { phase: string; wave: number; boss: number; busySeats: number[]; rows: Row[] }
interface Plan { loss: number; markLoss: number; safe: boolean; defeats: boolean; outside: number; hand: Card[] }
interface Lava {
  battle: {
    seat: number; rehearse(change: object): void;
    session: { battle: { state(): State; refusal(c: object): string | null }; shown: State; command(c: object): boolean; on(hear: (cue: { kind: string; step?: { kind: string; losses: number[]; extra: number[] } }) => void): void };
    book: { partners(first: number): readonly number[]; read(a: number, b: number): Plan | null };
    hand: { dirty: boolean; picker: { tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { action: string; length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null }; rebuild(): Promise<{ textures: number; geometries: number }> };
  seen: Seen;
}
/** 演出過程中看到過的東西，一閃而過也不會漏。 */
interface Seen { losses: number[][]; extra: number[][]; health: number[]; blasts: string[][]; lit: number; burnt: string[]; mine: number; mates: number; wilt: number; armed: boolean; shout: string; left: number }
const view = <T, A = undefined>(page: Page, run: (window: Lava, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.LAVA_SHOTS) await page.screenshot({ path: `${process.env.LAVA_SHOTS}/${page.viewportSize()!.width}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
async function fight(page: Page, site: string, change?: object, seed = 7) {
  await page.goto(`${plain(site)}&battle=lava&seed=${seed}`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  await page.waitForSelector('.battle:not(.deaf)');
}
type Pair = readonly [number, number];
interface Choice { at: Pair; ids: Pair; loss: number; markLoss: number; safe: boolean; outside: number; defused: number }
/** 所有配法、核心預覽說的扣血，和會拆掉幾顆炸彈。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: Choice[] = [];
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (!plan) continue; const left = new Set(plan.hand.map(({ id }) => id));
    found.push({ at: [i, j], ids: [card.id, hand[j]!.id], loss: plan.loss, markLoss: plan.markLoss, safe: plan.safe, outside: plan.outside, defused: hand.filter(({ id, mark }) => mark && !left.has(id)).length }); } });
  return found;
});
const send = (page: Page, at: Pair) => expect.poll(() => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices }), at), { timeout: 30_000 }).toBe(true);
/** 選好第一張、停在第二張上，預覽列就會出來。 */
const aim = (page: Page, [a, b]: Pair) => view(page, (w, [a, b]) => { const { hand } = w.battle; hand.picker.clear(); hand.picker.tap(a!); hand.picker.hover(b!); hand.dirty = true; }, [a, b]);
const rest = (page: Page, pairs: number) => expect.poll(() => view(page, w => { const { session, seat } = w.battle, now = session.battle.state(); return now.busySeats.includes(seat) ? -1 : now.rows[seat]!.pairs; }), { timeout: 30_000 }).toBe(pairs);
/** 每一格都看，把一閃而過的演出記下來。 */
const spy = (page: Page) => view(page, w => {
  const seen: Seen = w.seen = { losses: [], extra: [], health: w.battle.session.shown.rows.map(({ health }) => health), blasts: [], lit: 0, burnt: [], mine: 0, mates: 0, wilt: 0, armed: false, shout: '', left: -1 };
  w.battle.session.on(cue => { if (cue.kind === 'step' && cue.step!.kind === 'loss') { seen.losses.push(cue.step!.losses); seen.extra.push(cue.step!.extra); seen.left = w.battle.session.shown.rows[w.battle.seat]!.hand.filter(({ mark }) => mark).length; } });
  const all = (css: string) => [...document.querySelectorAll<HTMLElement>(css)];
  const look = () => {
    const blasts = all('.hand:not(.rescue) .hc .blast');
    if (blasts.length > (seen.blasts.at(-1)?.length ?? 0)) seen.blasts.push(blasts.map(el => el.querySelector('b')?.textContent ?? ''));
    seen.lit = Math.max(seen.lit, ...blasts.map(el => Number(getComputedStyle(el.querySelector('.fire')!).opacity)));
    const burnt = all('.fx .loss .blown').map(el => el.textContent!); if (burnt.length > seen.burnt.length) seen.burnt = burnt;
    seen.mine = Math.max(seen.mine, all('.hand:not(.rescue) > .snuffed').length); seen.mates = Math.max(seen.mates, all('.fx .snuffed').length); seen.wilt += all('.hc .wilt').length;
    seen.armed ||= !!document.querySelector('.rail .guard.armed');
    if (document.querySelector('.battle')!.textContent!.includes('炸彈炸傷')) seen.shout = '炸彈炸傷';
    requestAnimationFrame(look);
  };
  look();
});
const boxes = (page: Page, css: string) => page.locator(css).evaluateAll(list => list.filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; }));
/** 預覽列裡的東西各在各的位置，也不超出預覽列。 */
async function peekFits(page: Page) {
  const parts = await boxes(page, '.rail .peek > *'), fate = await boxes(page, '.rail .peek .fate > *'), rail = (await page.locator('.rail').boundingBox())!;
  for (const list of [parts, fate]) list.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(list[i]!.right - .5));
  expect(Math.max(...parts.map(({ right }) => right), ...fate.map(({ right }) => right))).toBeLessThanOrEqual(rail.x + rail.width + .5);
}
/** 核心說會扣的，預覽列要寫得一樣：有炸彈就另外標。 */
async function told(page: Page, { ids, loss, markLoss, safe }: Choice) {
  await aim(page, ids);
  const peek = page.locator('.rail .peek');
  await expect(peek).toBeVisible();
  if (markLoss) await expect(peek.locator('.blown')).toHaveText(`${loss ? '含' : ''}−${markLoss}`); else await expect(peek.locator('.blown')).toHaveCount(0);
  if (loss) await expect(peek.locator('em')).toHaveText(`−${loss + markLoss}`); else await expect(peek.locator('em')).toHaveCount(0);
  if (safe) await expect(peek).toContainText('守住！');
  await peekFits(page);
}

test('炸彈有自己的圖，不印表情符號；預覽寫出總共扣幾血、其中炸彈幾血，和核心算的相同', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  await expect.poll(() => view(page, w => w.starshore.stage.current)).toBe('lava');
  const bombs = await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.filter(({ mark }) => mark).map(({ id }) => id));
  expect(bombs.length).toBeGreaterThan(1);
  for (const id of bombs) await expect.poll(() => page.locator(`.hand .hc[data-id="${id}"] img.seal`).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  expect(await page.locator('.battle').innerText()).not.toContain('💣');
  await expect(page.locator(`.hand .hc[data-id="${bombs[0]}"]`)).toHaveAttribute('aria-label', /爆裂印記/);
  const all = await pairs(page), by = (n: number) => all.find(({ markLoss, defused }) => markLoss === n && (n === 2 || defused > 0));
  for (const choice of [by(2), by(1), by(0), all.find(({ loss }) => loss > 0)]) if (choice) await told(page, choice);
  expect(by(2)).toBeTruthy();
  await aim(page, by(2)!.ids);
  await shot(page, '預覽');
});

test('框內守住、還有炸彈：看得出血還是會少；收招時在牌上爆開，扣的血和預覽相同', async ({ page, site }) => {
  // 種子 346：先配第 1、11 張，再配第 1、6 張，框內守住但留著一顆炸彈
  await fight(page, site, undefined, 346);
  await spy(page);
  await send(page, [0, 10]); await rest(page, 1); await canPick(page);
  const last = (await pairs(page)).find(({ at: [a, b] }) => a === 0 && b === 5)!;
  expect(last).toMatchObject({ safe: true, loss: 0, markLoss: 1 });
  await told(page, last);
  await expect(page.locator('.rail .peek')).toHaveText(/守住！−1$/);
  await shot(page, '守住但有炸彈');
  await view(page, w => w.battle.hand.picker.clear());
  await send(page, last.at);
  await expect.poll(() => view(page, w => w.seen.blasts.length), { timeout: 60_000 }).toBeGreaterThan(0);
  await shot(page, '爆開');
  await expect.poll(() => view(page, w => w.seen.shout), { timeout: 20_000 }).toBe('炸彈炸傷');
  const { seat, seen, health } = await view(page, w => ({ seat: w.battle.seat, seen: w.seen, health: w.battle.session.shown.rows.map(({ health }) => health) }));
  expect([seen.losses[0]![seat], seen.extra[0]![seat]]).toEqual([1, 1]);
  expect(health).toEqual(seen.health.map((was, i) => was - seen.losses[0]![i]!));
  expect(seen.armed).toBe(true);
  // 每顆留著的都爆，寫出來的數字加起來就是扣的血
  expect(seen.blasts.at(-1)).toHaveLength(seen.left); expect(seen.blasts.at(-1)!.filter(Boolean)).toEqual(['−1']);
  // 隊友被炸到的也標在她身上
  expect(seen.burnt.sort()).toEqual(seen.extra[0]!.filter(Boolean).map(n => `−${n}`).sort());
  expect(seen.wilt).toBe(0);
  await expect(page.locator('.hand:not(.rescue) .hc :is(.seal, .blast)')).toHaveCount(0);
});

test('打掉炸彈牌：炸彈熄滅掉下去；隊友拆掉的也看得到', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  await spy(page);
  const best = (await pairs(page)).reduce((a, b) => b.defused > a.defused ? b : a);
  expect(best.defused).toBeGreaterThan(0);
  await send(page, best.at);
  await expect.poll(() => view(page, w => w.seen.mine), { timeout: 20_000 }).toBeGreaterThan(0);
  await shot(page, '拆除');
  await expect.poll(() => view(page, w => w.seen.mates), { timeout: 60_000 }).toBeGreaterThan(0);
  await expect(page.locator('.hand > .snuffed')).toHaveCount(0);
  expect(await view(page, w => [w.seen.wilt, w.seen.blasts.length])).toEqual([0, 0]);
});

test('援護隊友時：炸彈一樣是圖，看結果就寫出炸彈還會扣幾血', async ({ page, site }) => {
  // 種子 114：玩家先不動，夜月（3）框外還有牌；斬她的第一張就守住，但炸彈還在
  await page.goto(`${plain(site)}&battle=lava&seed=114`);
  await arrived(page, 'battle');
  await canPick(page);
  await watch(page);
  await until(page, battle => battle.options(3).aid === null);
  // 畫面比規則慢半拍，頭像喊「求援」之後點下去才是援護
  await page.getByRole('button', { name: /^夜月求援/ }).click({ timeout: 30_000 });
  await expect(page.locator('.rescue .hc img.seal').first()).toBeVisible();
  expect(await page.locator('.rescue').innerText()).not.toContain('💣');
  const card = page.locator('.rescue .hc').first(), peek = page.locator('.rail .peek');
  await card.click();
  await expect(peek.locator('.blown')).toHaveText('−1');
  await expect(peek.locator('em')).toHaveCount(0);
  await expect(peek).toContainText('守住！');
  await peekFits(page);
  await shot(page, '援護');
  await view(page, w => (w as unknown as TeamWindow).battle.session.resume('test'));
  await card.click();
  expect((await log(page)).at(-1)).toEqual({ kind: 'aid', seat: 3, indices: [0] });
  // 她框內守住了，頭像的盾牌換成炸彈
  const mate = page.locator('.mate-card[data-seat="3"]');
  await expect(mate).toHaveAttribute('aria-label', /守住了，但還有炸彈/, { timeout: 20_000 });
  await expect(mate.locator('.guarded img')).toBeVisible();
  await shot(page, '頭像炸彈');
});

test('炸彈剛拆掉就換人操作：往下掉的炸彈不會留在別人的牌上', async ({ page, site }) => {
  await fight(page, site, { boss: 100 });
  const [before, after] = await view(page, w => {
    const hand = w.battle.hand as unknown as { cards: Map<number, HTMLElement>; snuff(card: HTMLElement): void; reset(): void }, count = () => document.querySelectorAll('.hand > .snuffed').length;
    hand.snuff([...hand.cards.values()].find(el => el.dataset.seal)!); const before = count(); hand.reset(); return [before, count()];
  });
  expect([before, after]).toEqual([1, 0]);
});

test('夥伴提醒先拆炸彈；第四形態另外提醒熔牌', async ({ page, site, isMobile }) => {
  await fight(page, site);
  const words = page.locator('.whisper .note');
  await expect(words).toBeVisible({ timeout: 20_000 });
  await expect(words).toContainText('炸彈');
  const { left, right } = await words.evaluate(el => { const { left, right } = el.getBoundingClientRect(); return { left, right }; });
  expect(left).toBeGreaterThanOrEqual(0); expect(right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shot(page, '炸彈提醒');
  if (!isMobile) return;
  await fight(page, site, { boss: 100 });
  expect(await view(page, w => w.battle.session.battle.state().rows[w.battle.seat]!.hand.some(({ color }) => color === 4))).toBe(true);
  await expect(words).toContainText('熔牌', { timeout: 40_000 });
  const [bottom, rail] = await page.locator('.battle').evaluate(el => [el.querySelector('.whisper')!.getBoundingClientRect().bottom, el.querySelector('.rail')!.getBoundingClientRect().top] as const);
  expect(bottom).toBeLessThanOrEqual(rail);
  await expect(page.getByRole('button', { name: /^熔牌/ }).first()).toBeAttached();
});

test('最小的手機、減少動態：標籤不蓋到別的東西，炸彈不動也看得出爆了', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, undefined, 346);
  await spy(page);
  // 預覽列和戰況列寫的都是總共扣幾血，其中炸彈幾血
  await send(page, [0, 10]); await rest(page, 1); await canPick(page);
  await expect(page.locator('.rail .life .blown')).toHaveText('含−1');
  const [tag] = await boxes(page, '.rail .life .blown'), [turns] = await boxes(page, '.rail .turns');
  expect(tag!.right).toBeLessThanOrEqual(turns!.left);
  await shot(page, '最小手機');
  const last = (await pairs(page)).find(({ at: [a, b] }) => a === 0 && b === 5)!;
  await told(page, last);
  await view(page, w => w.battle.hand.picker.clear());
  await send(page, last.at);
  await expect.poll(() => view(page, w => w.seen.blasts.length), { timeout: 60_000 }).toBeGreaterThan(0);
  expect(await view(page, w => w.seen.lit)).toBe(1);
  await shot(page, '減少動態爆開');
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=lava') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('lava');
  for (const act of ['cinder', 'breath', 'erupt', 'inferno']) {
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

test('公告卡、港口用新的小圖；從港口出發，對話先說清楚炸彈怎麼處理，看完就開打', async ({ page, site }) => {
  await port(page, site, { pending: ['unlock:lava'] }, true);
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('炎蜥', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/);
  await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  const said = await read(page, 'before-lava', '戰前');
  expect(said).toContain('打掉就拆了，留到收招就會炸'); expect(said).toContain('一排最多扣兩滴血');
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('熔獄炎蜥');
  // 看完劇情進場時鏡頭還在移動，場上的字也不能掉到手牌上
  const [ground, rail] = await page.locator('.battle').evaluate(el => [parseFloat(el.querySelector<HTMLElement>('.actors')!.style.getPropertyValue('--ground')), parseFloat(el.querySelector<HTMLElement>('.rail')!.style.top)] as const);
  expect(ground).toBeGreaterThan(rail - 20); expect(ground).toBeLessThanOrEqual(rail);
});

test('打贏炎蜥之後：在火山找到抽核心的機器，看完回港口', async ({ page, site }) => {
  await port(page, site, { lava: won, story: [...save.story, 'before:lava'], pending: ['after:lava'] }, true);
  const said = await read(page, 'after-lava', '戰後');
  expect(said).toContain('岩縫裡有台機器'); expect(said).toContain('別問我怎麼知道');
  await arrived(page, 'port');
});
