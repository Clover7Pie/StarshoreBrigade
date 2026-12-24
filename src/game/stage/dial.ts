import { Color } from 'three';

/** 一組會一起變化的數值與顏色，例如某個階段的天色。 */
export type Tones = Readonly<Record<string, number | Color>>;

const ease = (t: number) => t * t * (3 - 2 * t);

/** 把 from 到 to 之間 t 的樣子寫進 out。 */
export function blend<T extends Tones>(out: T, from: T, to: T, t: number): T {
  const target = out as Record<string, number | Color>;
  for (const [key, a] of Object.entries(from)) {
    const b = to[key]!;
    if (typeof a === 'number') target[key] = a + ((b as number) - a) * t;
    else (target[key] as Color).copy(a).lerp(b as Color, t);
  }
  return out;
}
export const copyTones = <T extends Tones>(source: T): T =>
  Object.fromEntries(Object.entries(source).map(([key, value]) => [key, typeof value === 'number' ? value : value.clone()])) as T;

/** 從現在的樣子平順轉到指定的樣子。轉到一半改目標，會從當下接著轉，不會跳。 */
export class Dial<T extends Tones> {
  readonly now: T;
  private from: T;
  private goal: T;
  private at = 1;
  private seconds = 0;

  constructor(start: T) { this.now = copyTones(start); this.from = copyTones(start); this.goal = start; }

  get moving() { return this.at < 1; }

  turn(goal: T, seconds: number) {
    blend(this.from, this.now, this.now, 0);
    this.goal = goal;
    this.seconds = seconds;
    this.at = seconds > 0 ? 0 : 1;
    if (this.at === 1) blend(this.now, goal, goal, 0);
  }

  step(delta: number): T {
    if (this.at >= 1) return this.now;
    this.at = Math.min(1, this.at + delta / this.seconds);
    // 到底時直接用目標值，不留小數誤差。
    return this.at === 1 ? blend(this.now, this.goal, this.goal, 0) : blend(this.now, this.from, this.goal, ease(this.at));
  }
}
