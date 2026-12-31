import type { BattleSetup, BattleState } from '../core';
import { bossHealth } from './facts';

/** 首領血量已經低於第四階門檻、但這一波還不是第四階的招：現在打倒就不用打第四階。 */
export const canSkipFinal = ({ boss, seats }: BattleSetup, state: BattleState): boolean =>
  state.phase === 'play' && state.boss > 0 && state.attack.form < 3 && state.boss <= bossHealth(boss, seats.length).gates[2]!;
