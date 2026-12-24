import type { BattleSetup } from '../core';

/** 沒有指定時的一場：千鳥帶赤潮劍打巨蟹，其他三席交給電腦。 */
export const defaultSetup: BattleSetup = {
  boss: 'crab', seed: 20261224, autoFollow: true,
  seats: [
    { hero: 'chidori', weapon: 'crab', cpu: false },
    { hero: 'homura', cpu: true },
    { hero: 'yukino', cpu: true },
    { hero: 'yozuki', cpu: true },
  ],
};

let wanted: BattleSetup | null = null;
/** 開戰前先說要打哪一場，再用 `nav.open('battle')` 或 `nav.replace('battle')` 進場。 */
export function requestBattle(setup: BattleSetup) { wanted = structuredClone(setup) as BattleSetup; }
/** 離開再進場會是同一場，所以讀了不清掉。 */
export const requestedBattle = (): BattleSetup => wanted ?? defaultSetup;
