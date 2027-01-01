// 戰鬥核心。不碰畫面，也不讀系統時間、亂數或瀏覽器儲存，同樣的設定、指令與時刻一定得到同樣的結果。
export { createBattle, joinBattle, restoreBattle, resumeBattle } from './battle';
export type {
  Battle, BattleSetup, BattleSnapshot, Command, PairPartner, PairPreview, SeatMove, SeatOptions, SeatSetup, TimedCommand, Watch, WaveSnapshot,
} from './battle';
export type { ResumeFailure } from './checkpoint';
export { describeRefusal, refusalText } from './refusal';
export type { Refusal } from './refusal';
export { applyEntry } from './show';
export type { ActKind, Entry, HuntReport, Show, Step, StepKind } from './show';
export { applyChange, chasing, describeMechanic, roarOf } from './state';
export type { BattleState, Change, SeatState } from './state';
