/** 畫質。`auto` 從高開始，偵測到持續太慢就降一級，不會自己升回去，免得忽高忽低。 */
export type Level = 'high' | 'mid' | 'low';
export type Quality = 'auto' | Level;
export const levels = ['high', 'mid', 'low'] as const satisfies Level[];

/** 每一級最多用幾倍的像素畫。低畫質也不低於 1.25，角色的線才不會糊。 */
export const sharpness = { high: 2, mid: 1.5, low: 1.25 } as const satisfies Record<Level, number>;

const window = 45, slow = 36, rest = 60;
export const below = (level: Level): Level => level === 'high' ? 'mid' : 'low';

/** 看每格間隔，連續兩段（各 45 格）的中位數都慢於每秒 28 格就說要降。偶爾頓一下不算。 */
export class SlowWatch {
  private readonly gaps: number[] = [];
  private bad = 0;
  private wait = rest;

  /** 傳入一格的間隔（毫秒），該降級時回傳 true。 */
  feed(gap: number): boolean {
    // 載入、切分頁造成的長停頓不算。
    if (gap > 400) return false;
    if (this.wait > 0) { this.wait--; return false; }
    this.gaps.push(gap);
    if (this.gaps.length < window) return false;
    const middle = this.gaps.sort((a, b) => a - b)[window >> 1]!;
    this.gaps.length = 0;
    this.bad = middle > slow ? this.bad + 1 : 0;
    if (this.bad < 2) return false;
    this.restart();
    return true;
  }

  /** 換場景或剛改畫質時重新計算，前幾格要載入東西，不列入。 */
  restart() { this.gaps.length = 0; this.bad = 0; this.wait = rest; }
}
