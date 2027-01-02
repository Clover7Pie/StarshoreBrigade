// 動作：把關鍵影格讀成任何時刻的姿勢，以及事件的時刻。
import { type Channel, type Pose, stance } from './pose';
import type { ActionSpec, Easing, Moment } from './types';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const curves: Record<Easing, (k: number) => number> = {
  lin: k => k, io: k => k * k * (3 - 2 * k), in: k => k * k, out: k => 1 - (1 - k) ** 2, in3: k => k ** 3,
  inout3: k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2,
  // 騰空：頭尾各一小段加減速，中間等速
  hop: k => k < .1 ? .5 * k * k / .09 : k > .9 ? 1 - .5 * (1 - k) ** 2 / .09 : (k - .05) / .9,
};
type Track = readonly { readonly t: number; readonly v: number; readonly ease: (k: number) => number }[];
const read = (track: Track, t: number) => {
  if (t <= track[0]!.t) return track[0]!.v;
  for (let i = 1; i < track.length; i++) { const a = track[i - 1]!, b = track[i]!; if (t < b.t) return a.v + (b.v - a.v) * b.ease(clamp((t - a.t) / (b.t - a.t))); }
  return track.at(-1)!.v;
};
const latest = <T>(list: readonly (readonly [number, T])[] | undefined, t: number, otherwise: T) => { let value = otherwise; for (const [at, item] of list ?? []) if (t >= at - 1e-9) value = item; return value; };

/** 腳第一次離地到落地的時段。這隻腳從頭到尾都踩著就是 null。 */
export type Flight = readonly [lift: number, land: number] | null;

export class Action {
  private readonly tracks: readonly (readonly [Channel, Track])[];
  private readonly arm: Partial<Record<'n1' | 'n2', Track>> = {};
  /** 自然速度的總長（秒），含命中時的停頓。 */
  readonly seconds: number;
  /** 依時間排好，時間含停頓。 */
  readonly moments: readonly { readonly at: number; readonly name: Moment }[];
  readonly flights: { readonly N: Flight; readonly F: Flight };

  constructor(readonly id: string, readonly spec: ActionSpec) {
    const wrong = (what: string) => Error(`動作 ${id}：${what}`);
    // 事件只送一輪，循環動作寫了第二圈就會漏掉，先擋下來。
    if (spec.loop && spec.moments?.length) throw wrong('循環動作還不能寫事件時刻');
    for (const [t, moment] of spec.moments ?? []) if (!(t >= 0 && t <= spec.seconds)) throw wrong(`事件 ${moment} 的時間 ${t} 超出動作長度`);
    this.tracks = Object.entries(spec.keys).map(([name, keys]) => {
      if (!(name in stance)) throw wrong(`沒有「${name}」這個數值`);
      const channel = name as Channel;
      keys.forEach(([t], i) => { if (i && t <= keys[i - 1]![0]) throw wrong(`${name} 的時間沒有遞增（${t}）`); if (t < 0 || t > spec.seconds + 1e-9) throw wrong(`${name} 的時間 ${t} 超出動作長度`); });
      return [channel, keys.map(([t, v, easing = 'io']) => { if (!curves[easing]) throw wrong(`${name} 沒有「${easing}」這種緩動`); return { t, v: v === 'S' ? stance[channel] : v, ease: curves[easing] }; })];
    });
    for (const [name, track] of this.tracks) if (name === 'n1' || name === 'n2') this.arm[name] = track;
    this.seconds = this.stretched(spec.seconds);
    this.moments = [...(spec.moments ?? []).map(([t, name]) => ({ at: this.stretched(t), name })), ...spec.loop ? [] : [{ at: this.seconds, name: 'end' as const }]].sort((a, b) => a.at - b.at);
    const flight = (name: 'ny' | 'fy'): Flight => {
      const track = this.tracks.find(([channel]) => channel === name)?.[1] ?? [], up = track.findIndex(key => key.v !== 0);
      if (up < 0) return null;
      const down = track.findIndex((key, i) => i > up && key.v === 0);
      return [track[Math.max(0, up - 1)]!.t, track[down]?.t ?? spec.seconds];
    };
    this.flights = { N: flight('ny'), F: flight('fy') };
  }

  /** 動作時間 → 含停頓的時間。 */
  private stretched(t: number) {
    let sum = t;
    for (const [at, seconds, rate] of this.spec.holds ?? []) if (t > at) sum += Math.min(seconds * (1 - rate), (t - at) / rate * (1 - rate));
    return sum;
  }
  /** 含停頓的時間 → 動作時間。命中時幾乎停住。 */
  clock(r: number) {
    let t = r, late = 0;
    for (const [at, seconds, rate] of this.spec.holds ?? []) {
      if (r <= at + late) break;
      t -= Math.min(r - at - late, seconds) * (1 - rate);
      late += seconds * (1 - rate);
    }
    return t;
  }
  private position(t: number) {
    const { seconds, loop } = this.spec;
    return loop ? ((t % seconds) + seconds) % seconds : Math.min(seconds, Math.max(0, t));
  }
  /** 額外取樣前後兩個時刻的揮劍角度，不必重算整個人的姿勢。 */
  armAngle(name: 'n1' | 'n2', t: number) {
    const track = this.arm[name];
    return track ? read(track, this.position(t)) : stance[name];
  }
  /** 第 t 秒（動作時間）的姿勢。 */
  sample(t: number): Pose {
    const { loop, face, hand, behind, tool, blink, breath = .25 } = this.spec, at = this.position(t);
    const pose: Pose = { ...stance, face: latest(face, at, 'normal'), hand: latest(hand, at, 'relax'), behind: behind?.some(([from, to]) => at >= from && at < to) ?? false, tool: latest(tool, at, null) };
    for (const [name, track] of this.tracks) pose[name] = read(track, at);
    pose.br = breath * (.5 + .5 * Math.sin((t - .35) * Math.PI));
    // 停在最後姿勢時還是會眨眼，所以看的是播了多久，不是停在第幾秒。
    if (pose.face === 'normal') for (const from of blink ?? []) {
      const d = (loop ? at : t) - from, shut = d < 0 || d > .17 ? 0 : d < .045 ? d / .045 : d < .095 ? 1 : 1 - (d - .095) / .075;
      if (shut > .75) pose.face = 'closed'; else if (shut > .25) pose.face = 'half';
    }
    return pose;
  }
  swinging(t: number) { return this.spec.swings?.some(([from, to]) => t >= from && t <= to) ?? false; }
}
