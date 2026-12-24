import { seal } from '../core/checkpoint';
import type { Battle, BattleSetup } from '../core';
import { requestBattle } from './request';

/**
 * 測試用：把這一波的開頭改成指定的首領血量和牌陣，下次進場就從那裡開始。
 * 用來直接看第四階、28 張牌這類要打很久才會遇到的畫面。只有網址帶 ?debug 才會掛出來。
 */
export function rehearse(setup: BattleSetup, battle: Battle, { boss, rival }: { boss?: number; rival?: number }) {
  const { data } = JSON.parse(battle.checkpoint()!) as { data: { start: { rivalCards: number[]; progress: { boss: number } } } };
  if (boss !== undefined) data.start.progress.boss = boss;
  if (rival !== undefined) data.start.rivalCards = Array.from({ length: rival }, (_, i) => (i * 7 + (i >> 2) * 5 + (i >> 4)) % 4);
  requestBattle({ setup, resume: seal(data) });
}
