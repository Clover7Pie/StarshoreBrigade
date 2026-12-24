import type { BattleSetup } from '../core';

/**
 * 沒有指定時的一場：千鳥帶赤潮劍打巨蟹，其他三席交給電腦。
 * autoFollow 關著，第一對就守住時由玩家選追擊或繼續配對；只影響玩家操作的席位。
 */
export const defaultSetup: BattleSetup = {
  boss: 'crab', seed: 20261224, autoFollow: false,
  seats: [
    { hero: 'chidori', weapon: 'crab', cpu: false },
    { hero: 'homura', cpu: true },
    { hero: 'yukino', cpu: true },
    { hero: 'yozuki', cpu: true },
  ],
};

export interface BattleRequest {
  readonly setup: BattleSetup;
  /** 從這份續打文字接著打（核心的 `checkpoint()`）。文字不能用時從頭開始。 */
  readonly resume?: string;
}
let wanted: BattleRequest = { setup: defaultSetup };
/** 開戰前先說要打哪一場，再用 `nav.open('battle')` 或 `nav.replace('battle')` 進場。 */
export function requestBattle(request: BattleRequest) { wanted = structuredClone(request) as BattleRequest; }
/** 離開再進場會是同一場，所以讀了不清掉。 */
export const requestedBattle = (): BattleRequest => wanted;
