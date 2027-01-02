// 播放：給定時間就得到姿勢，事件在正確的時刻各送一次。時間由外面推進，不自己計時，所以倍速、暫停和測試都一樣準。
import type { Action } from './action';
import { actions } from './actions';
import { Cloth, clothStep, type Drape } from './cloth';
import { acted, paced } from './manner';
import { angles, type Channel, channels, type Pose } from './pose';
import { type Posture, type Skeleton, smooth } from './skeleton';
import type { Moment } from './types';

export interface PlayOptions {
  /** 整個動作要多久（毫秒）。沒寫就用自然速度。 */
  readonly ms?: number;
  /** 動作裡的移動要走多遠，骨架像素，往面對的方向是正的。 */
  readonly move?: number;
  /** 每個時刻送一次。可以在裡面直接播下一個動作，會從那一刻接起，不受畫面速度影響。 */
  readonly on?: (moment: Moment, ms: number) => void;
}
interface Run {
  readonly action: Action; readonly start: number; readonly rate: number; readonly move: number; readonly base: number;
  /** 接上前一個姿勢用的差值，會慢慢歸零。 */
  readonly gap: Partial<Record<Channel, number>>;
  /** 前一個動作要求至少花多久接過來（毫秒）。接到一半又換動作時，剩下的時間會帶過去。 */
  readonly leave: number;
  /** 手和劍要照原路轉回來。接到一半又換動作時也會帶過去。 */
  readonly unwind: boolean;
  readonly on?: PlayOptions['on'];
  sent: number;
}
/** 接上前一個動作花多久、腳移到新位置花多久（毫秒）。動作很短時最多用掉一半。 */
const settle = 120, shuffle = 160;
const feet = ['nx', 'ny', 'nr', 'fx', 'fy', 'fr'] as const, numeric = Object.keys(channels) as Channel[];
const still = new Set<Channel>(['go', 'goN', 'goF', 'x', ...feet]);

export class Player {
  private run: Run;
  private clock = 0;
  private readonly cloth: Cloth;
  /** 衣物算到第幾步。 */
  private steps = 0;

  constructor(readonly skeleton: Skeleton, private readonly otherwise?: (moment: Moment, action: string, ms: number) => void) {
    this.run = { action: actions.get('idle')!, start: 0, rate: 1, move: 0, base: 0, gap: {}, leave: 0, unwind: false, sent: 0 };
    this.cloth = new Cloth(skeleton, this.posture());
    this.warm();
  }

  /** 目前時刻（毫秒），從建立或 `reset()` 時算起。 */
  get now() { return this.clock; }
  get action() { return this.run.action.id; }
  /** 這個動作實際的總長（毫秒）。 */
  get length() { return this.run.action.seconds * 1000 / this.run.rate; }
  /** 身體從一開始到現在總共移動了多遠，骨架像素。 */
  get travel() { return this.run.move === 0 ? this.run.base : this.run.base + this.run.move * this.timing().pose.go; }
  /** 正在出劍。 */
  get swinging() { return this.run.action.swinging(this.timing().t); }
  /** 衣物擺動幅度 0～1，隨時可以改。 */
  get sway() { return this.cloth.amount; }
  set sway(amount: number) { this.cloth.amount = Math.min(1, Math.max(0, amount)); }

  /** 從現在的姿勢接到這個動作。動作還沒播完也可以打斷。 */
  play(id: string, { ms, move = 0, on }: PlayOptions = {}) {
    const action = actions.get(id);
    if (!action) throw Error('沒有這個動作：' + id);
    const { pose: from, rootN, rootF, root: base } = this.timing(), to = acted(action, 0, this.skeleton.rig.manner), gap: Run['gap'] = {};
    const { run } = this, { spec } = run.action, past = this.clock - run.start, rate = ms !== undefined ? action.seconds * 1000 / Math.max(1, ms) : 1;
    const unwind = !!spec.unwind || run.unwind && past < Math.max(settle, run.leave);
    // 打到或擋到的那一刻姿勢一定要到位，不能為了慢慢接而錯過。
    const touch = action.moments.find(({ name }) => name === 'hit' || name === 'block')?.at ?? Infinity;
    const leave = Math.min(Math.max(spec.leave ?? 0, run.leave - past), touch * 1000 / rate, action.spec.loop ? Infinity : action.seconds * 500 / rate);
    for (const name of numeric) if (name !== 'go' && name !== 'goN' && name !== 'goF') {
      let d = from[name] - to[name];
      if (angles.includes(name)) d -= (unwind ? Math.trunc : Math.round)(d / 360) * 360;
      if (Math.abs(d) > 1e-6) gap[name] = d;
    }
    // 腳還留在原地，換成以身體新起點計算。
    gap.nx = (gap.nx ?? 0) + rootN - base; gap.fx = (gap.fx ?? 0) + rootF - base;
    this.run = { action, start: this.clock, rate, move, base, gap, leave, unwind, on, sent: 0 };
  }

  /** 推進到某一刻。跳很大一步時，中間的事件還是照順序各送一次。 */
  to(ms: number) {
    for (;;) {
      const run = this.run, moment = run.action.moments[run.sent], at = moment ? run.start + moment.at * 1000 / run.rate : Infinity;
      if (at > ms) break;
      this.flow(at);
      run.sent++;
      this.otherwise?.(moment!.name, run.action.id, at);
      run.on?.(moment!.name, at);
      if (moment!.name === 'end' && this.run === run && run.action.spec.next) this.play(run.action.spec.next);
    }
    this.flow(ms);
  }
  advance(ms: number) { this.to(this.clock + ms); }
  /** 立刻回到原點待機，時刻從 0 重新算，衣物也歸位。之後給同樣的時間會得到同樣的樣子。 */
  reset() {
    this.clock = 0;
    this.run = { action: actions.get('idle')!, start: 0, rate: 1, move: 0, base: 0, gap: {}, leave: 0, unwind: false, sent: 0 };
    this.cloth.reset(this.posture()); this.warm();
  }

  /** ago 毫秒前（同一個動作內）的姿勢，沒寫就是現在。 */
  posture(ago = 0): Posture {
    const { pose, root, rootN, rootF } = this.timing(this.clock - ago);
    return this.skeleton.solve(pose, root, rootN, rootF);
  }
  drape(posture = this.posture()): Drape { return this.cloth.peek(posture, this.clock, this.clock - this.steps * clothStep); }

  /** 先讓衣物自己垂好，一開始就不會看到它從原形掉下來。 */
  private warm() {
    const posture = this.posture();
    this.steps = Math.floor(this.clock / clothStep);
    for (let i = 180; i > 0; i--) this.cloth.step(posture, (this.steps - i) * clothStep);
  }
  private flow(ms: number) {
    // 背景分頁回來之類的大跳躍：太久以前的擺動不用補算。
    if (ms - this.clock > 4000) { this.clock = ms; this.cloth.reset(this.posture()); this.warm(); return; }
    while ((this.steps + 1) * clothStep <= ms) {
      this.clock = ++this.steps * clothStep;
      this.cloth.step(this.posture(), this.clock);
    }
    this.clock = Math.max(this.clock, ms);
  }

  /** 某一刻的動作數值，已經和前一個動作接好。 */
  private timing(at = this.clock) {
    const { action, start, rate, gap, leave, move, base } = this.run, past = Math.max(0, at - start);
    // 播完停住以後，呼吸和眨眼照正常速度，不跟著動作的快慢。
    const over = action.spec.loop ? 0 : Math.max(0, past / 1000 - action.seconds / rate), { manner } = this.skeleton.rig, t = paced(action, action.clock((past / 1000 - over) * rate + over), manner?.pace ?? 0), pose = acted(action, t, manner);
    const whole = action.spec.loop ? Infinity : action.seconds * 1000 / rate, left = (span: number) => 1 - smooth(0, Math.min(Math.max(span, leave), whole / 2), past), k = left(settle);
    if (k > 0) for (const name of numeric) if (gap[name] && !still.has(name)) pose[name] += gap[name]! * k;
    // 腳：動作自己會抬腳，就等那一步再移過去；不會抬腳，就小小踏一步。踩在地上時絕不滑動。
    const foot = (x: 'nx' | 'fx', y: 'ny' | 'fy', r: 'nr' | 'fr', flight: Action['flights']['N']) => {
      const air = gap[y] ?? 0, dx = gap[x] ?? 0;
      if (!dx && !air && !gap[r]) return 0;
      const wait = air === 0 && flight !== null, u = wait ? smooth(flight[0], flight[1], t) : 1 - left(shuffle);
      if (u >= 1) return 0;
      pose[x] += dx * (1 - u); pose[r] += (gap[r] ?? 0) * (1 - u);
      if (!wait) pose[y] += air * (1 - u) - Math.min(46, Math.abs(dx) * .35) * Math.sin(Math.PI * u);
      return 1 - u;
    };
    const n = foot('nx', 'ny', 'nr', action.flights.N), f = foot('fx', 'fy', 'fr', action.flights.F);
    // 骨盆跟著兩隻腳走，腿才搆得到地面。
    if (gap.x) pose.x += gap.x * Math.max(k, (n + f) / 2);
    const root = base + move * pose.go, rootN = base + move * pose.goN, rootF = base + move * pose.goF;
    // 腳還沒到新位置，新動作的骨盆可能已經站高或走遠，腿搆不到就會把踩著的腳拖著滑。這時讓骨盆遷就腳。
    // 步伐被個性放大時，動作中間也可能搆不到。
    if (k > 0 || n > 0 || f > 0 || manner) { const [x, y] = this.skeleton.stoop(pose, root, rootN, rootF); pose.x += x; pose.y += y; }
    return { t, pose, root, rootN, rootF };
  }
}
