/** 一席是誰在玩。 */
export interface Mate {
  /** 玩家的名字，同名的已經加上編號。 */
  readonly name: string;
  /** 顏色編號，對應 `src/online/colors.css` 的 c0～c11。 */
  readonly color: number;
  /** 由 AI 代理。 */
  readonly ai: boolean;
  /** 斷線了，還沒決定怎麼辦。 */
  readonly away: boolean;
  /** 造型代號，由那位玩家自己傳來。沒傳或這一端不認得時照預設造型演，不看本機的存檔。 */
  readonly costume?: string;
}

/** 全隊現在是誰在玩，依席位排。戰鬥中途會換人、改名或改由 AI 代理。 */
export class Crew {
  private readonly listeners = new Set<() => void>();
  constructor(private mates: readonly Mate[]) {}
  get list() { return this.mates; }
  name(seat: number) { return this.mates[seat]?.name ?? `${seat + 1}P`; }
  set(mates: readonly Mate[]) {
    if (JSON.stringify(mates) === JSON.stringify(this.mates)) return;
    this.mates = mates;
    for (const listener of this.listeners) listener();
  }
  on(listener: () => void) { this.listeners.add(listener); }
}
