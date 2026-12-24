// 延遲晃動：礁石、珊瑚、下顎這些零件用彈簧掛在身上，身體急停時會繼續甩。
// 固定每 1/120 秒算一步，和畫面速度無關；中間的時間再往前推一點點，不會抖。
import { clothStep } from '../puppet/cloth';
import { rad } from '../puppet/skeleton';
import type { BossPosture, BossSkeleton } from './skeleton';
import type { LagSpec } from './types';

export const lagStep = clothStep;
/** 每條彈簧記五個數：角度、角速度、關節上一步的速度 x、y、上一層轉動的速度；再加上一步的位置 x、y、上一層的角度。 */
interface Hung { readonly bone: number; readonly parent: number; readonly spec: LagSpec; readonly arm: readonly [number, number]; readonly long: number }

export class Lag {
  private readonly hung: readonly Hung[];
  private state: Float64Array;
  /** 晃動幅度 0～1，減少動態時調小。 */
  amount = 1;

  constructor(private readonly skeleton: BossSkeleton, start: BossPosture) {
    this.hung = Object.entries(skeleton.rig.lags).map(([id, spec]) => {
      const bone = skeleton.bone(id), { parent, pivot } = skeleton.bones[bone]!, arm = [spec.mass[0] - pivot[0], spec.mass[1] - pivot[1]] as const;
      return { bone, parent, spec, arm, long: Math.hypot(...arm) };
    });
    this.state = this.still(start);
  }
  reset(posture: BossPosture) { this.state = this.still(posture); }
  step(posture: BossPosture) { this.state = this.next(posture, lagStep); }
  /** 離上一步 since 毫秒時，每個零件多轉幾度。不影響之後的計算。 */
  peek(posture: BossPosture, since: number): Float64Array {
    const state = since > .01 ? this.next(posture, since) : this.state, turned = new Float64Array(this.skeleton.bones.length);
    this.hung.forEach(({ bone, spec }, i) => { turned[bone] = spec.most * Math.tanh(state[i * 8]! / spec.most) * this.amount; });
    return turned;
  }

  private angle({ frames }: BossPosture, bone: number) { return bone < 0 ? 0 : Math.atan2(frames[bone * 6 + 1]!, frames[bone * 6]!) / rad; }
  private still(posture: BossPosture) {
    // 高度要和 `next()` 一樣扣掉 lift，否則在空中重設時，下一步會算出很大的假速度。
    const state = new Float64Array(this.hung.length * 8), lift = posture.value('lift');
    this.hung.forEach(({ bone, parent }, i) => { const [x, y] = posture.at(this.skeleton.bones[bone]!.id); state.set([0, 0, 0, 0, 0, x, y - lift, this.angle(posture, parent)], i * 8); });
    return state;
  }
  private next(posture: BossPosture, span: number) {
    const state = this.state.slice(), dt = span / 1000, lift = posture.value('lift');
    this.hung.forEach(({ bone, parent, spec, arm, long }, i) => {
      const o = i * 8, [x, y0] = posture.at(this.skeleton.bones[bone]!.id), y = y0 - lift, a = this.angle(posture, parent);
      let turned = a - state[o + 7]!; turned -= Math.round(turned / 360) * 360;
      // 速度先平滑一點，換動作的那一刻才不會抽一下
      const soft = Math.min(1, dt * 60), vx = state[o + 2]! + ((x - state[o + 5]!) / dt - state[o + 2]!) * soft, vy = state[o + 3]! + ((y - state[o + 6]!) / dt - state[o + 3]!) * soft, spin = state[o + 4]! + (turned / dt - state[o + 4]!) * soft;
      const ax = (vx - state[o + 2]!) / dt, ay = (vy - state[o + 3]!) / dt, aa = (spin - state[o + 4]!) / dt, w = spec.hz * Math.PI * 2;
      const c = Math.cos(a * rad), s = Math.sin(a * rad), rx = arm[0] * c - arm[1] * s, ry = arm[0] * s + arm[1] * c;
      const push = -(rx * ay - ry * ax) / (long * long) / rad - aa, limit = w * w * spec.most * 1.6;
      const speed = state[o + 1]! + (Math.max(-limit, Math.min(limit, push * spec.gain)) - w * w * state[o]! - 2 * spec.damp * w * state[o + 1]!) * dt;
      state.set([state[o]! + speed * dt, speed, vx, vy, spin, x, y, a], o);
    });
    return state;
  }
}
