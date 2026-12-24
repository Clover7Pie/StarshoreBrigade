// 首領的動作：把關鍵影格讀成任何時刻的數值。停頓、事件時刻和循環的規則直接用小人的 `Action`，兩邊才會一致。
import { Action as Clock } from '../puppet/action';
import type { BossSkeleton } from './skeleton';
import type { BossAction, Easing } from './types';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const curves: Record<Easing, (k: number) => number> = {
  lin: k => k, io: k => k * k * (3 - 2 * k), in: k => k * k, out: k => 1 - (1 - k) ** 2, in3: k => k ** 3, out3: k => 1 - (1 - k) ** 3,
  heave: k => .12 * k + .88 * k ** 4, over: k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, fall: k => k ** 1.9,
};
type Track = readonly { readonly t: number; readonly v: number; readonly ease: (k: number) => number }[];

export class Motion {
  private readonly tracks: readonly (readonly [slot: number, track: Track])[];
  private readonly clock_: Clock;
  constructor(readonly id: string, readonly spec: BossAction, private readonly skeleton: BossSkeleton) {
    const { channels, limbs } = skeleton, wrong = (what: string) => Error(`動作 ${id}：${what}`);
    // 只借時間規則，數值自己讀。
    const { name, seconds, loop, next, moments, holds } = spec;
    for (const [t, moment] of moments ?? []) if (!(t >= 0 && t <= seconds)) throw wrong(`事件 ${moment} 的時間 ${t} 超出動作長度`);
    this.clock_ = new Clock(id, { name, seconds, loop, next, moments, holds, keys: {} });
    this.tracks = Object.entries(spec.keys).map(([name, keys]) => {
      const slot = channels.get(name);
      if (slot === undefined) throw wrong(`沒有「${name}」這個數值`);
      keys.forEach(([t], i) => { if (i && t <= keys[i - 1]![0]) throw wrong(`${name} 的時間沒有遞增（${t}）`); if (t < 0 || t > spec.seconds + 1e-9) throw wrong(`${name} 的時間 ${t} 超出動作長度`); });
      return [slot, keys.map(([t, v, easing = 'io']) => { if (!curves[easing]) throw wrong(`${name} 沒有「${easing}」這種緩動`); return { t, v, ease: curves[easing] }; })];
    });
    // 踩在地上的腳不能橫移，寫錯就直接擋下來。
    for (const limb of limbs) {
      const x = this.track(limb.slot), y = this.track(limb.slot + 1);
      for (let i = 1; i < x.length; i++) if (x[i]!.v !== x[i - 1]!.v) { const middle = (x[i - 1]!.t + x[i]!.t) / 2; if (!y.length || this.read(y, middle) > -1) throw wrong(`${limb.id} 在第 ${middle.toFixed(2)} 秒踩著地卻往旁邊移`); }
    }
  }
  get seconds() { return this.clock_.seconds; }
  get moments() { return this.clock_.moments; }
  /** 播放時間 → 動作時間，命中時幾乎停住。 */
  clock(r: number) { return this.clock_.clock(r); }
  /** 第一次打中的時刻（秒），沒有就是 Infinity。 */
  get touch() { return this.moments.find(({ name }) => name === 'hit' || name === 'land')?.at ?? Infinity; }

  /** 第 t 秒（動作時間）的數值。 */
  sample(t: number): Float64Array {
    const { seconds, loop, blink } = this.spec, at = loop ? ((t % seconds) + seconds) % seconds : Math.min(seconds, Math.max(0, t)), pose = this.skeleton.rest.slice();
    for (const [slot, track] of this.tracks) pose[slot] = this.read(track, at);
    for (const from of blink ?? []) {
      const d = at - from, shut = d < 0 || d > .22 ? 0 : d < .06 ? d / .06 : d < .11 ? 1 : 1 - (d - .11) / .11;
      if (shut) for (const eye of this.skeleton.rig.eyes) pose[this.skeleton.channels.get(eye + '.sy')!]! *= 1 - .92 * shut;
    }
    return pose;
  }
  private track(slot: number): Track { return this.tracks.find(([at]) => at === slot)?.[1] ?? []; }
  private read(track: Track, t: number) {
    if (t <= track[0]!.t) return track[0]!.v;
    for (let i = 1; i < track.length; i++) { const a = track[i - 1]!, b = track[i]!; if (t < b.t) return a.v + (b.v - a.v) * b.ease(clamp((t - a.t) / (b.t - a.t))); }
    return track.at(-1)!.v;
  }
}
