import type { CDPSession, Page } from '@playwright/test';
import type { Battle, BattleState, PairPreview } from '../../src/game/core';
import { arrived, expect } from './shell-site';

export interface Played {
  /** 出招當下畫面標的連數（預覽開著時是預覽的連數）。 */
  label: number; plan: PairPreview; chain: number; removed: number; hand: string; shown: string;
}
/** ?debug 時戰鬥畫面掛出來的東西。 */
interface Debug {
  seat: number; timing: number[];
  session: { battle: Battle; shown: BattleState; speed: number; version: number; hold(why: string): void; resume(why: string): void; command(c: object): boolean; on(f: (cue: { kind: string; entry?: { type: string; seat: number; act: string; steps: { kind: string; cards?: unknown[] }[] } }) => void): void };
  book: { open: boolean; best(): readonly [number, number] | null | undefined };
  hand: { dirty: boolean; picker: { pick: number | null; target: number | null; mode: string } };
  rehearse(change: { boss?: number; rival?: number }): void;
}
export type BattleWindow = { battle: Debug; played: Played[]; sent: string[]; starshore: { rebuild(): Promise<unknown>; nav: { path: string[] } } };

export async function enter(page: Page, site: string, seed = 20261224, boss = 'crab') {
  await page.goto(`${site}&battle=${boss}&seed=${seed}`);
  await arrived(page, 'battle');
}
export const canPick = (page: Page) => page.waitForSelector('.battle[data-state=pick]:not(.deaf)', { timeout: 60_000 });

/** 一輪到能選牌的那一格就停住規則時間，隊友不會搶先出招。登場要靠時間演完，所以不能更早停。 */
export async function pickStill(page: Page) {
  await page.waitForFunction(() => {
    if (document.querySelector<HTMLElement>('.battle')?.dataset.state !== 'pick') return false;
    (window as unknown as BattleWindow).battle.session.hold('test');
    return true;
  }, null, { timeout: 60_000 });
  await canPick(page);
}

/** 從指定的首領血量與牌陣張數重新開場。 */
export async function rehearse(page: Page, change: { boss?: number; rival?: number }) {
  await page.evaluate(async change => {
    const w = window as unknown as BattleWindow;
    w.battle.rehearse(change);
    await w.starshore.rebuild();
  }, change);
  await arrived(page, 'battle');
}

/** 記下每次出招：當下的標示、核心的預覽、實際打出的結果。 */
export const record = (page: Page, speed = 1) => page.evaluate(speed => {
  const w = window as unknown as BattleWindow, { session, seat } = w.battle, send = session.command.bind(session);
  session.speed = speed;
  w.played = []; w.sent = [];
  let waiting: Played | null = null;
  const list = (hand: { id: number; color: number }[]) => hand.map(card => card.id + ':' + card.color).join();
  session.command = command => {
    const { kind, indices } = command as { kind: string; indices: [number, number] };
    let next: Played | null = null;
    if (kind === 'pair') {
      const id = session.battle.state().rows[seat]!.hand[indices[1]]!.id, peek = document.querySelector('.peek:not([hidden]) .combo');
      const label = parseInt((peek ?? document.querySelector(`.hc[data-id="${id}"] .link`))?.textContent ?? '');
      next = { label, plan: session.battle.previewPair(seat, ...indices)!, chain: 0, removed: 0, hand: '', shown: '' };
    }
    const accepted = send(command);
    if (accepted) w.sent.push(kind);
    if (accepted && next) { waiting = next; next.hand = list(session.battle.state().rows[seat]!.hand); }
    return accepted;
  };
  session.on(cue => {
    if (cue.kind !== 'rest' || cue.entry?.seat !== seat || cue.entry.act !== 'pair' || !waiting) return;
    const hits = cue.entry.steps.filter(step => step.kind === 'hit');
    waiting.chain = hits.length; waiting.removed = hits.reduce((sum, hit) => sum + hit.cards!.length, 0);
    waiting.shown = list(session.shown.rows[seat]!.hand);
    w.played.push(waiting);
    waiting = null;
  });
}, speed);

/** 標示、預覽、實際三者相同。 */
export function agree(played: readonly Played[]) {
  for (const { label, plan, chain, removed, hand, shown } of played) {
    expect(label).toBe(plan.chain);
    expect(chain).toBe(plan.chain);
    expect(removed).toBe(plan.removed);
    expect(hand).toBe(plan.hand.map(card => card.id + ':' + card.color).join());
    expect(shown).toBe(hand);
  }
}
export const played = (page: Page) => page.evaluate(() => (window as unknown as BattleWindow).played);
export const sent = (page: Page) => page.evaluate(() => (window as unknown as BattleWindow).sent.length);
export const picker = (page: Page) => page.evaluate(() => {
  const { pick, target, mode } = (window as unknown as BattleWindow).battle.hand.picker;
  return { pick, target, mode };
});

/** 算完之後最好的一組（牌的代號）；沒有可配的是 null。 */
export const bestPair = (page: Page): Promise<[number, number] | null> => page.waitForFunction(() => {
  const { session, seat, book } = (window as unknown as BattleWindow).battle;
  if (!book.open) return 'closed';
  // 登場或特寫剛收掉的那一下，按下去還不算。
  if (document.querySelector('.battle.deaf')) return false;
  const best = book.best(), { hand } = session.battle.state().rows[seat]!;
  return best === undefined ? false : best === null ? 'none' : best.map(i => hand[i]!.id);
}, null, { timeout: 60_000 }).then(async handle => { const value = await handle.jsonValue(); return Array.isArray(value) ? value as [number, number] : null; });

/** 牌在螢幕上的中心。等牌停下來才量。 */
export async function spot(page: Page, id: number) {
  const read = () => page.evaluate(id => {
    const { hand } = (window as unknown as BattleWindow).battle, card = document.querySelector(`.hc[data-id="${id}"]`), box = card?.getBoundingClientRect();
    return box && !hand.dirty && !card!.getAnimations().length ? { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) } : null;
  }, id);
  let last = await read();
  await expect.poll(async () => last = await read()).not.toBeNull();
  return last!;
}

/** 等到能選牌、能收招或這一波結束。 */
export const turn = (page: Page) => page.waitForFunction(() => {
  const state = (document.querySelector('.battle') as HTMLElement | null)?.dataset.state;
  if (state === 'end') return document.querySelector('.next-go, .results[data-armed]') ? 'end' : false;
  if (document.querySelector('.end-turn')) return 'finish';
  return state === 'pick' ? 'pick' : false;
}, null, { timeout: 90_000 }).then(handle => handle.jsonValue() as Promise<'end' | 'finish' | 'pick'>);

export class Touch {
  private constructor(private readonly cdp: CDPSession) {}
  static async on(page: Page) { return new Touch(await page.context().newCDPSession(page)); }
  private send(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: { x: number; y: number; id?: number }[]) {
    return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ id, ...point })) });
  }
  down(...points: { x: number; y: number }[]) { return this.send('touchStart', points); }
  move(...points: { x: number; y: number }[]) { return this.send('touchMove', points); }
  up() { return this.send('touchEnd', []); }
  cancel() { return this.send('touchCancel', []); }
  async tap(point: { x: number; y: number }) { await this.down(point); await this.up(); }
}
