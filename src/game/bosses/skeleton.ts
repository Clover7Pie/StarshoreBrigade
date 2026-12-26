// 首領的骨架：把動作的數值解成每個零件的位置。純計算，不碰畫面，同樣的數值永遠得到同樣的姿勢。
import { mix, rad, type Spot } from '../puppet/skeleton';
import type { BossLayout, BossRig, LimbSpec, Point } from './types';

const fields = ['r', 'x', 'y', 's', 'sx', 'sy'] as const, whole = ['lift', 'turn', 'nod', 'puff', 'glow', 'tide', 'shed', 'calm', 'flare'] as const;
/** 腳縮短時有多少是用透視表現，其餘才是膝蓋彎曲。又短又粗的腳在骨架寫 `stout`，才不會折成兩截。 */
const flatten = .42;

export interface Bone {
  readonly id: string; readonly parent: number; readonly pivot: Point;
  /** 第一個欄位在數值陣列的哪裡。 */
  readonly slot: number;
  /** 直接接在身體上的零件才有。 */
  readonly depth: number | null;
}
interface Limb extends LimbSpec {
  readonly id: string; readonly slot: number; readonly hip: Point; readonly knee: Point; readonly top: number; readonly low: number;
  readonly upperLong: number; readonly lowerLong: number; readonly reach: number; readonly side: number; readonly upperTurn: number; readonly lowerTurn: number;
}
/** 仿射矩陣存成連續六個數：x' = a·x + c·y + e，y' = b·x + d·y + f。 */
export type Frames = Float64Array;
export const apply = (m: Frames, i: number, x: number, y: number, out: Spot) => { const o = i * 6; out[0] = m[o]! * x + m[o + 2]! * y + m[o + 4]!; out[1] = m[o + 1]! * x + m[o + 3]! * y + m[o + 5]!; };

export class BossSkeleton {
  readonly bones: readonly Bone[];
  readonly limbs: readonly Limb[];
  /** 數值名稱 → 位置。 */
  readonly channels: ReadonlyMap<string, number>;
  /** 定稿圖的姿勢，每個動作沒寫到的數值就是這個。 */
  readonly rest: Float64Array;
  private readonly at: ReadonlyMap<string, number>;
  private readonly tall: ReadonlyMap<number, true>;

  constructor(layout: BossLayout, readonly rig: BossRig) {
    const own = layout.parts.filter(part => !part.kind && !part.skin && !part.forms), known = new Map(own.map(part => [part.id, part])), sorted: typeof own = [];
    const add = (id: string) => { const part = known.get(id)!; if (sorted.includes(part)) return; if (part.parent !== null) { if (!known.has(part.parent)) throw Error(`零件「${id}」接在不存在的「${part.parent}」`); add(part.parent); } sorted.push(part); };
    for (const { id } of own) add(id);
    const channels = new Map<string, number>(), rest: number[] = [], channel = (name: string, value: number) => { channels.set(name, rest.length); rest.push(value); };
    for (const name of whole) channel(name, name === 'tide' ? 1 : 0);
    const index = this.at = new Map(sorted.map(({ id }, i) => [id, i]));
    const need = (id: string, what: string) => { const i = index.get(id); if (i === undefined) throw Error(`骨架的 ${what} 用到不存在的零件「${id}」`); return i; };
    need(rig.body.part, 'body');
    this.bones = sorted.map(({ id, parent, pivot }) => {
      const slot = rest.length;
      for (const field of fields) channel(`${id}.${field}`, field[0] === 's' ? 1 : 0);
      return { id, parent: parent === null ? -1 : index.get(parent)!, pivot, slot, depth: parent === rig.body.part ? rig.depth[id] ?? this.bulge(pivot[0], pivot[1]) : null };
    });
    this.limbs = Object.entries(rig.limbs).map(([id, spec]) => {
      const top = need(spec.upper, 'limbs'), low = need(spec.lower, 'limbs'), hip = this.bones[top]!.pivot, knee = this.bones[low]!.pivot, { tip } = spec, slot = rest.length;
      channel(`${id}.x`, 0); channel(`${id}.y`, 0);
      return { ...spec, id, slot, hip, knee, top, low, upperLong: Math.hypot(knee[0] - hip[0], knee[1] - hip[1]), lowerLong: Math.hypot(tip[0] - knee[0], tip[1] - knee[1]), reach: Math.hypot(tip[0] - hip[0], tip[1] - hip[1]),
        side: Math.sign((tip[0] - hip[0]) * (knee[1] - hip[1]) - (tip[1] - hip[1]) * (knee[0] - hip[0])) || 1, upperTurn: Math.atan2(knee[1] - hip[1], knee[0] - hip[0]), lowerTurn: Math.atan2(tip[1] - knee[1], tip[0] - knee[0]) };
    });
    this.tall = new Map(this.limbs.flatMap(({ top, low }) => [[top, true], [low, true]] as const));
    for (const id of [...Object.keys(rig.depth), ...Object.keys(rig.lags), ...rig.eyes, ...rig.casts.flatMap(({ parts }) => parts), ...rig.plates ?? [], ...Object.values(rig.marks).map(({ on }) => on)]) need(id, 'depth、lags、eyes、casts、plates 或 marks');
    this.channels = channels;
    this.rest = Float64Array.from(rest);
  }
  bone(id: string) { return this.at.get(id) ?? -1; }
  /** 數值名稱裡，哪些是腳的（踩著時不能動）。 */
  get feet() { return this.limbs.map(({ slot }) => slot); }

  /** 身體表面的弧度：正中央最靠近鏡頭是 1，輪廓邊緣是 0。 */
  bulge(x: number, y: number) { const { center: [cx, cy], radius: [rx, ry] } = this.rig.body; return Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)); }
  /** 轉身、低頭、鼓起時，身體上的一點移到哪裡。近的移得多、遠的往反方向，平面圖看起來才有厚度。 */
  warp(pose: Float64Array, x: number, y: number, depth: number, out: Spot) {
    const { center: [cx, cy], shift: [sx, sy] } = this.rig.body, puff = pose[3]!;
    out[0] = x + pose[1]! * sx * depth + (x - cx) * puff * .014;
    out[1] = y + pose[2]! * sy * depth + (y - cy) * puff * (y < cy ? .05 : .016);
  }

  /** extra 是每個零件額外轉幾度（延遲晃動）。 */
  solve(pose: Float64Array, extra?: Float64Array): BossPosture {
    const frames = new Float64Array(this.bones.length * 6), spot: Spot = [0, 0], hips: Spot[] = [];
    this.bones.forEach(({ parent, pivot: [px, py], slot, depth }, i) => {
      if (this.tall.has(i)) return;
      const s = pose[slot + 3]!, sx = s * pose[slot + 4]!, sy = s * pose[slot + 5]!, angle = (pose[slot]! + (extra?.[i] ?? 0)) * rad, c = Math.cos(angle), n = Math.sin(angle);
      spot[0] = px; spot[1] = py;
      if (depth !== null) this.warp(pose, px, py, depth, spot);
      const a = c * sx, b = n * sx, k = -n * sy, d = c * sy, e = spot[0] + pose[slot + 1]! - a * px - k * py, f = spot[1] + pose[slot + 2]! - b * px - d * py, o = i * 6;
      if (parent < 0) { frames.set([a, b, k, d, e, f], o); return; }
      const p = parent * 6, A = frames[p]!, B = frames[p + 1]!, C = frames[p + 2]!, D = frames[p + 3]!;
      frames[o] = A * a + C * b; frames[o + 1] = B * a + D * b; frames[o + 2] = A * k + C * d; frames[o + 3] = B * k + D * d;
      frames[o + 4] = A * e + C * f + frames[p + 4]!; frames[o + 5] = B * e + D * f + frames[p + 5]!;
    });
    const stretch: number[] = [], feet = this.limbs.map(limb => {
      const { hip, knee, tip, upperLong, lowerLong, reach, side, upperTurn, lowerTurn, top, low, slot } = limb, long = upperLong + lowerLong;
      this.warp(pose, hip[0], hip[1], this.bones[top]!.depth ?? 0, spot);
      const from: Spot = [0, 0], foot: Spot = [tip[0] + pose[slot]!, tip[1] + pose[slot + 1]!];
      apply(frames, this.bones[top]!.parent, spot[0], spot[1], from);
      hips.push(from);
      const dx = foot[0] - from[0], dy = foot[1] - from[1], d = Math.max(1, Math.hypot(dx, dy)), q = d / reach, r0 = reach / long, most = mix(r0, 1, .7);
      // 變短：一部分彎膝蓋、一部分用透視縮短。變長：膝蓋慢慢打直，不會突然彈開。
      const k = q < 1 ? 1 - (this.rig.stout ?? flatten) * (1 - q) : d / (long * (r0 + (most - r0) * (1 - Math.exp(-(q - 1) * r0 / (most - r0)))));
      stretch.push(k);
      const a = upperLong * k, b = lowerLong * k, open = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))), first = Math.atan2(dy, dx) + open * side;
      const joint: Spot = [from[0] + Math.cos(first) * a, from[1] + Math.sin(first) * a], second = Math.atan2(foot[1] - joint[1], foot[0] - joint[0]);
      const bone = (i: number, [ox, oy]: Point, at: Spot, was: number, now: number, grow: number) => {
        // 沿著骨頭的方向伸縮，粗細不變
        const c0 = Math.cos(was), s0 = Math.sin(was), c1 = Math.cos(now), s1 = Math.sin(now), m0 = c1 * grow * c0 + s1 * s0, m1 = s1 * grow * c0 - c1 * s0, m2 = c1 * grow * s0 - s1 * c0, m3 = s1 * grow * s0 + c1 * c0;
        frames.set([m0, m1, m2, m3, at[0] - m0 * ox - m2 * oy, at[1] - m1 * ox - m3 * oy], i * 6);
      };
      // 粗腿：兩端接在原來的關節上，中間斜著推過去，腳底和膝蓋的橫線一直是平的
      const post = (i: number, [ox, oy]: Point, [tx, ty]: Point, at: Spot, to: Spot) => { const m2 = (to[0] - at[0] - tx + ox) / (ty - oy), m3 = (to[1] - at[1]) / (ty - oy); frames.set([1, 0, m2, m3, at[0] - ox - m2 * oy, at[1] - m3 * oy], i * 6); };
      if (this.rig.stout) { post(top, hip, knee, from, joint); post(low, knee, tip, joint, foot); } else { bone(top, hip, from, upperTurn, first, k); bone(low, knee, joint, lowerTurn, second, k); }
      return foot;
    });
    return new BossPosture(this, pose, frames, feet, stretch);
  }
}

/** 某一刻的姿勢。 */
export class BossPosture {
  constructor(readonly skeleton: BossSkeleton, readonly pose: Float64Array, readonly frames: Frames, /** 每隻腳的腳尖。 */ readonly feet: readonly Spot[], /** 每隻腳被拉長幾倍，超過 1.1 就看得出來。 */ readonly stretch: readonly number[]) {}
  value(name: string) { return this.pose[this.skeleton.channels.get(name)!]!; }
  /** 零件上的一點現在在哪裡。沒寫點就是關節。 */
  at(id: string, point?: Point): Spot { const i = this.skeleton.bone(id), [x, y] = point ?? this.skeleton.bones[i]!.pivot, out: Spot = [0, 0]; apply(this.frames, i, x, y, out); return out; }
  mark(name: string): Spot { const mark = this.skeleton.rig.marks[name]; if (!mark) throw Error('沒有這個點：' + name); return this.at(mark.on, mark.at); }
  /** 每個關節和腳尖在哪裡，測試用來檢查接得順不順。 */
  spots(): Record<string, Spot> { return { ...Object.fromEntries(this.skeleton.bones.map(({ id }) => [id, this.at(id)])), ...Object.fromEntries(this.skeleton.limbs.map(({ id }, i) => [id, this.feet[i]!])) }; }
}
