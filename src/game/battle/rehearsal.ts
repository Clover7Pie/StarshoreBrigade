import { seal } from '../core/checkpoint';
import type { Battle, BattleSetup } from '../core';
import { requestBattle, requestedBattle } from './request';

/**
 * 測試用：把這一波的開頭改成指定的首領血量、牌陣，以及各席的血量、充能、護符，下次進場就從那裡開始。
 * 用來直接看第四階、28 張牌這類要打很久才會遇到的畫面。只有網址帶 ?debug 才會掛出來。
 */
export function rehearse(setup: BattleSetup, battle: Battle, { boss, rival, seats }: { boss?: number; rival?: number; seats?: Record<number, { health?: number; charge?: number; ward?: boolean }> }) {
  const { data } = JSON.parse(battle.checkpoint()!) as { data: { start: { rivalCards: number[]; progress: { boss: number }; seats: object[] } } };
  if (boss !== undefined) data.start.progress.boss = boss;
  if (rival !== undefined) data.start.rivalCards = Array.from({ length: rival }, (_, i) => (i * 7 + (i >> 2) * 5 + (i >> 4)) % 4);
  for (const [seat, change] of Object.entries(seats ?? {})) Object.assign(data.start.seats[Number(seat)]!, change);
  requestBattle({ setup, resume: seal(data), practice: requestedBattle().practice });
}
