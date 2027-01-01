// 播放：給定時間就得到姿勢，事件在正確的時刻各送一次。時間由外面推進，倍速、暫停和測試都一樣準。
// 用法和小人的 `Player` 相同；首領的骨架、數值和腳的數量由資料決定。
import type { PlayOptions } from '../puppet/player';
import { smooth } from '../puppet/skeleton';
import { Motion } from './action';
import { Lag, lagStep } from './lag';
import type { BossPosture, BossSkeleton } from './skeleton';
import type { BossDef, Moment } from './types';

export interface BossPlay extends Pick<PlayOptions, 'ms' | 'on'> {
  /** 直接擺成這個動作的樣子，不從前一個姿勢慢慢接過來。時間停著的畫面（簡化演出的圖鑑）要用，不然會一直停在前一個姿勢。 */
  readonly cut?: boolean;
}
interface Run {
  readonly motion: Motion; readonly start: number; readonly rate: number;
  /** 接上前一個姿勢用的差值，會慢慢歸零；span 是花多久（毫秒）。 */
  readonly gap: Float64Array | null; readonly span: number; readonly on?: BossPlay['on'];
  sent: number;
}
/** 接上前一個動作、把腳移到新位置各花多久（毫秒）。 */
const settle = 240, shuffle = 260;
/** 被打斷時特效多久散完，以及最多幾個動作同時在散。 */
const scatter = 260;
export const trails = 2;

export class BossPlayer {
  readonly motions: ReadonlyMap<string, Motion>;
  private run: Run;
  private clock = 0;
  private steps = 0;
  /** 被打斷的動作：身體已經接到下一個動作，畫面上的浪花再花一點時間散掉。 */
  private trail: readonly { readonly run: Run; readonly at: number }[] = [];
  private readonly lag: Lag;
  private readonly foot: ReadonlySet<number>;

  constructor(readonly skeleton: BossSkeleton, actions: BossDef['actions'], private readonly otherwise?: (moment: Moment, action: string, ms: number) => void) {
    this.motions = new Map(Object.entries(actions).map(([id, spec]) => [id, new Motion(id, spec, skeleton)]));
    for (const { id, spec } of this.motions.values()) if (spec.next && !this.motions.has(spec.next)) throw Error(`動作 ${id} 播完要接的「${spec.next}」不存在`);
    if (!this.motions.has('idle')) throw Error('首領一定要有 idle（待機）');
    this.foot = new Set(skeleton.feet.flatMap(slot => [slot, slot + 1]));
    this.run = this.idle();
    this.lag = new Lag(skeleton, skeleton.solve(this.pose()));
  }

  /** 目前時刻（毫秒），從建立或 `reset()` 時算起。 */
  get now() { return this.clock; }
  get action() { return this.run.motion.id; }
  /** 這個動作實際的總長（毫秒）。 */
  get length() { return this.run.motion.seconds * 1000 / this.run.rate; }
  /** 晃動幅度 0～1。 */
  get sway() { return this.lag.amount; }
  set sway(amount: number) { this.lag.amount = Math.min(1, Math.max(0, amount)); }

  /** 從現在的姿勢接到這個動作。動作還沒播完也可以打斷。ms 是整個動作要多久。 */
  play(id: string, { ms, on, cut }: BossPlay = {}) {
    const motion = this.motions.get(id);
    if (!motion) throw Error('沒有這個動作：' + id);
    if (this.run.motion.effects.length && this.clock < this.run.start + this.length) this.trail = [...this.trail, { run: this.run, at: this.clock }];
    this.trail = this.trail.filter(({ at }) => this.clock - at < scatter);
    // 連續打斷太多次時，先收掉片數最少的，大浪不會突然不見。
    while (this.trail.length > trails) { const least = Math.min(...this.trail.map(({ run }) => run.motion.effects.length)), drop = this.trail.find(({ run }) => run.motion.effects.length === least); this.trail = this.trail.filter(one => one !== drop); }
    const gap = this.pose(), to = motion.sample(0), rate = ms !== undefined ? motion.seconds * 1000 / Math.max(1, ms) : 1;
    if (cut) this.trail = [];
    if (cut || motion.spec.settle === 0) { this.run = { motion, start: this.clock, rate, gap: null, span: 0, on, sent: 0 }; this.lag.reset(this.skeleton.solve(this.pose())); return; }
    for (let i = 0; i < gap.length; i++) gap[i]! -= to[i]!;
    // 崩落記的是過了幾秒，慢慢接回去會變成倒著播，掉在地上的尖刺飛回身上。
    gap[this.skeleton.channels.get('shed')!] = 0;
    // 打中或落地的那一刻姿勢一定要到位；動作很短時最多用掉一半。
    const span = Math.min(motion.spec.settle ?? settle, motion.touch * 1000 / rate, motion.spec.loop ? Infinity : motion.seconds * 500 / rate);
    this.run = { motion, start: this.clock, rate, gap, span, on, sent: 0 };
  }

  /** 推進到某一刻。跳很大一步時，中間的事件還是照順序各送一次。 */
  to(ms: number) {
    for (;;) {
      const run = this.run, moment = run.motion.moments[run.sent], at = moment ? run.start + moment.at * 1000 / run.rate : Infinity;
      if (at > ms) break;
      this.flow(at);
      run.sent++;
      this.otherwise?.(moment!.name, run.motion.id, at);
      run.on?.(moment!.name, at);
      if (moment!.name === 'end' && this.run === run && run.motion.spec.next) this.play(run.motion.spec.next);
    }
    this.flow(ms);
  }
  advance(ms: number) { this.to(this.clock + ms); }
  /** 立刻回到待機，時刻從 0 重新算。之後給同樣的時間會得到同樣的樣子。 */
  reset() { this.trail = []; this.clock = this.steps = 0; this.run = this.idle(); this.lag.reset(this.skeleton.solve(this.pose())); }

  /** 現在該畫哪些動作的特效：動作時間第幾秒、散掉多少（0～1）。 */
  get shows(): readonly { readonly motion: Motion; readonly t: number; readonly gone: number }[] {
    const { run, trail, clock } = this, at = ({ motion, start, rate }: Run) => { const t = motion.clock((clock - start) / 1000 * rate); return motion.spec.loop ? t % motion.spec.seconds : t; };
    return [...trail.map(one => ({ motion: one.run.motion, t: at(one.run), gone: (clock - one.at) / scatter })).filter(({ gone }) => gone < 1), ...run.motion.effects.length ? [{ motion: run.motion, t: at(run), gone: 0 }] : []];
  }
  /** 動作進行到第幾秒（動作時間，停頓時幾乎不動）。 */
  get progress() { const { motion, start, rate } = this.run; return motion.clock((this.clock - start) / 1000 * rate); }

  /** 現在的姿勢，含延遲晃動。 */
  posture(): BossPosture { const pose = this.pose(); return this.skeleton.solve(pose, this.lag.peek(this.skeleton.solve(pose), this.clock - this.steps * lagStep)); }

  private idle(): Run { return { motion: this.motions.get('idle')!, start: this.clock, rate: 1, gap: null, span: 0, sent: 0 }; }
  private flow(ms: number) {
    // 背景分頁回來之類的大跳躍：太久以前的晃動不用補算。
    if (ms - this.clock > 4000) { this.clock = ms; this.steps = Math.floor(ms / lagStep); this.lag.reset(this.skeleton.solve(this.pose())); return; }
    while ((this.steps + 1) * lagStep <= ms) { this.clock = ++this.steps * lagStep; this.lag.step(this.skeleton.solve(this.pose())); }
    this.clock = Math.max(this.clock, ms);
  }

  /** 這一刻的動作數值，已經和前一個動作接好。 */
  private pose(): Float64Array {
    const { motion, start, rate, gap, span } = this.run, past = Math.max(0, this.clock - start), pose = motion.sample(motion.clock(past / 1000 * rate));
    if (!gap) return pose;
    const k = span > 0 ? 1 - smooth(0, span, past) : 0;
    if (k > 0) for (let i = 0; i < gap.length; i++) if (!this.foot.has(i)) pose[i]! += gap[i]! * k;
    // 腳：前後兩個動作的落點不同就小小踏一步，踩著的時候絕不滑動。
    const u = smooth(0, Math.min(shuffle, Math.max(span, 1)), past);
    if (u < 1) for (const slot of this.skeleton.feet) {
      const dx = gap[slot]!, dy = gap[slot + 1]!;
      if (Math.abs(dx) < .01 && Math.abs(dy) < .01) continue;
      pose[slot]! += dx * (1 - u);
      pose[slot + 1]! += dy * (1 - u) - Math.min(34, Math.abs(dx) * .4) * Math.sin(Math.PI * u);
    }
    return pose;
  }
}
