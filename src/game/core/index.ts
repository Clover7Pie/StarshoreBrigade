// 戰鬥核心。不碰畫面，也不讀系統時間、亂數或瀏覽器儲存，同樣的設定、指令與時刻一定得到同樣的結果。
export { createBattle, restoreBattle } from './battle';
export type { Battle, BattleSetup, BattleSnapshot, Command, SeatSetup, TimedCommand, Watch } from './battle';
export { applyEntry } from './show';
export type { ActKind, Entry, HuntReport, Show, Step, StepKind } from './show';
export { applyChange, describeMechanic } from './state';
export type { BattleState, Change, SeatState } from './state';
