import type { Page } from '@playwright/test';
import type { Battle } from '../../src/game/core';
import type { BattleWindow } from './battle-hand';

/** 這一份測試會用到、battle-hand.ts 沒有列出的部分。 */
export type TeamWindow = Omit<BattleWindow, 'battle'> & { battle: BattleWindow['battle'] & { rescue: { seat: number | null; pick: number | null } }; log: { kind: string; seat?: number; indices?: number[] }[] };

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
