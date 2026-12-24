// 骨架：把動作的數值解成每個部位在哪裡。純計算，不碰畫面，同樣的數值永遠得到同樣的姿勢。
import { type Pose, stance } from './pose';
import { type Bone, sharedRig } from './rig';
import type { ChainSpec, HeadLayout, Point, RigSpec } from './types';

export type Spot = [x: number, y: number];
export const rad = Math.PI / 180;
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 弧度收到 -π～π。 */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 度數收到 -180～180。 */
export const turn = (a: number) => ((a % 360) + 540) % 360 - 180;
const rotate = (x: number, y: number, degrees: number): Spot => { const c = Math.cos(degrees * rad), s = Math.sin(degrees * rad); return [x * c - y * s, x * s + y * c]; };

/** 一條手臂或腿的原形：從根部到末端的直線，中間有一個關節。 */
export class Limb {
  readonly long: number;
  readonly upper: number;
  readonly lower: number;
  readonly angle: number;
  private readonly dx: number;
  private readonly dy: number;
  constructor(private readonly from: Point, to: Point, fold: number, readonly bend: number) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    this.long = Math.hypot(dx, dy);
    this.dx = dx / this.long; this.dy = dy / this.long;
    this.upper = this.long * fold; this.lower = this.long - this.upper;
    this.angle = Math.atan2(dy, dx) / rad;
  }
  /** 骨架座標 → 沿著這條的長度與橫向距離。 */
  along(x: number, y: number): Spot { const px = x - this.from[0], py = y - this.from[1]; return [px * this.dx + py * this.dy, -px * this.dy + py * this.dx]; }
}

/** 彎到關節內側時最多擠到多緊，避免網格翻面。 */
const squeeze = (x: number, radius: number) => { const q = x / radius; return q < .55 ? x : radius * (.55 + .4 * (1 - Math.exp(-(q - .55) / .4))); };

/** 擺好的一條手臂或腿：root 根部、joint 關節、end 末端。 */
export class Bent {
  readonly ax: number; readonly ay: number; readonly bx: number; readonly by: number;
  private readonly s1: number; private readonly s2: number;
  constructor(readonly limb: Limb, readonly root: Spot, readonly joint: Spot, readonly end: Spot) {
    const l1 = Math.hypot(joint[0] - root[0], joint[1] - root[1]) || 1, l2 = Math.hypot(end[0] - joint[0], end[1] - joint[1]) || 1;
    this.s1 = l1 / limb.upper; this.s2 = l2 / limb.lower;
    this.ax = (joint[0] - root[0]) / l1; this.ay = (joint[1] - root[1]) / l1;
    this.bx = (end[0] - joint[0]) / l2; this.by = (end[1] - joint[1]) / l2;
  }
  /** 沿著這條的長度 u、橫向 v → 畫面位置。關節附近走貝茲曲線，整條網格彎過去，沒有接縫。 */
  map(u: number, v: number, out: Spot) {
    const { root, joint, s1, s2, ax, ay, bx, by } = this, a = this.limb.upper, b = this.limb.bend;
    if (u <= a - b) { out[0] = root[0] + ax * u * s1 - ay * v; out[1] = root[1] + ay * u * s1 + ax * v; return; }
    if (u >= a + b) { const q = (u - a) * s2; out[0] = joint[0] + bx * q - by * v; out[1] = joint[1] + by * q + bx * v; return; }
    const t = (u - a + b) / (2 * b), m = 1 - t, x0 = -ax * b * s1, y0 = -ay * b * s1, x2 = bx * b * s2, y2 = by * b * s2;
    const px = m * m * x0 + t * t * x2, py = m * m * y0 + t * t * y2;
    let dx = 2 * (-m * x0 + t * x2), dy = 2 * (-m * y0 + t * y2);
    const l = Math.hypot(dx, dy) || 1, curve = (dx * 2 * (y0 + y2) - dy * 2 * (x0 + x2)) / (l * l * l);
    dx /= l; dy /= l;
    if (curve * v > 0) v = Math.sign(v) * squeeze(Math.abs(v), 1 / Math.max(1e-6, Math.abs(curve)));
    out[0] = joint[0] + px - dy * v; out[1] = joint[1] + py + dx * v;
  }
}

/** 可以平移加旋轉的一塊：腳掌。 */
class Foot {
  private readonly c: number; private readonly s: number;
  constructor(private readonly ball: Point, readonly at: Spot, angle: number) { this.c = Math.cos(angle * rad); this.s = Math.sin(angle * rad); }
  map(x: number, y: number, out: Spot) { const px = x - this.ball[0], py = y - this.ball[1]; out[0] = this.at[0] + px * this.c - py * this.s; out[1] = this.at[1] + px * this.s + py * this.c; }
}

/** 擺動鏈的原形：平均切成幾節，記下每節的角度。 */
export interface Chain extends ChainSpec { readonly name: string; readonly points: readonly Spot[]; readonly segment: number; readonly turns: readonly number[] }

const lengthOf = (line: readonly Point[]) => { let sum = 0; for (let i = 1; i < line.length; i++) sum += Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]); return sum; };
function chain(name: string, spec: ChainSpec): Chain {
  const { curve, links } = spec, near = (i: number) => curve[Math.min(curve.length - 1, Math.max(0, i))]!, fine: Spot[] = [];
  if (curve.length > 2) for (let i = 0; i < curve.length - 1; i++) for (let j = 0; j < 20; j++) {
    const [a, b, c, d] = [near(i - 1), near(i), near(i + 1), near(i + 2)], u = j / 20;
    const on = (k: 0 | 1) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u);
    fine.push([on(0), on(1)]);
  } else fine.push([...curve[0]!]);
  fine.push([...curve.at(-1)!]);
  const total = lengthOf(fine), points: Spot[] = [fine[0]!];
  let gone = 0;
  for (let i = 1; i < fine.length; i++) {
    const a = fine[i - 1]!, b = fine[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (points.length <= links && gone + l >= total * points.length / links - 1e-6) { const u = (total * points.length / links - gone) / l; points.push([mix(a[0], b[0], u), mix(a[1], b[1], u)]); }
    gone += l;
  }
  while (points.length <= links) points.push([...curve.at(-1)!]);
  return { ...spec, name, points, segment: total / links, turns: points.slice(1).map((p, i) => Math.atan2(p[1] - points[i]![1], p[0] - points[i]![0])) };
}

/** 一位角色的骨架：共用的規格，加上自己不同的地方和握劍的手。 */
export class Skeleton {
  readonly rig: RigSpec;
  readonly limbs: Readonly<Record<'armN' | 'armF' | 'legN' | 'legF', Limb>>;
  readonly chains: ReadonlyMap<string, Chain>;
  /** 母圖的姿勢，網格綁定用。 */
  readonly bind: Posture;

  constructor(readonly grip: HeadLayout['grip'], change: Partial<RigSpec> = {}) {
    // 共用的圍巾、辮子等長條，這位角色的圖層用不到就不必算。
    const worn = change.layers ? Object.fromEntries(Object.entries(sharedRig.chains).filter(([name]) => change.layers!.some(({ slot }) => slot === name))) : sharedRig.chains;
    this.rig = { ...sharedRig, ...change, joint: { ...sharedRig.joint, ...change.joint }, chains: { ...worn, ...change.chains } };
    const { joint: j, fold, bend, bag, hair } = this.rig;
    this.limbs = {
      armN: new Limb(j.shoulderN, j.wristN, fold.armN, bend.arm), armF: new Limb(j.shoulderF, j.wristF, fold.armF, bend.arm),
      legN: new Limb(j.hipN, j.ankleN, fold.legN, bend.leg), legF: new Limb(j.hipF, j.ankleF, fold.legF, bend.leg),
    };
    this.chains = new Map([
      ...Object.entries(this.rig.chains),
      ['bag', { curve: [bag.pivot, bag.mass], links: 1, on: 'hips', gravity: 3000, air: 1.1, inertia: .16, stiff: .02, lock: 0, wave: .2, phase: 1 }] as const,
      ['hair', { curve: [hair.pivot, [hair.pivot[0], hair.pivot[1] + 160]], links: 1, on: 'head', gravity: 0, air: 1.2, inertia: .07, stiff: .075, lock: 0, wave: .5, phase: 2 }] as const,
    ].map(([name, spec]) => [name, chain(name, spec)]));
    const { armN, armF } = this.limbs, zero = Object.fromEntries(Object.keys(stance).map(name => [name, 0])) as Record<keyof typeof stance, number>;
    this.bind = this.solve({ ...zero, st: 1, l1: 1, l2: 1, m1: 1, m2: 1, sl: 1, n1: armN.angle, n2: armN.angle, f1: armF.angle, f2: armF.angle, sw: armN.angle + grip.turn, face: 'normal', hand: 'relax', behind: false, tool: null });
  }
  /** 骨盆要移多少，兩隻腳才都搆得到自己的落點；本來就搆得到是 0。離地的腳留一點餘裕，抬腳和落地時才不會突然拉一下。 */
  stoop({ x, y, pel, nx, ny, nr, fx, fy, fr }: Pose, root: number, rootN: number, rootF: number): Spot {
    const { joint: j } = this.rig, by: Spot = [0, 0];
    const legs = ([[this.limbs.legN, j.hipN, j.ankleN, j.ballN, nx + rootN, ny, nr], [this.limbs.legF, j.hipF, j.ankleF, j.ballF, fx + rootF, fy, fr]] as const).map(([limb, from, ankle, ball, dx, dy, turned]) => {
      const top = rotate(from[0] - j.hip[0], from[1] - j.hip[1], pel), end = rotate(ankle[0] - ball[0], ankle[1] - ball[1], turned);
      return { x: ball[0] + dx + end[0] - j.hip[0] - x - root - top[0], y: ball[1] + dy + end[1] - j.hip[1] - y - top[1], most: reachable * limb.long + Math.abs(dy) * 3 };
    });
    // 兩條腿輪流把骨盆拉近，幾輪就會停在兩邊都搆得到的地方。
    for (let i = 0; i < 12; i++) for (const leg of legs) {
      const dx = leg.x - by[0], dy = leg.y - by[1], d = Math.hypot(dx, dy);
      if (d > leg.most) { by[0] += dx * (d - leg.most) / d; by[1] += dy * (d - leg.most) / d; }
    }
    return by;
  }
  /** root 是身體移動了多遠，rootN、rootF 是兩隻腳移動了多遠；腳踩著不動時身體可以先走。 */
  solve(pose: Pose, root = 0, rootN = root, rootF = root) { return new Posture(this, pose, root, rootN, rootF); }
}

/** 腿最多拉到原本的幾倍長，再遠就搆不到。 */
const reachable = 1.015;

/** 某一刻的姿勢。位置都是骨架像素，已經加上移動的距離。 */
export class Posture {
  readonly hip: Spot; readonly waist: Spot; readonly neck: Spot;
  /** 胸口的角度。 */
  readonly chest: number;
  readonly armN: Bent; readonly armF: Bent; readonly legN: Bent; readonly legF: Bent;
  readonly footN: Foot; readonly footF: Foot;
  readonly handN: { readonly at: Spot; readonly angle: number }; readonly handF: { readonly at: Spot; readonly angle: number };
  /** 握點，也就是劍的原點。 */
  readonly grip: Spot;
  private readonly wide: number;
  private readonly side: number;

  constructor(readonly skeleton: Skeleton, readonly pose: Pose, readonly root: number, rootN: number, rootF: number) {
    const { rig, limbs, grip } = skeleton, j = rig.joint, p = pose;
    this.hip = [j.hip[0] + p.x + root, j.hip[1] + p.y];
    const w = rotate(j.waist[0] - j.hip[0], j.waist[1] - j.hip[1], p.pel);
    this.waist = [this.hip[0] + w[0], this.hip[1] + w[1]];
    this.chest = p.pel + p.spine;
    this.wide = 1 / Math.sqrt(p.st);
    this.side = p.tw * 24;
    const neck = this.at(j.neck);
    this.neck = [neck[0] + p.hx, neck[1] + p.hy];
    // 手臂
    const arm = (limb: Limb, s: Spot, a1: number, a2: number, k1: number, k2: number) => {
      const e: Spot = [s[0] + Math.cos(a1 * rad) * limb.upper * k1, s[1] + Math.sin(a1 * rad) * limb.upper * k1];
      return new Bent(limb, s, e, [e[0] + Math.cos(a2 * rad) * limb.lower * k2, e[1] + Math.sin(a2 * rad) * limb.lower * k2]);
    };
    const near = this.at(j.shoulderN), far = this.at(j.shoulderF);
    near[0] += p.shx; near[1] += p.shy;
    // 遠側手臂往後甩時，肩膀縮到身體後面，不露出袖山。
    far[0] -= 46 * smooth(0, 1, (-Math.cos(p.f1 * rad) - .1) / .7);
    this.armN = arm(limbs.armN, near, p.n1, p.n2, p.l1, p.l2);
    this.armF = arm(limbs.armF, far, p.f1, p.f2, p.m1, p.m2);
    // 腿：腳掌釘在指定位置，膝蓋自己算。近側腿是正面畫的，縮短的一部分用透視表現。
    const foot = (ball: Point, x: number, y: number, r: number) => new Foot(ball, [ball[0] + x, ball[1] + y], r);
    const leg = (limb: Limb, from: Point, ankle: Point, sole: Foot, depth: number) => {
      const h = rotate(from[0] - j.hip[0], from[1] - j.hip[1], p.pel), top: Spot = [this.hip[0] + h[0], this.hip[1] + h[1]], end: Spot = [0, 0];
      sole.map(ankle[0], ankle[1], end);
      let d = Math.hypot(end[0] - top[0], end[1] - top[1]);
      const most = reachable * limb.long;
      if (d > most) { // 搆不到就把腳拉過來。踩在地上時不該發生，測試會抓。
        const e = (d - most) / d;
        sole.at[0] += (top[0] - end[0]) * e; sole.at[1] += (top[1] - end[1]) * e;
        sole.map(ankle[0], ankle[1], end);
        d = most;
      }
      const k = d >= limb.long ? d / limb.long : mix(1, d / limb.long, depth), a = limb.upper * k, b = limb.lower * k;
      const base = Math.atan2(end[1] - top[1], end[0] - top[0]), open = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
      return new Bent(limb, top, [top[0] + Math.cos(base - open) * a, top[1] + Math.sin(base - open) * a], end);
    };
    this.footN = foot(j.ballN, p.nx + rootN, p.ny, p.nr);
    this.footF = foot(j.ballF, p.fx + rootF, p.fy, p.fr);
    this.legN = leg(limbs.legN, j.hipN, j.ankleN, this.footN, .5);
    this.legF = leg(limbs.legF, j.hipF, j.ankleF, this.footF, .16);
    // 劍的方向決定手的方向。
    this.handN = { at: this.armN.end, angle: p.sw - grip.turn };
    const g = rotate(grip.at[0], grip.at[1], this.handN.angle);
    this.grip = [this.armN.end[0] + g[0], this.armN.end[1] + g[1]];
    this.handF = { at: this.armF.end, angle: p.f2 + p.hr };
  }

  /** 軀幹：腰以下跟骨盆、以上跟胸口，中間平滑過渡（up）；轉體是胸口橫移（shift）。 */
  torso(x: number, y: number, up: number, shift: number, out: Spot) {
    const { pel, spine, st, br } = this.pose, [wx, wy] = this.skeleton.rig.joint.waist, a = (pel + spine * up) * rad, c = Math.cos(a), s = Math.sin(a), e = up * br;
    const qx = (x - wx) * mix(1, this.wide, up) + this.side * shift + (x - 690) * .016 * e, qy = (y - wy) * mix(1, st, up) - 3.4 * e;
    out[0] = this.waist[0] + qx * c - qy * s; out[1] = this.waist[1] + qx * s + qy * c;
  }
  upness(y: number) { const [low, high] = this.skeleton.rig.spine; return smooth(low, high, y); }
  shiftness(x: number, y: number) { const { x: [, b, c], y: [low, high], far } = this.skeleton.rig.twist; return (x < b ? 1 : mix(1, far, smooth(b, c, x))) * smooth(low, high, y); }
  at([x, y]: Point): Spot { const out: Spot = [0, 0]; this.torso(x, y, this.upness(y), this.shiftness(x, y), out); return out; }
  head(x: number, y: number, out: Spot) {
    const [nx, ny] = this.skeleton.rig.joint.neck, px = x - nx, py = y - ny, c = Math.cos(this.pose.head * rad), s = Math.sin(this.pose.head * rad);
    out[0] = this.neck[0] + px * c - py * s; out[1] = this.neck[1] + px * s + py * c;
  }
  /** 劍身上的一點：離握點多遠、橫向多少。 */
  onSword(l: number, v = 0): Spot { const c = Math.cos(this.pose.sw * rad), s = Math.sin(this.pose.sw * rad), q = l * this.pose.sl; return [this.grip[0] + c * q - s * v, this.grip[1] + s * q + c * v]; }
  /** 手腕彎了幾度。 */
  get wrist() { return turn(this.handN.angle - this.pose.n2); }
  /** 擺動鏈的掛點，和掛點轉了多少（弧度）。 */
  hook({ on, points }: Chain): [Spot, number] {
    const p = points[0]!;
    if (on === 'head') { const out: Spot = [0, 0]; this.head(p[0], p[1], out); return [out, this.pose.head * rad]; }
    return [this.at(p), (on === 'chest' ? this.chest : this.pose.pel) * rad];
  }
  /** 每根骨頭在哪裡。 */
  bones(): Record<Bone, Spot> {
    const top: Spot = [0, 0];
    this.head(this.skeleton.rig.hair.pivot[0], 0, top);
    return {
      hip: this.hip, waist: this.waist, chest: this.neck, head: top,
      shoulderN: this.armN.root, elbowN: this.armN.joint, wristN: this.armN.end, shoulderF: this.armF.root, elbowF: this.armF.joint, wristF: this.armF.end,
      handF: this.armF.end, kneeN: this.legN.joint, footN: this.footN.at, kneeF: this.legF.joint, footF: this.footF.at, sword: this.onSword(500),
    };
  }
}
