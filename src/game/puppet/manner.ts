// 個性：同一套動作資料，照角色自己的設定調整重心、步伐、幅度和快慢感。設定寫在角色資料的 rig.manner，動作不認得是誰在演。
// 每個時刻（揮中、落地…）的時間和動作總長都不變。沒有設定的角色完全照動作資料演。
import type { Action } from './action';
import { type Channel, type Pose, stance } from './pose';
import { smooth } from './skeleton';
import type { Manner } from './types';

/** 放大甩動時，和前後多久的姿勢比（秒）。 */
const span = .07;

/** 每個時刻前後的速度，1 是原速：起步前後都慢、揮中和落地前快、之後拖一下。 */
const pulse: Partial<Record<string, readonly [before: number, after: number]>> = { launch: [-1, -1], hit: [1, -1], land: [1, -1] };
const beats = new WeakMap<Action, readonly { readonly t: number; readonly before: number; readonly after: number }[]>();
/** 動作時間重新分配：每個時刻都還在原本的時間，只改中間的快慢。 */
export function paced(action: Action, t: number, pace: number) {
  const { seconds, loop, moments = [] } = action.spec;
  if (!pace || loop || t <= 0 || t >= seconds) return t;
  let list = beats.get(action);
  if (!list) beats.set(action, list = [{ t: 0, before: 0, after: 0 }, ...moments.filter(([at]) => at > 0 && at < seconds).map(([at, name]) => ({ t: at, before: pulse[name]?.[0] ?? 0, after: pulse[name]?.[1] ?? 0 })).sort((a, b) => a.t - b.t), { t: seconds, before: 0, after: 0 }]);
  const i = list.findIndex(({ t: at }) => at > t), a = list[i - 1]!, b = list[i]!, h = b.t - a.t, u = (t - a.t) / h, m = 1 - u;
  // 兩端斜率不同的三次曲線；斜率在 0～3 之間就不會倒退。
  return a.t + h * (u * u * (3 - 2 * u) + u * m * m * (1 + a.after * pace) - u * u * m * (1 + b.before * pace));
}

/** 這個動作在第 t 秒的姿勢，加上個性。 */
export function acted(action: Action, t: number, manner?: Manner): Pose {
  const pose = action.sample(t);
  if (!manner) return pose;
  const { low = 0, dip = 1, rise = 1, lean = 1, stride = 1, stand: [near, far] = [0, 0], swing = 0 } = manner;
  // 劍跟著前臂一起多甩，手腕就不會折得更多。揮中或擋到的那一刻劍要在原本的位置，越靠近就放大得越少。
  const loose = swing * Math.min(1, ...(action.spec.moments ?? []).filter(([, name]) => name === 'hit' || name === 'block').map(([at]) => t < at ? smooth(0, .1, at - t) : smooth(.12, .4, t - at)));
  if (loose) {
    const past = action.sample(t - span), next = action.sample(t + span), more = (name: Channel) => loose * (pose[name] - (past[name] + next[name]) / 2), wrist = more('n2');
    pose.n1 += more('n1'); pose.n2 += wrist; pose.sw += wrist;
  }
  // 已經蹲到底（跪地）就不再往下加；騰空時也不加。
  const down = pose.y - stance.y, room = 1 - smooth(170, 340, pose.y);
  pose.y = down < 0 ? stance.y + down * rise + low * smooth(-80, stance.y, pose.y) : pose.y + (low + down * (dip - 1)) * room;
  for (const name of ['pel', 'spine', 'tw'] as const) pose[name] += (pose[name] - stance[name]) * (lean - 1) * room;
  // 腳和身體一起放大，踩著不動的時候還是不動。
  for (const name of ['x', 'nx', 'fx'] as const) pose[name] += (pose[name] - stance[name]) * (stride - 1);
  pose.nx += near; pose.fx += far;
  pose.ny *= rise; pose.fy *= rise;
  return pose;
}
