// 連線戰鬥測試共用：進房、開戰、在新戰鬥畫面上操作，以及讀各端的規則狀態來比對。
import type { Locator, Page } from '@playwright/test';
import type { BattleState } from '../../src/game/core';
import { expect } from './online';

/** 帶 ?debug 才讀得到規則狀態。 */
export const roomPage = '/room.html?debug';

export const members = (page: Page) => page.getByRole('list', { name: '房間成員' }).getByRole('listitem');
export const rows = (page: Page) => page.getByRole('list', { name: '房間列表' }).getByRole('listitem');

export async function create(page: Page, name: string, { seats = 2, room = '討伐房', password = '', tint = '' } = {}) {
  await page.goto(roomPage);
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  if (tint) await page.locator(`#colors [title="${tint}"]`).click();
  await page.getByRole('textbox', { name: '房名' }).fill(room);
  if (password) await page.getByRole('textbox', { name: '密碼（4 位英數字，留空為公開房）' }).fill(password);
  await page.getByRole('combobox', { name: '人數上限' }).selectOption(String(seats));
  await page.getByRole('button', { name: '建立房間' }).click();
  await expect(page.getByRole('heading', { name: room })).toBeVisible();
}
export async function join(page: Page, name: string, { room = '討伐房', tint = '' } = {}) {
  await page.goto(roomPage);
  await page.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  if (tint) await page.locator(`#colors [title="${tint}"]`).click();
  await page.getByRole('button', { name: '重整大廳' }).click();
  await rows(page).filter({ hasText: room }).getByRole('button', { name: '加入' }).click();
  await expect(page.getByRole('heading', { name: room })).toBeVisible();
}
export const start = async (pages: readonly Page[]) => { for (const page of pages) await page.getByRole('button', { name: '準備開始' }).click(); };

export const field = (page: Page) => page.locator('#battle .battle');
/** 戰鬥畫面進場了（不一定能出招）。 */
export const entered = (page: Page) => expect(field(page)).toHaveAttribute('data-state', /./, { timeout: 60_000 });
/** 開場演完，輪得到自己出招。 */
export const canPlay = (page: Page) => expect(field(page)).toHaveAttribute('data-state', 'pick', { timeout: 60_000 });

interface Party {
  /** 房名。 */
  room?: string;
  /** 每一席選的顏色，沒寫就用預設。 */
  tints?: readonly string[];
  /** 進房之前先準備這一頁。 */
  prepare?(page: Page, seat: number): Promise<void>;
}
/** 依序進房並開戰，回傳各玩家的頁面，第一位是房主。 */
export async function fight(player: () => Promise<Page>, names: readonly string[], party: Party = {}): Promise<[Page, Page, Page, Page]> {
  const pages = await gather(player, names, party);
  await start(pages);
  for (const page of pages) await canPlay(page);
  return pages;
}
/** 只進房，還沒按準備。 */
export async function gather(player: () => Promise<Page>, names: readonly string[], { room = '討伐房', tints = [], prepare }: Party = {}) {
  const pages: Page[] = [];
  for (const [seat, name] of names.entries()) {
    const page = await player(), tint = tints[seat];
    pages.push(page);
    await prepare?.(page, seat);
    if (seat) await join(page, name, { room, tint }); else await create(page, name, { seats: Math.max(2, names.length), room, tint });
  }
  await expect(members(pages[0]!)).toHaveCount(names.length);
  return pages as [Page, Page, Page, Page];
}

export interface Look {
  /** 首領血量、首領牌陣、各席牌陣和資源、報酬：各端要完全相同的規則狀態。 */
  rules: string; boss: number; wave: number; phase: string; paid: number; best: number;
  hands: number[][]; health: number[]; charge: number[]; states: string[]; pairs: number[];
  round: number; repaints: number; check: string; pending: boolean; paused: boolean; restoring: boolean;
  /** 畫面上自己的手牌和隊友牌上的血量，和規則狀態相同。 */
  drawn: boolean;
}
interface Mark { icon: string; link?: number }
interface Snap { progress: { boss: number } }
interface Debug {
  seat: number;
  session: { battle: { state(): BattleState; refusal(command: object): string | null; previewPair(seat: number, a: number, b: number): { chain: number } | null; waveStart(): Snap; report(event: 'finish'): object } };
  book: { open: boolean; best(): readonly [number, number] | null | undefined };
  match: { round: number; repaints: number; waveCheck: string; pending: boolean; paused: boolean; restoring: boolean; setup: { boss: string }; denied(): void; restore(dump: object): boolean; missed(entry: object): void };
}
export type FieldWindow = { battle: Debug };
export type { Mark };

export const look = (page: Page): Promise<Look> => page.evaluate(() => {
  const { session, match, seat } = (window as unknown as FieldWindow).battle, state = session.battle.state(), { rows } = state;
  const ids = [...document.querySelectorAll<HTMLElement>('.hand .hc:not(.burst, .gone)')].map(card => Number(card.dataset.id)).sort((a, b) => a - b);
  const mates = [...document.querySelectorAll<HTMLElement>('.crewmates .mate-card')];
  return {
    rules: JSON.stringify([state.wave, state.phase, state.boss, state.aid, state.attack, state.rivalCards, state.paid, state.best,
      rows.map(({ health, charge, state, hand, pairs, ward }) => [health, charge, state, pairs, ward, hand.map(card => [card.id, card.color, card.mark])])]),
    boss: state.boss, wave: state.wave, phase: state.phase, paid: state.paid, best: state.best,
    hands: rows.map(row => row.hand.map(card => card.color)), health: rows.map(row => row.health), charge: rows.map(row => row.charge), states: rows.map(row => row.state), pairs: rows.map(row => row.pairs),
    round: match.round, repaints: match.repaints, check: match.waveCheck, pending: match.pending, paused: match.paused, restoring: match.restoring,
    drawn: ids.join() === rows[seat]!.hand.map(card => card.id).sort((a, b) => a - b).join()
      && mates.length === rows.length - 1 && mates.every(card => card.querySelector('.vital em')!.textContent === String(rows[Number(card.dataset.seat)]!.health)),
  };
});
/** 每一端的規則狀態收斂到完全相同，畫面上的牌和血量也跟上，傳回那一份。 */
export async function agree(pages: readonly Page[], timeout = 60_000): Promise<Look> {
  let all: Look[] = [];
  await expect.poll(async () => {
    all = await Promise.all(pages.map(look));
    return all.every(one => !one.pending && one.phase !== 'busy' && one.drawn && one.rules === all[0]!.rules);
  }, { timeout }).toBe(true);
  return all[0]!;
}

/** 算完之後最好的一組（牌的代號）；沒有可配的是 null。 */
export const bestPair = (page: Page): Promise<[number, number] | null> => page.waitForFunction(() => {
  const { session, seat, book } = (window as unknown as FieldWindow).battle;
  if (!book.open) return 'closed';
  const best = book.best(), { hand } = session.battle.state().rows[seat]!;
  return best === undefined ? false : best === null ? 'none' : best.map(i => hand[i]!.id);
}, null, { timeout: 60_000 }).then(async handle => { const value = await handle.jsonValue(); return Array.isArray(value) ? value as [number, number] : null; });
/** 連數最少的一組：不會一招就守住而自動收招，也用來故意打輸。 */
const worstPair = (page: Page): Promise<[number, number] | null> => page.evaluate(() => {
  const { session: { battle }, seat } = (window as unknown as FieldWindow).battle, { hand } = battle.state().rows[seat]!;
  let found: [number, number] | null = null, least = Infinity;
  for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) {
    if (battle.refusal({ kind: 'pair', seat, indices: [i, j] })) continue;
    const plan = battle.previewPair(seat, i, j);
    if (plan && plan.chain < least) { least = plan.chain; found = [hand[i]!.id, hand[j]!.id]; }
  }
  return found;
});
export const card = (page: Page, id: number) => page.locator(`.hand .hc[data-id="${id}"]`);
/** 在自己的手牌點兩張，配一對連數最少的，之後還有一對可以配。 */
export async function pairUp(page: Page): Promise<void> {
  await canPlay(page);
  const pair = await worstPair(page);
  if (!pair) throw Error('沒有能配的牌');
  await card(page, pair[0]).click();
  await card(page, pair[1]).click();
}

/** 自己這一席打到收招。weak 是每次挑最差的一對，配一次就收招。 */
export async function playOut(page: Page, weak = false) {
  /** 這一席走到哪：剩幾對、狀態。出招或收招之後一定會變。 */
  const at = () => page.evaluate(() => { const { session, seat } = (window as unknown as FieldWindow).battle, now = session.battle.state(), { pairs, state } = now.rows[seat]!; return [now.phase, pairs, state].join(); });
  for (let step = 0; step < 14; step++) {
    const turn = await page.waitForFunction(() => {
      const { session, seat } = (window as unknown as FieldWindow).battle, now = session.battle.state(), el = document.querySelector<HTMLElement>('#battle .battle')!;
      if (now.phase === 'end' || now.rows[seat]!.state === 'ready') return 'done';
      if (document.querySelector('.acts .end-turn')) return 'finish';
      return el.dataset.state === 'pick' && !now.busySeats.includes(seat) ? 'pick' : false;
    }, null, { timeout: 60_000 }).then(handle => handle.jsonValue());
    if (turn === 'done') return;
    const before = await at(), pair = turn === 'finish' && weak ? null : weak ? await worstPair(page) : await bestPair(page);
    // 電腦忙的時候畫面晚一步，等這一步真的算進去再看下一步，免得空轉。
    if (pair) for (const id of pair) await card(page, id).click();
    else await page.locator('.acts .end-turn').click();
    await expect.poll(at, { timeout: 30_000 }).not.toBe(before);
  }
  throw Error('這一席一直沒有收招');
}
export const nextButton = (page: Page) => page.locator('.acts .next-go');
export const results = (page: Page) => page.locator('.crew-results');
/** 這一波結束了：等到「下一波」或結算出現。 */
export const waveOver = (page: Page) => expect(nextButton(page).or(results(page))).toBeVisible({ timeout: 60_000 });
/** 每一波各出一招就收招，直到有人倒下、出現結算。 */
export async function playToDefeat(pages: readonly Page[]) {
  for (let wave = 0; wave < 10; wave++) {
    await Promise.all(pages.map(page => playOut(page, true)));
    for (const page of pages) await waveOver(page);
    if (await results(pages[0]!).isVisible()) return;
    await nextButton(pages[0]!).click();
    for (const page of pages) await canPlay(page);
  }
  throw Error('戰鬥沒有結束');
}
/** 選單裡的「重試這波」。 */
export async function openMenu(page: Page) { await page.getByRole('button', { name: '選單', exact: true }).click(); await expect(page.locator('.pause-sheet')).toBeVisible(); }
/** 從選單退出房間。 */
export async function exitRoom(page: Page) {
  await openMenu(page);
  await page.getByRole('button', { name: '退出房間' }).click();
  await page.getByRole('button', { name: '退出', exact: true }).click();
  await expect(page.locator('#lobby')).toBeVisible();
}
/** 所有端的首領只剩這麼多血，從這一波的開頭重新打。用來打出真的勝利。 */
export async function weaken(pages: readonly Page[], boss: number) {
  for (const page of pages) {
    expect(await page.evaluate(boss => { const { match, session } = (window as unknown as FieldWindow).battle; const start = session.battle.waveStart(); return match.restore({ snapshot: { ...start, progress: { ...start.progress, boss } }, round: match.round, log: [] }); }, boss)).toBe(true);
    await expect.poll(async () => (await look(page)).boss).toBe(boss);
  }
  for (const page of pages) await canPlay(page);
}
export const bossOf = (page: Page) => page.evaluate(() => (window as unknown as FieldWindow).battle.match.setup.boss);

/** 新存檔裡這隻首領的紀錄。 */
export const record = (page: Page, boss: string) => page.evaluate(id => JSON.parse(localStorage.getItem('starshore.hunt.port.26') ?? '{}')[id] ?? null, boss);
export const mate = (page: Page, seat: number) => page.locator(`.crewmates .mate-card[data-seat="${seat}"]`);
export const vote = (page: Page, choice: string, who: string) => page.getByRole('button', { name: `${choice}（${who}）`, exact: true });
export const rejoin = (page: Page) => rows(page).getByRole('button', { name: '重新連線' });
/** 同一個瀏覽器（同一份憑證）開新頁回到大廳。 */
export async function comeBack(page: Page, name: string) {
  const back = await page.context().newPage();
  back.setDefaultTimeout(10_000);
  await back.goto(roomPage);
  await back.getByRole('textbox', { name: '玩家 ID' }).fill(name);
  await back.getByRole('button', { name: '重整大廳' }).click();
  return back;
}
