// 首領的動作：把關鍵影格讀成任何時刻的數值。停頓、事件時刻和循環的規則直接用小人的 `Action`，兩邊才會一致。
import { Action as Clock } from '../puppet/action';
import type { BossSkeleton } from './skeleton';
import { Effect } from './effects';
import { read, type Track, track } from './tracks';
import type { BossAction } from './types';

export class Motion {
  readonly effects: readonly Effect[];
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
      return [slot, track(name, keys, seconds, wrong)];
    });
    this.effects = (spec.effects ?? []).map((effect, i) => new Effect(effect, i, spec, skeleton, wrong));
    if (spec.morph && !(spec.morph[0] >= 0 && spec.morph[0] + spec.morph[1] <= seconds)) throw wrong('morph 的時間超出動作長度');
    // 踩在地上的腳不能橫移，寫錯就直接擋下來。
    for (const limb of limbs) {
      const x = this.track(limb.slot), y = this.track(limb.slot + 1);
      for (let i = 1; i < x.length; i++) if (x[i]!.v !== x[i - 1]!.v) { const middle = (x[i - 1]!.t + x[i]!.t) / 2; if (!y.length || read(y, middle) > -1) throw wrong(`${limb.id} 在第 ${middle.toFixed(2)} 秒踩著地卻往旁邊移`); }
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
    for (const [slot, track] of this.tracks) pose[slot] = read(track, at);
    for (const from of blink ?? []) {
      const d = at - from, shut = d < 0 || d > .22 ? 0 : d < .06 ? d / .06 : d < .11 ? 1 : 1 - (d - .11) / .11;
      if (shut) for (const eye of this.skeleton.rig.eyes) pose[this.skeleton.channels.get(eye + '.sy')!]! *= 1 - .92 * shut;
    }
    return pose;
  }
  private track(slot: number): Track { return this.tracks.find(([at]) => at === slot)?.[1] ?? []; }
}
