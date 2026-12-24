// 大場面：登場、換階、最後一擊。每一段都是一張時間表，點一下就直接跳到最後，結果和演完一樣。
// 這裡只管畫面。登場時規則時間本來就停著（`cast`），換階時這一波已經結束，最後一擊時首領已經倒下，
// 所以演多久、有沒有跳過都不影響戰況，也不必另外停規則時間。

/** 第幾毫秒做什麼。 */
export type Beat = readonly [at: number, run: () => void];
export type SceneName = 'opening' | 'evolve' | 'finish';
export interface Scene {
  readonly name: SceneName;
  readonly beats: readonly Beat[];
  /** 介面收起來的那一段：從第幾毫秒到第幾毫秒。 */
  readonly bare: readonly [from: number, to: number];
  /** 全長。 */
  readonly long: number;
  /** 演完和跳過都會做，把該留下來的樣子擺好。做幾次都一樣。 */
  end(skipped: boolean): void;
  /** 場上的人和首領走多快：1 是正常，0 是定格。沒寫就一直是 1。 */
  pace?(at: number): number;
}

export class Drama {
  private scene: Scene | null = null;
  /** 演到第幾毫秒。 */
  past = 0;
  private next = 0;
  /** 照時間排好的事，寫的時候不用管先後。 */
  private beats: readonly Beat[] = [];

  /** 正在演哪一段。 */
  get playing(): SceneName | null { return this.scene?.name ?? null; }
  /** 介面要收起來。 */
  get bare() { const { scene, past } = this; return scene !== null && past >= scene.bare[0] && past < scene.bare[1]; }

  /** 開始演。前一段還沒演完就當作跳過。 */
  run(scene: Scene) { this.skip(); this.scene = scene; this.beats = [...scene.beats].sort(([a], [b]) => a - b); this.past = this.next = 0; this.fire(); }

  /** 過了 ms 毫秒，傳回場上該走幾毫秒。 */
  advance(ms: number): number {
    const { scene } = this;
    if (!scene || ms <= 0) return ms;
    // 慢動作的快慢一直在變，切小塊累加，每格長短不同也走一樣遠。
    let moved = 0;
    for (let left = ms, at = this.past; left > 0; left -= 4) { const d = Math.min(4, left); moved += d * (scene.pace?.(at + d / 2) ?? 1); at += d; }
    this.past += ms;
    this.fire();
    if (this.scene === scene && this.past >= scene.long) this.finish(false);
    return moved;
  }
  /** 跳到最後。沒有在演就不做事。 */
  skip() { if (this.scene) this.finish(true); }

  private fire() {
    const { scene, beats } = this;
    while (scene && this.scene === scene && this.next < beats.length && beats[this.next]![0] <= this.past) beats[this.next++]![1]();
  }
  private finish(skipped: boolean) { const scene = this.scene!; this.scene = null; scene.end(skipped); }
}
