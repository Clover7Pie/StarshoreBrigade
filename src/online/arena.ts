// 房間頁和戰鬥畫面之間的接口。房間頁管連線，戰鬥畫面管規則和演出，兩邊只傳下面這些訊息。
// 網站用新的戰鬥畫面（src/game/online/field.ts）；離線單檔沿用內嵌的舊畫面（frame.ts），之後和舊版一起移除。
import type { Loadout } from './room';
import type { SeatTag } from './identity';

/** 房間交給戰鬥畫面的。 */
export type Order =
  | { type: 'online-apply'; seat: number; kind: string; indices: number[]; round?: number }
  | { type: 'online-denied'; round?: number }
  | { type: 'online-wave-host'; snapshot: unknown }
  | { type: 'online-restore'; dump: unknown }
  | { type: 'online-dump-request'; to: number }
  | { type: 'online-pause'; on: boolean }
  | { type: 'online-proxy'; seats: number[] }
  | { type: 'online-seats'; seats: Player[] };

/** 戰鬥畫面回報給房間的。欄位來自另一個畫面，用之前要檢查。 */
export type Report = { type?: string; event?: string } & Record<string, unknown>;

/** 一席現在是誰。away 是斷線了還沒決定怎麼辦。 */
export type Player = SeatTag & { away: boolean };

/** 一場的行程：重連和接手房主沿用同一份，同一場的報酬才只領一次。 */
export type SeatTrip = { id: string; paid: number; won: boolean; skip: boolean };

export interface ArenaPlan {
  readonly boss: string;
  readonly seed: number;
  /** 依席位排。costume 是那位玩家傳來的造型代號；房間還沒有這個欄位時不寫，照預設造型演。 */
  readonly seats: readonly (Loadout & { readonly costume?: string })[];
  readonly players: readonly Player[];
  /** 自己的席位。 */
  readonly me: number;
  readonly host: boolean;
  /** 先不開打，等 `online-restore`。 */
  readonly restoring: boolean;
  /** 全新的一場，不是重連或接手房主。 */
  readonly fresh: boolean;
  readonly trip: SeatTrip;
}

export interface Arena {
  post(order: Order): void;
  /** 把鍵盤還給戰鬥。 */
  focus(): void;
  /** 這一場結束。moving 是正在轉移房主，畫面先停在原地，等下一場接上。 */
  close(moving: boolean): void;
}
/** report 傳回 false 是沒送出去：訪客的指令要收回預演。 */
export type OpenArena = (plan: ArenaPlan, report: (message: Report) => boolean) => Arena;
