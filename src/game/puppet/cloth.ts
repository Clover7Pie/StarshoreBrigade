// 頭髮、圍巾、包包、衣襬：長度固定的彈簧鏈，根部跟著身體，其餘受重力、風和慣性影響，所以會晚一點才跟上。
// 固定每 1/120 秒算一步，和畫面速度無關；中間的時間從上一步再往前推一點點，不會抖。
import { type Chain, mix, type Posture, type Skeleton, wrap } from './skeleton';

interface Strand { readonly p: Float64Array; readonly v: Float64Array }
/** 每條鏈的節點位置，[x0, y0, x1, y1…]。 */
export type Drape = ReadonlyMap<string, Float64Array>;
export const clothStep = 1000 / 120;
/** 節點不會掉到地面下。 */
const floor = 1306;

export class Cloth {
  private strands: Map<string, Strand>;
  private readonly scratch = new Map<string, Strand>();
  private readonly moved: Float64Array;
  /** 擺動幅度，1 是完整。減少動態或低畫質時調小：風變弱，也比較不跟著身體轉。 */
  amount = 1;

  constructor(private readonly skeleton: Skeleton, start: Posture) {
    this.strands = this.rest(start);
    let size = 0;
    for (const [name, { p }] of this.strands) {
      this.scratch.set(name, { p: new Float64Array(p.length), v: new Float64Array(p.length) });
      size = Math.max(size, p.length);
    }
    this.moved = new Float64Array(size);
  }

  /** 回到原形，掛在身上。 */
  private rest(posture: Posture) {
    return new Map([...this.skeleton.chains].map(([name, chain]) => {
      const [o, a] = posture.hook(chain), c = Math.cos(a), s = Math.sin(a), p = new Float64Array(chain.points.length * 2);
      chain.points.forEach(([x, y], i) => { const dx = x - chain.points[0]![0], dy = y - chain.points[0]![1]; p[i * 2] = o[0] + dx * c - dy * s; p[i * 2 + 1] = o[1] + dx * s + dy * c; });
      return [name, { p, v: new Float64Array(p.length) }];
    }));
  }
  reset(posture: Posture) { this.strands = this.rest(posture); }
  /** 往前算一步。ms 是這一步結束的時刻。 */
  step(posture: Posture, ms: number) {
    for (const [name, strand] of this.strands) {
      this.strands.set(name, this.swing(this.skeleton.chains.get(name)!, strand, this.scratch.get(name)!, posture, ms / 1000, clothStep / 1000));
      this.scratch.set(name, strand);
    }
  }
  /** 離上一步 since 毫秒時的樣子，不影響之後的計算。 */
  peek(posture: Posture, ms: number, since: number): Drape {
    const made = new Map<string, Float64Array>();
    for (const [name, strand] of this.strands) {
      const shown = since > .01 ? this.swing(this.skeleton.chains.get(name)!, strand, this.scratch.get(name)!, posture, ms / 1000, since / 1000) : strand;
      // 外部可能保留這一格，不能讓後續的固定步長改寫它。
      made.set(name, shown.p.slice());
    }
    return made;
  }

  private swing(chain: Chain, last: Strand, next: Strand, posture: Posture, t: number, dt: number): Strand {
    const { links: n, phase, leg, turns, segment } = chain, { pose } = posture, { p, v } = next, [o, whole] = posture.hook(chain);
    p.set(last.p); v.set(last.v);
    const share = dt * 1000 / clothStep, pull = (s: number) => s >= 1 ? 1 : 1 - (1 - s) ** share, { stiff } = chain, inertia = chain.inertia * mix(.4, 1, this.amount), { follow } = chain, hang = (follow ? follow * Math.tanh(whole / follow) : whole) * mix(.3, 1, this.amount);
    // 掛點移動時大部分直接帶著走，剩下的就是延遲。
    const kx = (o[0] - last.p[0]!) * (1 - inertia), ky = (o[1] - last.p[1]!) * (1 - inertia);
    for (let j = 1; j <= n; j++) { p[j * 2]! += kx; p[j * 2 + 1]! += ky; }
    p[0] = o[0]; p[1] = o[1];
    const speed = (o[0] - last.p[0]!) / dt, rush = leg ? 0 : Math.max(0, speed) * .16, lift = leg ? 0 : Math.max(0, -speed) * .05, wave = chain.wave * pose.wind * this.amount;
    const wx = -560 * pose.wind + 90 * wave * Math.sin(t * 2.1 + phase) - pose.gust * 1500 - rush;
    for (let j = 1; j <= n; j++) {
      const u = j / n;
      const wy = -lift + wave * (150 * Math.sin(t * 6.3 - u * 5.2 + phase) + 90 * Math.sin(t * 3.7 - u * 3.1 + phase * 2.3));
      v[j * 2]! += chain.air * (wx - v[j * 2]!) * dt; v[j * 2 + 1]! += (chain.gravity + chain.air * (wy - v[j * 2 + 1]!)) * dt;
      p[j * 2]! += v[j * 2]! * dt; p[j * 2 + 1]! += v[j * 2 + 1]! * dt;
    }
    // 從根部往外把每節拉回固定長度。before 是上一節相對原形轉了多少，這一節會被拉向同樣的角度。
    let before = hang;
    const moved = this.moved, bone = leg && posture[`leg${leg}`], lean = bone ? (Math.atan2(bone.ay, bone.ax) - bone.limb.angle * Math.PI / 180) * (chain.cling ?? .62) : 0;
    for (let j = 1; j <= n; j++) {
      const x0 = p[j * 2 - 2]!, y0 = p[j * 2 - 1]!, rest = turns[j - 1]!, want = rest + before + (j === 1 ? lean : 0);
      let dx = p[j * 2]! - x0, dy = p[j * 2 + 1]! - y0;
      const l = Math.hypot(dx, dy) || 1, s = pull(j === 1 && chain.lock ? mix(stiff, 1, chain.lock) : j === 2 && chain.lock === 1 ? .45 : stiff);
      dx = mix(dx / l, Math.cos(want), s); dy = mix(dy / l, Math.sin(want), s);
      let angle = wrap(Math.atan2(dy, dx) - rest);
      if (chain.bend && chain.most && j > 1) {
        angle = before + Math.max(-chain.bend, Math.min(chain.bend, wrap(angle - before)));
        angle = hang + Math.max(-chain.most, Math.min(chain.most, wrap(angle - hang)));
      }
      // 衣襬蓋在大腿前面：腿往前踢會把它頂起來，不會從兩腿中間垂下去。越靠下襬越鬆。
      if (bone) angle = Math.min(angle, lean + .1 + .13 * j);
      before = wrap(angle);
      const x = x0 + Math.cos(angle + rest) * segment, y = Math.min(floor, y0 + Math.sin(angle + rest) * segment);
      moved[j * 2] = x - p[j * 2]!; moved[j * 2 + 1] = y - p[j * 2 + 1]!;
      p[j * 2] = x; p[j * 2 + 1] = y;
    }
    for (let j = 1; j <= n; j++) {
      const i = j * 2;
      const x = v[i] = (p[i]! - last.p[i]! - kx) / dt - (j < n ? .9 * moved[i + 2]! / dt : 0);
      const y = v[i + 1] = (p[i + 1]! - last.p[i + 1]! - ky) / dt - (j < n ? .9 * moved[i + 3]! / dt : 0);
      // 兩分量都在 ±9800 內，速度必定低於 14000。
      if (Math.abs(x) <= 9800 && Math.abs(y) <= 9800) continue;
      const m = Math.hypot(x, y);
      if (m > 14000) { v[i] = x * (14000 / m); v[i + 1] = y * (14000 / m); }
    }
    return next;
  }
}
