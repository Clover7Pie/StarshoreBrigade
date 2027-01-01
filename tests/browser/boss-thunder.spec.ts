import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 雷鳴天鵬：牌角的共鳴標記、預覽、橫條誰補的、墜落和再飛起來、收招合擊、最窄的手機、減少動態、四招，以及從港口出發到戰後。
// 一閃而過的東西一律用觀察器數，不靠剛好看到。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26';
interface Plan { chain: number; gathered?: { cards: number; full: boolean } }
interface State { phase: string; wave: number; boss: number; encounter: { flags: Record<string, number> }; rows: { state: string; pairs: number; hand: { id: number }[] }[] }
interface Seen { jumps: number; mine: number; faces: number; acts: string[]; steps: string[]; clash: number; shouts: string[]; joint: { text: string; left: number; foe: number; acts: string[] }[] }
interface Bird {
  battle: {
    seat: number; rehearse(change: object): void;
    session: { battle: { state(): State; refusal(c: object): string | null }; shown: State; command(c: object): boolean; hold(reason: string): void; resume(reason: string): void; on(run: (cue: { kind: string; step?: { kind: string; points?: number } }) => void): void };
    actors: { foe: { boss: { player: { action: string } } } };
    book: { partners(first: number): readonly number[]; read(a: number, b: number): Plan | null };
    hand: { dirty: boolean; picker: { tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null; onFrame(run: () => void): () => void }; rebuild(): Promise<{ textures: number; geometries: number }> };
  seen: Seen;
}
const view = <T, A = undefined>(page: Page, run: (window: Bird, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (message.type() === 'error') noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤').toEqual([]));

const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.THUNDER_SHOTS) await page.screenshot({ path: `${process.env.THUNDER_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]', { timeout: 60_000 });
async function fight(page: Page, site: string, change?: object, still = false, seed = 7) {
  await page.goto(`${plain(site)}&battle=thunder&seed=${seed}`);
  await arrived(page, 'battle');
  if (change) { await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change); await arrived(page, 'battle'); }
  // 隊友也在搶著補，要逐項比對時先停住時間
  if (still) await view(page, w => w.battle.session.hold('test'));
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
  await page.waitForSelector('.battle:not(.deaf)');
}
type Pair = readonly [number, number];
interface Choice { at: Pair; ids: Pair; cards: number; full: boolean }
/** 所有配法和核心預覽的共鳴，補最多的排前面。 */
const pairs = (page: Page) => view(page, w => {
  const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: Choice[] = [];
  hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (plan) found.push({ at: [i, j], ids: [card.id, hand[j]!.id], cards: plan.gathered?.cards ?? 0, full: !!plan.gathered?.full }); } });
  return found.sort((a, b) => b.cards + (b.full ? 100 : 0) - a.cards - (a.full ? 100 : 0));
});
/** 數橫條跳了幾下、貼了幾次頭像、首領演過哪些動作，還有橫條和「下一招」有沒有相碰。 */
const spy = (page: Page) => view(page, w => {
  const seen: Seen = w.seen = { jumps: 0, mine: 0, faces: 0, acts: [], steps: [], clash: 0, shouts: [], joint: [] }, banner = document.querySelector<HTMLElement>('.banner')!;
  new MutationObserver(() => { const jumps = banner.querySelectorAll('.jump').length; seen.jumps += jumps; seen.mine += banner.querySelectorAll('.mine').length; seen.faces += banner.querySelectorAll('.by img').length; }).observe(banner, { childList: true });
  new MutationObserver(list => { 
    for (const { addedNodes } of list) for (const node of addedNodes) if ((node as HTMLElement).classList?.contains('shout')) seen.shouts.push(node.textContent!);
    for (const { addedNodes } of list) for (const node of addedNodes) if ((node as HTMLElement).classList?.contains('joint')) {
      const { foe, fighters } = w.battle.actors as unknown as { foe: { where(mark: string): readonly [number, number, number] }; fighters: { head: readonly [number, number, number]; body: { player: { action: string } } }[] }, stage = w.starshore.stage as unknown as { screen(x: number, y: number, z: number): readonly [number, number] }, box = (node as HTMLElement).getBoundingClientRect();
      seen.joint.push({ text: node.textContent!, left: box.left / innerWidth, foe: stage.screen(...foe.where('core'))[0], acts: fighters.map(({ body }) => body.player.action) });
    }
  }).observe(document.querySelector('.battle')!, { childList: true, subtree: true });
  w.battle.session.on(cue => { if (cue.kind === 'step') seen.steps.push(cue.step!.kind); });
  w.starshore.stage.onFrame(() => {
    const { action } = w.battle.actors.foe.boss.player; if (seen.acts.at(-1) !== action) seen.acts.push(action);
  });
});
/** 橫條動畫停下來以後，有沒有碰到「下一招」。 */
const clash = (page: Page) => view(page, () => { const banner = document.querySelector<HTMLElement>('.banner:not(:empty)'), next = document.querySelector<HTMLElement>('.deal-size')?.parentElement; if (!banner || !next || banner.getAnimations().length) return -1; return Math.max(0, banner.getBoundingClientRect().right - next.getBoundingClientRect().left - 4); });
const send = (page: Page, at: Pair) => expect.poll(() => view(page, (w, indices) => w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices }), at), { timeout: 30_000 }).toBe(true);
const choose = (page: Page, first: number, over: number | null = null) => view(page, (w, [first, over]) => { const { hand } = w.battle; hand.picker.clear(); hand.picker.tap(first!); hand.picker.hover(over!); hand.dirty = true; }, [first, over]);
const down = (page: Page) => view(page, w => !!w.battle.session.shown.encounter.flags.grounded);

test('選第一張：牌角標出補幾張，會墜落的才用金色；預覽和唸出來的字都一樣，標記不超出那張牌', async ({ page, site }) => {
  await fight(page, site, undefined, true);
  const all = await pairs(page), best = all[0]!, mates = all.filter(({ at }) => at[0] === best.at[0]);
  expect(best.cards).toBeGreaterThan(0);
  await choose(page, best.ids[0]);
  await expect(page.locator('.hand:not(.rescue) .hc .gather')).toHaveCount(mates.filter(({ cards }) => cards).length);
  await expect(page.locator('.hand:not(.rescue) .hc .gather.full')).toHaveCount(mates.filter(({ full }) => full).length);
  const target = page.locator(`.hand:not(.rescue) .hc[data-id="${best.ids[1]}"]`);
  await expect(target).toHaveAttribute('aria-label', best.full ? /湊滿共鳴，會墜落/ : new RegExp(`補 ${best.cards} 張共鳴`));
  const over = await target.evaluate(el => { const a = el.getBoundingClientRect(), b = el.querySelector('.gather')!.getBoundingClientRect(); return [a.top - b.top, b.right - a.right, b.height / a.height]; });
  expect(over[0]).toBeLessThanOrEqual(2); expect(over[1]).toBeLessThanOrEqual(3); expect(over[2]).toBeLessThan(.4);
  await shot(page, '選牌');
  await choose(page, best.ids[0], best.ids[1]);
  await expect(page.locator('.peek .gather')).toHaveText(best.full ? '墜落！' : new RegExp(`${best.cards}$`));
  await shot(page, '預覽');
});

test('補到共鳴時橫條跳一下、貼上補的人；湊滿就摔下來，收招全隊合擊，下一波再飛起來', async ({ page, site }) => {
  await fight(page, site, undefined, true);
  await spy(page);
  expect(await clash(page)).toBeLessThanOrEqual(0);
  await send(page, (await pairs(page))[0]!.at);
  await view(page, w => w.battle.session.resume('test'));
  await expect.poll(() => view(page, w => w.seen.faces), { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => down(page), { timeout: 60_000 }).toBe(true);
  await expect(page.locator('.banner.gathers[data-kind=done]')).toContainText('合擊＋28');
  await expect.poll(() => clash(page), { timeout: 10_000 }).toBe(0);
  await expect.poll(() => view(page, w => w.seen.acts.includes('fallen-in'))).toBe(true);
  await shot(page, '墜落');
  const wave = await view(page, w => w.battle.session.shown.wave);
  // 還有牌能配、又沒守住時不能收招，就再配一對
  await expect.poll(() => view(page, w => {
    const { session, seat, book } = w.battle, hand = session.battle.state().rows[seat]!.hand, turn = (kind: string) => session.command({ kind, seat });
    if (!turn('finish') && !turn('settle')) for (let i = 0; i < hand.length; i++) if (book.partners(i).some(j => session.command({ kind: 'pair', seat, indices: [i, j] }))) break;
    return w.seen.steps.includes('team-hit');
  }), { timeout: 60_000, intervals: [300] }).toBe(true);
  await page.getByRole('button', { name: '下一波', exact: true }).click({ timeout: 60_000 });
  await expect.poll(() => view(page, w => w.battle.session.shown.wave), { timeout: 60_000 }).toBeGreaterThan(wave);
  await expect.poll(() => view(page, w => w.seen.acts.some(act => act === 'fallen-out' || act.startsWith('fallen-evolve'))), { timeout: 30_000 }).toBe(true);
  const seen = await view(page, w => w.seen);
  expect(seen.shouts).toEqual(expect.arrayContaining(['天鵬墜落！', '全隊合擊！']));
  // 合擊的數字寫在天鵬身上，不在隊伍那一邊；四個人都在揮重劈
  expect(seen.joint).toHaveLength(1);
  expect(seen.joint[0]!.text).toBe('合擊28'); expect(seen.joint[0]!.left).toBeGreaterThan(.5); expect(Math.abs(seen.joint[0]!.foe - seen.joint[0]!.left)).toBeLessThan(.2);
  expect(seen.joint[0]!.acts).toEqual(['heavy', 'heavy', 'heavy', 'heavy']);
  // 隊友同時出招，晚打中的刀不會讓牠飛回去再摔一次
  const before = seen.acts.slice(0, seen.acts.findIndex(act => act === 'fallen-out' || act.startsWith('fallen-evolve')));
  expect(before.filter(act => act === 'fallen-in')).toHaveLength(1); expect(before.slice(before.indexOf('fallen-in')).every(act => act.startsWith('fallen'))).toBe(true);
  // 摔下來的那一段不會被接著打中的刀打斷
  expect(seen.acts[seen.acts.indexOf('fallen-in') + 1]).toMatch(/^fallen/);
  await canPick(page);
  await expect.poll(() => down(page)).toBe(false);
  await expect(page.locator('.banner.gathers .need').first()).toBeVisible();
});

test('同一刀湊滿又打倒：直接演打倒，不先喊墜落、不先摔下來', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await fight(page, site, { boss: 1 }, true);
  await spy(page);
  // 剛好湊滿的牌很難遇到，直接讓最後一刀同時湊滿
  await view(page, w => { const { mechanic } = (w.battle.actors as unknown as { kit: { mechanic: { stance(state: State): string } } }).kit; mechanic.stance = ({ boss }) => boss ? 'idle' : 'fallen'; });
  await view(page, w => w.battle.session.resume('test'));
  await send(page, (await pairs(page))[0]!.at);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await expect.poll(() => view(page, w => w.seen.acts.some(act => act.endsWith('defeat')))).toBe(true);
  const { acts, shouts } = await view(page, w => w.seen);
  expect(acts).toContain('defeat'); expect(acts.filter(act => act.startsWith('fallen'))).toEqual([]);
  expect(shouts).not.toContain('天鵬墜落！');
});

test('最窄的手機、第四階、減少動態：四種顏色放得下，不碰到下一招；頭露在血條下面', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '只看小螢幕');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { boss: 160 });
  await expect(page.locator('.banner.gathers .need')).toHaveCount(4);
  await expect.poll(() => clash(page), { timeout: 10_000 }).toBe(0);
  const [face, bar, hand] = await view(page, w => {
    const { foe } = w.battle.actors as unknown as { foe: { where(mark: string): readonly [number, number, number] } }, stage = w.starshore.stage as unknown as { screen(x: number, y: number, z: number): readonly [number, number] };
    const rail = document.querySelector<HTMLElement>('.hand:not(.rescue)')!.getBoundingClientRect().top;
    return [stage.screen(...foe.where('face'))[1] * innerHeight, document.querySelector<HTMLElement>('.deal-size')!.getBoundingClientRect().bottom, rail];
  });
  expect(face).toBeGreaterThan(bar! - 6); expect(face).toBeLessThan(hand!);
  await shot(page, '第四階');
});

test('四招、換階、墜落、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=thunder') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('thunder');
  const heard = (act: string, moment: string) => view(page, (w, [act, moment]) => { w.boss.change('act', act!); w.boss.seek(w.boss.boss.player.length); return w.boss.heard.filter(([who, what]) => who === act && what === moment).length; }, [act, moment]);
  for (const act of ['feather', 'storm', 'barrage', 'judgment']) { expect(await heard(act, 'hit'), act).toBe(1); expect(await heard('fallen-' + act, 'land'), act).toBe(1); }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'fallen-in', 'fallen', 'fallen-hurt', 'fallen-out', 'fallen-evolve-3', 'fallen-defeat', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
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
  await port(page, site, { pending: ['unlock:thunder'], lava: won, frost: won, sand: won }, true);
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('天鵬', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/);
  await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐，雷鳴天鵬/ }).click();
  const before = await read(page, 'before-thunder', '戰前');
  expect(before).toContain('全隊一起湊'); expect(before).toContain('打下來');
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('雷鳴天鵬');
  // 同一場只剩最後一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await canPick(page);
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await page.waitForTimeout(600); await shot(page, '打贏後平靜');
  const results = page.locator('.results');
  await expect(results).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 30 && !await page.locator('.story[data-story=after-thunder]').count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  const after = await read(page, 'after-thunder', '戰後');
  expect(after).toContain('山頂的機器'); expect(after).toContain('黑日變大了');
});
