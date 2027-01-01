import type { Page } from '@playwright/test';
import type { Battle } from '../../src/game/core';
import { type BattleWindow, canPick, pickStill } from './battle-hand';
import { arrived } from './shell-site';

/** 這一份測試會用到、battle-hand.ts 沒有列出的部分。 */
export type TeamWindow = Omit<BattleWindow, 'battle'> & { battle: BattleWindow['battle'] & { session: { holding(why: string): boolean }; rescue: { seat: number | null; pick: number | null } }; log: { kind: string; seat?: number; indices?: number[] }[] };

/** 記下玩家這邊送出、核心收下的指令。 */
export const watch = (page: Page, speed = 1) => page.evaluate(speed => {
  const w = window as unknown as TeamWindow, { session } = w.battle, send = session.command.bind(session);
  session.speed = speed; w.log = [];
  session.command = command => { const ok = send(command); if (ok) w.log.push(command as TeamWindow['log'][number]); return ok; };
}, speed);
export const log = (page: Page) => page.evaluate(() => (window as unknown as TeamWindow).log);
export const state = (page: Page) => page.evaluate(() => (window as unknown as TeamWindow).battle.session.battle.state());
export const seat = (page: Page) => page.evaluate(() => (window as unknown as TeamWindow).battle.seat);
export const options = (page: Page, seat: number) => page.evaluate(seat => (window as unknown as TeamWindow).battle.session.battle.options(seat), seat);
export const clock = (page: Page, run: boolean) => page.evaluate(run => {
  const { session } = (window as unknown as TeamWindow).battle;
  if (run) session.resume('test'); else session.hold('test');
}, run);

/** 推進規則時間到條件成立為止（最多 60 秒的規則時間），然後停住。畫面照正常流程更新。 */
export async function until(page: Page, ready: (battle: Battle) => boolean) {
  await clock(page, true);
  await page.waitForFunction(source => {
    const { session } = (window as unknown as TeamWindow).battle;
    if (!(0, eval)('(' + source + ')')(session.battle)) return false;
    session.hold('test');
    return true;
  }, ready.toString(), { timeout: 60_000 });
}

/** 從指定的戰況開場。ask 是守住後由玩家選追擊或繼續配對；seats 是席位編號對應要改的血量、充能、護符。 */
export async function begin(page: Page, site: string, { boss = 'crab', seed = 7, ask = false, life, seats, still = false }: { boss?: string; seed?: number; ask?: boolean; life?: number; /** 一能選牌就停住規則時間，隊友不會搶先出招。 */ still?: boolean; seats?: Record<number, { health?: number; charge?: number; ward?: boolean }> } = {}) {
  await page.goto(`${site}&battle=${boss}&seed=${seed}${ask ? '&follow=ask' : ''}`);
  await arrived(page, 'battle');
  if (life !== undefined || seats) {
    await page.evaluate(async change => {
      const w = window as unknown as { battle: { rehearse(change: object): void }; starshore: { rebuild(): Promise<unknown> } };
      w.battle.rehearse(change);
      await w.starshore.rebuild();
    }, { ...life === undefined ? {} : { boss: life }, ...seats ? { seats } : {} });
    await arrived(page, 'battle');
  }
  await (still ? pickStill : canPick)(page);
  await watch(page);
}
/** 現在操作的那一席配一對：剩最少的（good）或剩最多的，等播完。 */
export async function playPair(page: Page, good: boolean) {
  await page.waitForFunction(() => (window as unknown as TeamWindow).battle.book.open);
  await page.evaluate(good => {
    const { session, seat } = (window as unknown as TeamWindow).battle, { hand } = session.battle.state().rows[seat]!;
    const all = hand.flatMap((_, i) => session.battle.previewPartners(seat, i).map(item => ({ indices: [i, item.index], left: item.outside, chain: item.chain })));
    session.command({ kind: 'pair', seat, indices: all.sort((a, b) => good ? a.left - b.left || b.chain - a.chain : b.left - a.left)[0]!.indices });
  }, good);
  await page.waitForFunction(() => { const { session, seat } = (window as unknown as TeamWindow).battle; return !session.battle.state().busySeats.includes(seat) && !session.holding('test'); });
}
