import type { Page } from '@playwright/test';
import { startButton, whole } from './player';
import { expectTidy } from './shell-audit';
import { arrived, expect, test } from './puppet-site';

// 蝕日魔狼：這一波哪兩種牌加強、下一波換哪兩種（名字右邊的一條、牌上的光框、預覽的「威力↑」）、換波時天空和牌一起換、換階和換波同一刻、等援護、夥伴提醒、重試和接著打、最後的狼嚎和跳過、減少動態、低畫質、動作，以及從港口出發到戰後。
test.describe.configure({ timeout: 180_000, mode: 'parallel' });
const key = 'starshore.hunt.port.26', kinds = ['fire', 'ice', 'thunder', 'dark', 'fifth'], names = ['火', '冰', '雷', '暗'];
/** 規則：單數波火、雷，雙數波冰、暗。 */
const strong = (wave: number) => wave % 2 ? [0, 2] : [1, 3];
interface Card { id: number; color: number }
interface State { phase: string; wave: number; boss: number; attack: { form: number }; next: { form: number }; rows: { health: number; state: string; hand: Card[] }[] }
interface Wolf {
  battle: {
    seat: number; rehearse(change: object): void;
    actors: { won: boolean; changing: boolean; sky: number; drama: { playing: string | null }; foe: { boss: { moon: number } }; fighters: { chest: [number, number, number] }[] };
    session: { speed: number; battle: { state(): State; refusal(c: object): string | null }; shown: State; command(c: object): boolean; hold(why: string): void; resume(why: string): void };
    book: { partners(first: number): readonly number[]; read(a: number, b: number): { chain: number; hand: Card[]; defeats: boolean } | null };
    hand: { dirty: boolean; picker: { tap(id: number): void; clear(): void; hover(id: number | null): void } };
  };
  boss: { boss: { player: { length: number } }; heard: [string, string, number][]; change(kind: string, value: string): void; seek(ms: number): void };
  starshore: { stage: { current: string | null; quality: string; screen(x: number, y: number, z: number): [number, number] }; rebuild(): Promise<{ textures: number; geometries: number }> };
  audio: { play(name: string, options?: { rate?: number }): void };
  sounds: { name: string; rate: number }[]; shouts: string[]; covered: string[]; told: string[];
}
const view = <T, A = undefined>(page: Page, run: (window: Wolf, input: A) => T | Promise<T>, input?: A) => page.evaluate(([source, input]) => (0, eval)(`(${source})`)(window, input) as T, [run.toString(), input] as const);
let noise: string[];
test.beforeEach(({ page }) => { noise = []; page.on('console', message => { if (['error', 'warning'].includes(message.type()) && !/GPU stall|GL Driver/.test(message.text())) noise.push(message.text()); }); });
test.afterEach(() => expect(noise, '主控台不能有錯誤或警告').toEqual([]));
const plain = (site: string) => site.replace('&puppet=chidori', '');
const shot = async (page: Page, name: string) => { if (process.env.WOLF_SHOTS) await page.screenshot({ path: `${process.env.WOLF_SHOTS}/${page.viewportSize()!.width}x${page.viewportSize()!.height}-${name}.png` }); };
const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]:not(.deaf)', { timeout: 60_000 });
const pause = (page: Page) => view(page, w => w.battle.session.hold('test')), go = (page: Page) => view(page, w => w.battle.session.resume('test'));
const state = (page: Page) => view(page, w => w.battle.session.shown);
/** 四個人時，血量剛好是第 1～4 階的開頭。 */
const starts = [828, 660, 468, 252] as const;
interface Start { seed?: number; crew?: 1 | 2 | 4; wave?: number; boss?: number; seats?: Record<number, { health?: number; charge?: number; ward?: boolean }> }
/** 進場之後規則時間先停著，隊友不會搶先出招。 */
async function fight(page: Page, site: string, { seed = 7, crew = 4, ...change }: Start = {}) {
  await page.goto(`${plain(site)}&battle=eclipse&seed=${seed}${crew < 4 ? `&crew=${crew}` : ''}`);
  await arrived(page, 'battle');
  await view(page, (w, change) => { w.battle.rehearse(change); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }, change);
  await arrived(page, 'battle'); await pause(page);
  await page.mouse.click(page.viewportSize()!.width * .35, 60);
  await canPick(page);
}
/** 每一格看：招式大字寫了什麼、有沒有蓋到隊伍的臉；放過的聲音。 */
const spy = (page: Page) => view(page, w => {
  w.sounds = []; w.shouts = []; w.covered = []; w.told = [];
  const play = w.audio.play.bind(w.audio); w.audio.play = (name, options) => { w.sounds.push({ name, rate: options?.rate ?? 1 }); play(name, options); };
  const sr = document.querySelector('.battle .sr')!; new MutationObserver(() => w.told.push(sr.textContent!)).observe(sr, { childList: true, characterData: true, subtree: true });
  const look = () => {
    requestAnimationFrame(look);
    for (const el of document.querySelectorAll<HTMLElement>('.fx .shout')) {
      const text = el.textContent!; if (!w.shouts.includes(text)) w.shouts.push(text);
      if (!el.querySelector('.omen') || Number(getComputedStyle(el).opacity) < .4 || el.getAnimations().some(move => Number(move.currentTime) < 200)) continue;
      const box = el.getBoundingClientRect(), area = document.querySelector('.battle')!.getBoundingClientRect();
      for (const { chest: [x, y, z] } of w.battle.actors.fighters) { const [u, v] = w.starshore.stage.screen(x, y + .55, z), fx = area.left + u * area.width, fy = area.top + v * area.height; if (fx > box.left - 6 && fx < box.right + 6 && fy > box.top - 6 && fy < box.bottom + 6) w.covered.push(text); }
    }
  };
  look();
});
/** 畫面上每個地方寫的都是同一種天象，而且就是規則這一波的。 */
async function agree(page: Page, wave: number) {
  const [a, b] = strong(wave), [c, d] = strong(wave + 1), sun = wave % 2 === 1, bar = page.locator('.sky-bar');
  await expect(bar).toHaveAttribute('data-sky', sun ? 'sun' : 'moon');
  await expect(bar).toHaveAttribute('aria-label', `這一波${sun ? '日蝕' : '月蝕'}，${names[a!]}牌、${names[b!]}牌威力上升；下一波${sun ? '月蝕' : '日蝕'}，${names[c!]}牌、${names[d!]}牌威力上升`);
  await expect.poll(() => page.locator('.hand:not(.rescue) .hc:not(.burst)').evaluateAll(list => list.filter(el => !!el.querySelector('.shine')).map(el => (el as HTMLElement).dataset.id).sort())).toEqual(
    await view(page, (w, strong) => w.battle.session.shown.rows[w.battle.seat]!.hand.filter(({ color }) => strong.includes(color)).map(({ id }) => String(id)).sort(), strong(wave)));
  expect(await view(page, w => w.battle.actors.sky)).toBe(sun ? 0 : 1);
}
/** 自己打到收招：能收招就收，還不能就再配一對；等援護就保留。 */
const finish = (page: Page) => expect.poll(() => view(page, w => {
  const { session, seat } = w.battle, now = session.battle.state(), { hand, state } = now.rows[seat]!;
  if (now.phase === 'end' || !now.boss) return true;
  if (session.battle.refusal({ kind: 'keep-aid' }) === null) { session.command({ kind: 'keep-aid' }); return false; }
  if (state === 'ready') return false;
  const end = document.querySelector<HTMLButtonElement>('.acts .end-turn'); if (end) { end.click(); return false; }
  for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (session.command({ kind: 'pair', seat, indices: [a, b] })) return false;
  return false;
}), { timeout: 90_000 }).toBe(true);
const nextWave = async (page: Page) => { const next = page.locator('.acts .next-go'); await expect(next).toBeVisible({ timeout: 60_000 }); await next.click(); };
const boxes = (page: Page, css: string) => page.locator(css).evaluateAll(list => list.filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom }; }));

const sizes = [null, { width: 667, height: 375 }] as const;
for (const size of sizes) for (const [form, wave] of [[0, 1], [3, 2]] as const) test(`第 ${form + 1} 階${wave % 2 ? '日蝕' : '月蝕'}${size ? '（667×375）' : ''}：名字右邊寫這一波和下一波，只有加強的牌有光框，消得到才寫「威力↑」`, async ({ page, site, isMobile }) => {
  test.skip(!!size && !isMobile, '小手機只跑一次');
  if (size) await page.setViewportSize(size);
  await fight(page, site, { wave, boss: starts[form] });
  expect((await state(page)).attack.form).toBe(form);
  await agree(page, wave);
  const bar = page.locator('.sky-bar'); await expect(bar).toContainText('威力↑'); expect(await bar.innerText()).not.toMatch(/%|痛/);
  for (const img of await bar.locator('img').all()) expect(await img.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  // 階段寫「第幾階」，才不會名字後面寫日蝕、旁邊又寫月蝕
  await expect(page.locator('.foe-name small')).toHaveText(`第${'一二三四'[form]}階`);
  await expect(async () => { const [mine] = await boxes(page, '.sky-bar'), [name] = await boxes(page, '.foe-name'), [track] = await boxes(page, '.foe-bar'); expect(mine!.left).toBeGreaterThan(name!.right); expect(mine!.right).toBeLessThan(track!.right + 2); expect(mine!.top).toBeGreaterThanOrEqual(0); }).toPass({ timeout: 5000 });
  // 選一張、看預覽：每一種配法有沒有標籤都和核心一致
  const plans = await view(page, (w, strong) => {
    const { book, session, seat } = w.battle, { hand } = session.battle.state().rows[seat]!, found: { ids: [number, number]; up: boolean }[] = [];
    hand.forEach((card, i) => { for (const j of book.partners(i)) { const plan = book.read(i, j); if (plan) { const left = new Set(plan.hand.map(({ id }) => id)); found.push({ ids: [card.id, hand[j]!.id], up: hand.some(({ id, color }) => !left.has(id) && strong.includes(color)) }); } } });
    return found;
  }, strong(wave));
  for (const up of [true, false]) {
    const plan = plans.find(plan => plan.up === up); if (!plan) continue;
    await view(page, (w, [a, b]) => { w.battle.hand.picker.clear(); w.battle.hand.picker.tap(a); w.battle.hand.picker.hover(b); w.battle.hand.dirty = true; }, plan.ids);
    await expect(page.locator('.rail .peek')).toBeVisible(); await expect(page.locator('.rail .peek .sky-tag')).toHaveCount(up ? 1 : 0);
    if (up) { const [rail] = await boxes(page, '.rail .peek'), [fate] = await boxes(page, '.rail .peek .fate'); expect(fate!.right).toBeLessThanOrEqual(rail!.right + 1); }
    await shot(page, `第${form + 1}階-預覽-${up ? '威力上升' : '沒有加強'}`);
  }
  expect(plans.some(({ up }) => up)).toBe(true);
  await view(page, w => w.battle.hand.picker.clear());
  if (isMobile) await expectTidy(page, { ignore: '.sr, .fx, .sky-bar' });
});

test('按住橫條才寫多幾 %，照規則那一階的數字', async ({ page, site }) => {
  await fight(page, site, { wave: 2, boss: starts[3] });
  const [box] = await boxes(page, '.sky-bar');
  await page.mouse.move(box!.left + 30, box!.top + 10); await page.mouse.move(box!.left + 40, box!.top + 12);
  await expect(page.locator('.told')).toHaveText('月蝕冰牌、暗牌傷害多 25%。下一波日蝕，換火牌、雷牌');
});

test('換波：天空、首領身上的記號、橫條、牌框同一刻換過去，唸得出來，大字不蓋到臉', async ({ page, site }) => {
  await fight(page, site); await spy(page); await agree(page, 1);
  await go(page); await finish(page);
  // 換過去的那一格就全部一樣，不是一個一個換
  await view(page, w => { const log = (w as unknown as { turned: string[] }).turned = [] as string[], look = () => { const { session, actors } = w.battle; if (session.shown.wave === 2 && !log.length) log.push(document.querySelector<HTMLElement>('.sky-bar')!.dataset.sky!, String(actors.sky)); requestAnimationFrame(look); }; look(); });
  await nextWave(page); await expect.poll(async () => (await state(page)).wave, { timeout: 30_000 }).toBe(2);
  await expect.poll(() => view(page, w => (w as unknown as { turned: string[] }).turned)).toEqual(['moon', '1']);
  await expect.poll(() => view(page, w => w.battle.actors.foe.boss.moon)).toBe(1); await shot(page, '換波');
  await expect.poll(() => view(page, w => w.shouts.join())).toMatch(/月蝕.*暮色降臨/);
  await canPick(page); await pause(page); await agree(page, 2);
  const { covered, told, sounds } = await view(page, w => ({ covered: w.covered, told: w.told.join(), sounds: w.sounds.map(({ name }) => name) }));
  expect(covered).toEqual([]); expect(told).toContain('月蝕，冰牌、暗牌威力上升'); expect(sounds).toContain('wind');
});

test('換階和換波同一刻：收招打進第二階，下一波開始時樣子、天象、牌都對', async ({ page, site }) => {
  await fight(page, site, { boss: starts[1] + 6, wave: 1 }); await spy(page);
  expect((await state(page)).attack.form).toBe(0);
  await go(page); await finish(page);
  await expect.poll(() => view(page, w => w.battle.actors.drama.playing), { timeout: 60_000, intervals: [60] }).toBe('evolve');
  await expect.poll(() => view(page, w => w.sounds.some(({ name }) => name === 'howl')), { timeout: 20_000 }).toBe(true); await shot(page, '換階');
  await nextWave(page);
  await expect.poll(async () => { const { attack, wave } = await state(page); return [attack.form, wave]; }, { timeout: 60_000 }).toEqual([1, 2]);
  await canPick(page); await pause(page); await agree(page, 2); await expect(page.locator('.foe-name small')).toHaveText('第二階');
  expect(await view(page, w => w.covered)).toEqual([]); await shot(page, '換階後第二波');
});

test('三排牌的小手機：橫條、光框、「下一招」都放得下，魔狼的臉露在外面', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '小手機只跑一次');
  await page.setViewportSize({ width: 667, height: 375 });
  await fight(page, site, { wave: 3, boss: starts[3] }); await agree(page, 3);
  expect(await page.evaluate(() => document.querySelector('.rail')!.getBoundingClientRect().top)).toBeLessThan(160);
  await expect(page.locator('.foe-next')).toHaveClass(/short/); await expect(page.locator('.foe-next .move-name')).toBeHidden();
  const face = await view(page, w => { const { foe } = w.battle.actors as unknown as { foe: { where(mark: string): [number, number, number] } }, [u, v] = w.starshore.stage.screen(...foe.where('face')); return [u * innerWidth, v * innerHeight]; });
  for (const box of [...await boxes(page, '.foe-next'), ...await boxes(page, '.foe-bar'), ...await boxes(page, '.sky-bar')]) expect(face[0]! > box.left && face[0]! < box.right && face[1]! > box.top && face[1]! < box.bottom, JSON.stringify([face, box])).toBe(false);
  await expectTidy(page, { ignore: '.sr, .fx, .sky-bar' }); await shot(page, '三排牌');
});

test('夥伴的提醒：充能滿了，這一波沒加強、下一波才有時說「留到下一波」；輪到自己那一波不說', async ({ page, site }) => {
  await page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), [key, whole({ team: 4, maxTeam: 4, scene: 'port', story: ['prologue'], hints: ['boss:eclipse:sun', 'boss:eclipse:moon'] })]);
  // 千鳥是雷：月蝕波說，日蝕波不說
  await fight(page, site, { wave: 2, seats: { 0: { charge: 20 } } });
  await expect(page.locator('.whisper')).toBeVisible({ timeout: 10_000 }); await expect(page.locator('.whisper .note')).toContainText('下一波'); await shot(page, '留到下一波');
  await fight(page, site, { wave: 1, seats: { 0: { charge: 20 } } });
  await page.waitForTimeout(1500); await expect(page.locator('.whisper')).toBeHidden();
});

test('等援護：幫隊友選牌時，她的牌也看得到光框', async ({ page, site }) => {
  await fight(page, site, { wave: 2, seed: 3 });
  await view(page, w => {
    const { session, seat } = w.battle, step = () => {
      const core = session.battle, { hand, state } = core.state().rows[seat]!;
      if (!document.querySelector<HTMLElement>('.hand.rescue')!.hidden || core.state().phase === 'end') return;
      const aid = document.querySelector<HTMLElement>('.act-aid button'); if (aid && !core.refusal({ kind: 'aim', seat })) { aid.click(); return void requestAnimationFrame(step); }
      if (state === 'free') for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!core.refusal({ kind: 'pair', seat, indices: [a, b] })) { session.command({ kind: 'pair', seat, indices: [a, b] }); return void requestAnimationFrame(step); }
      requestAnimationFrame(step);
    };
    session.resume('test'); step();
  });
  await expect(page.locator('.hand.rescue')).toBeVisible({ timeout: 60_000 }); await shot(page, '援護');
  const cards = await page.locator('.hand.rescue .hc').evaluateAll(list => list.map(el => [(el as HTMLElement).dataset.kind!, !!el.querySelector('.shine')] as const)); expect(cards.length).toBeGreaterThan(0);
  for (const [kind, lit] of cards) expect(lit, kind).toBe(strong(2).includes(kinds.indexOf(kind)));
  const first = page.locator('.hand.rescue .hc').first(); await first.hover(); await first.click(); await first.click();
  await expect(page.locator('.hand.rescue')).toBeHidden({ timeout: 20_000 });
});

test('重試這波、離開再接著打：還是同一種天象', async ({ page, site }) => {
  await fight(page, site, { wave: 2 }); await agree(page, 2);
  await page.getByRole('button', { name: '暫停' }).click(); await shot(page, '暫停'); await page.getByRole('button', { name: '重試這波' }).click();
  const sure = page.getByRole('button', { name: /^(重試|確定)/ }); if (await sure.count()) await sure.last().click().catch(() => {});
  await canPick(page); await pause(page); await agree(page, 2);
  // 整個畫面重建，從存下的開頭接著打
  await view(page, w => { document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); }); await arrived(page, 'battle'); await pause(page); await canPick(page);
  await agree(page, 2);
});

test('打倒：兩倍速也聽得到最後一聲；演完停在日蝕（黑日還在），橫條收掉', async ({ page, site }) => {
  await fight(page, site, { wave: 2, boss: 2, crew: 1 }); await spy(page);
  await view(page, w => { w.battle.session.speed = 2; }); await go(page); await finish(page);
  await page.waitForSelector('.battle.won', { timeout: 60_000 }); await shot(page, '打贏');
  await expect.poll(() => view(page, w => w.sounds.filter(({ name }) => name === 'howl').length), { timeout: 20_000 }).toBe(1);
  await expect(page.locator('.sky-bar')).toBeHidden(); await expect.poll(() => view(page, w => w.battle.actors.sky), { timeout: 20_000 }).toBe(0);
});
test('打倒的演出一開始就跳過：最後一聲不會晚一步才響', async ({ page, site }) => {
  await fight(page, site, { wave: 2, boss: 2, crew: 1 }); await spy(page);
  await view(page, w => { const look = () => { if (w.battle.actors.drama.playing === 'finish') document.querySelector('.battle')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); requestAnimationFrame(look); }; look(); });
  await go(page); await finish(page);
  await page.waitForSelector('.battle.won', { timeout: 60_000 }); await page.waitForTimeout(3200);
  expect(await view(page, w => w.sounds.filter(({ name }) => name === 'howl').length)).toBe(0); expect(await view(page, w => w.battle.actors.sky)).toBe(0);
});

test('減少動態、低畫質：天象照樣換，橫條和牌都對', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '跑一次就好');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.addInitScript(() => localStorage.setItem('starshore-quality-wanted', 'low'));
  await fight(page, site); await view(page, w => { w.starshore.stage.quality = 'low'; }); await agree(page, 1);
  await go(page); await finish(page); await nextWave(page); await expect.poll(async () => (await state(page)).wave, { timeout: 30_000 }).toBe(2);
  await canPick(page); await pause(page); await agree(page, 2); await shot(page, '減少動態低畫質');
});

test('四招、換階、受擊、平靜都演得完，每招只打中一次；收掉再打開，貼圖不會越積越多', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site.replace('puppet=chidori', 'boss=eclipse') + '&t=0&alone');
  await arrived(page, 'bosses');
  expect(await view(page, w => w.starshore.stage.current)).toBe('eclipse');
  for (const act of ['dusk', 'bloodhowl', 'blacksun', 'eternal']) {
    const hits = await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; w.boss.seek(length); return w.boss.heard.filter(([who, moment]) => who === act && moment === 'hit').length; }, act);
    expect(hits, act).toBe(1);
  }
  for (const act of ['enter', 'hurt', 'broken', 'evolve-2', 'evolve-3', 'evolve-4', 'defeat', 'calm', 'idle']) await view(page, (w, act) => { w.boss.change('act', act); const { length } = w.boss.boss.player; for (let i = 0; i <= 8; i++) w.boss.seek(length * i / 8); }, act);
  const left = () => view(page, async w => { const { textures, geometries } = await w.starshore.rebuild(); return { textures, geometries }; }), first = await left(), again = await left();
  expect(again).toEqual(first);
});

const everyone = ['chidori', 'homura', 'yukino', 'yozuki'], won = { seen: true, wins: 1 }, foes = ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'silk', 'dragon'];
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
  await page.addInitScript(([key, text]) => { if (localStorage.getItem(key!)) return; localStorage.setItem(key!, text!); localStorage.setItem('starshore.hunt.results.replay', '1'); }, [key, whole({ ...save, pending: ['unlock:eclipse'] })] as const);
  await page.goto(plain(site)); await arrived(page, 'title');
  await startButton(page).click();
  const card = page.locator('.results-card[data-armed]');
  await expect(card).toContainText('魔狼', { timeout: 40_000 });
  expect(await card.locator('.results-beast img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(300);
  await shot(page, '公告卡');
  await card.getByRole('button').last().click();
  await arrived(page, 'port');
  await expect(page.locator('.port-foe img')).toHaveAttribute('src', /.+/); await shot(page, '港口');
  await page.getByRole('button', { name: /^出發討伐，蝕日魔狼/ }).click();
  expect((await read(page, 'before-eclipse', '戰前')).length).toBeGreaterThan(60);
  await arrived(page, 'battle');
  await expect(page.locator('.battle')).toContainText('蝕日魔狼');
  // 同一場只剩最後一點血，配一對就打倒
  await view(page, w => { w.battle.rehearse({ boss: 1 }); document.documentElement.dataset.screen = ''; void w.starshore.rebuild(); });
  await arrived(page, 'battle'); await canPick(page);
  await expect.poll(() => view(page, w => { const { battle } = w.battle.session, { hand } = battle.state().rows[w.battle.seat]!; if (!battle.state().boss) return true; for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) if (!battle.refusal({ kind: 'pair', seat: w.battle.seat, indices: [a, b] })) return w.battle.session.command({ kind: 'pair', seat: w.battle.seat, indices: [a, b] }); return false; }), { timeout: 30_000 }).toBe(true);
  await page.waitForSelector('.battle.won', { timeout: 60_000 });
  await page.waitForTimeout(600); await shot(page, '打贏後平靜');
  await expect(page.locator('.results')).toBeVisible({ timeout: 60_000 });
  for (let i = 0; i < 30 && !await page.locator('.story[data-story=after-eclipse]').count(); i++) {
    const next = page.locator('.results button:visible, .results-card button:visible').last();
    if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  expect((await read(page, 'after-eclipse', '戰後')).length).toBeGreaterThan(40);
});
