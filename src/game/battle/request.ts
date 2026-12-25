import type { Trip } from '../campaign/save';
import type { BattleSetup } from '../core';
import type { Crew } from '../online/crew';
import type { OnlineMatch } from '../online/match';

/**
 * 沒有指定時的一場：千鳥帶赤潮劍打巨蟹，其他三席交給電腦。
 * 第一對就守住時自動追擊（核心的預設）。玩家在設定改成自己選時，由開戰的地方帶 autoFollow: false。
 */
export const defaultSetup: BattleSetup = {
  boss: 'crab', seed: 20261224,
  seats: [
    { hero: 'chidori', weapon: 'crab', cpu: false },
    { hero: 'homura', cpu: true },
    { hero: 'yukino', cpu: true },
    { hero: 'yozuki', cpu: true },
  ],
};

/** 連線共鬥：規則由 match 和房主同步，戰鬥畫面只負責演和送出自己的操作。 */
export interface OnlineBattle {
  readonly match: OnlineMatch;
  /** 每一席是誰在玩。中途會換人、改名或改由 AI 代理。 */
  readonly crew: Crew;
  /** 這一場的行程。重連時沿用同一份，同一場的報酬才只領一次。 */
  readonly trip: Trip;
  /** 記下一波的收穫之後。lasting 是有沒有真的寫進存檔。 */
  saved(trip: Trip, lasting: boolean): void;
  /** 退出房間。席位會留著，之後可以回來。 */
  leave(): void;
}

export interface BattleRequest {
  readonly setup: BattleSetup;
  /** 從這份續打文字接著打（核心的 `checkpoint()`）。文字不能用時從頭開始。 */
  readonly resume?: string;
  /** 練習和檢視：結算照演，但不動玩家的存檔。 */
  readonly practice?: boolean;
  /** 續打原本的那一場：同一場的報酬不重發。 */
  readonly trip?: Trip;
  /** 照 setup 寫的追擊選法，不跟著設定（測試網址的 `&follow=ask`）。 */
  readonly pinFollow?: boolean;
  /** 練習時也教，而且從頭教一遍（重看教學）。不是練習時，存檔裡沒教過的本來就會教。 */
  readonly tutorial?: boolean;
  readonly online?: OnlineBattle;
}
// 沒人說要打哪一場就進場（測速、檢視），不算玩家的紀錄。
let wanted: BattleRequest = { setup: defaultSetup, practice: true };
/** 開戰前先說要打哪一場，再用 `nav.open('battle')` 或 `nav.replace('battle')` 進場。 */
export function requestBattle({ online, ...request }: BattleRequest) { wanted = { ...structuredClone(request) as BattleRequest, ...online ? { online } : {} }; }
/** 離開再進場會是同一場，所以讀了不清掉。 */
export const requestedBattle = (): BattleRequest => wanted;
