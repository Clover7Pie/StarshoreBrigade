// 召喚演出的時間表，只有數字，不碰畫面。單位是秒。
/** 流星落水、魔法陣畫好、光收住、爆發、剪影亮起來、名字、台詞、可以繼續。 */
export const beats = { drop: .95, drawn: 2.35, hush: 2.75, burst: 3.05, lit: 3.57, name: 3.95, line: 4.5, rest: 5.1 } as const;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const ramp = (from: number, to: number, t: number) => { const k = clamp((t - from) / (to - from)); return k * k * (3 - 2 * k); };
const fade = (since: number, seconds: number) => since < 0 ? 0 : Math.exp(-since / seconds);

export interface Frame {
  /** 流星走到哪裡，0～1；1 之後就沒有了。 */
  readonly star: number;
  /** 魔法陣畫了多少、亮多少。 */
  readonly drawn: number; readonly glow: number;
  /** 光點往中心收了多少。爆發後是 0。 */
  readonly gather: number;
  /** 光柱的粗細和亮度。 */
  readonly wide: number; readonly beam: number;
  /** 腳邊的水晶、身後的水晶長出多少。 */
  readonly buds: number; readonly crown: number;
  /** 爆發後過了幾秒，還沒爆發是負的。 */
  readonly since: number;
  /** 身後的光芒。 */
  readonly rays: number;
  /** 整個畫面的白光和暗下來的程度。 */
  readonly white: number; readonly dim: number;
  /** 角色出來了沒，還是剪影還是已經亮了。 */
  readonly here: boolean; readonly lit: boolean;
}

/** 第 t 秒的樣子。calm 是減少動態：沒有預兆、沒有白光，人直接在光裡慢慢出現。 */
export function frameAt(t: number, calm = false): Frame {
  if (calm) {
    const on = ramp(0, .5, t);
    return { star: 1, drawn: 1, glow: .7 * on, gather: 0, wide: .5, beam: .3 * on, buds: 0, crown: 1, since: 60, rays: .45 * on, white: 0, dim: 0, here: true, lit: true };
  }
  const { drop, drawn, hush, burst } = beats, since = t - burst, before = since < 0;
  return {
    star: clamp((t - .2) / (drop - .2)),
    drawn: ramp(drop, drawn, t),
    glow: before ? .75 * ramp(drop, drawn, t) + .55 * ramp(hush, burst, t) : .6 + 1.6 * fade(since, .5),
    gather: before ? clamp((t - drop - .1) / (hush - drop - .1)) : 0,
    wide: before ? .05 + .1 * ramp(drop, drawn, t) - .1 * ramp(hush - .1, hush + .1, t) : .5 + 1.5 * fade(since, .32),
    beam: before ? .55 * ramp(drop, drawn, t) * (1 - .5 * ramp(hush - .1, hush + .1, t)) : .32 + .9 * fade(since, .55),
    buds: before ? ramp(1.3, 2.6, t) : 0,
    crown: before ? 0 : 1 - (1 - clamp(since / .55)) ** 3,
    since,
    rays: before ? 0 : .5 + .7 * fade(since, .7),
    white: before ? .22 * ramp(burst - .09, burst, t) : fade(Math.max(0, since - .07), .17),
    dim: before ? .5 * ramp(hush - .25, hush, t) : 0,
    here: since >= .1, lit: since >= beats.lit - burst,
  };
}
/** 這個時間點以後就是等玩家點一下。 */
export const settled = (t: number, calm = false) => t >= (calm ? .5 : beats.rest);
