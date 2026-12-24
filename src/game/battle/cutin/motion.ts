// 特寫怎麼動：時間軸、鏡頭、前刺量。只有數字，不碰畫面，所以可以直接測。
import type { BladeLayout, Grip, Look, Performer, Spot, Wisp } from './types';

/** 三拍（秒）：蓄力 → 睜眼後停一瞬 → 出手；接著亮出整把劍，最後刺穿畫面、白光帶回戰場。 */
export const cue = { wake: .38, strike: .48, land: .62, title: .56, wind: 1.1, again: 1.2, white: 1.35, end: 1.5 } as const;
/** 減少動態：靜態定格多久、定格在哪一刻。 */
export const calmSeconds = .6, still = .98;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (t: number, a: number, b: number) => { const x = lin(t, a, b); return x * x * (3 - 2 * x); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const out = (x: number) => 1 - (1 - x) ** 4;
const bump = (t: number, a: number, b: number, c: number) => smooth(t, a, b) * (1 - smooth(t, b, c));

/** 某一刻的全部狀態。 */
export interface Beat {
  readonly look: Look;
  /** 沿劍的軸線往前推多少。 */
  readonly push: number;
  readonly swing: number;
  readonly breath: number;
  /** 頭髮衣物擺動的大小、往上揚起多少。 */
  readonly wind: number; readonly lift: number;
  readonly shut: boolean;
  /** 背景：0 蓄力的暗場～1 全開。 */
  readonly burst: number;
  /** 蓄力時往上竄的能量。 */
  readonly gather: number;
  /** 角色壓暗多少。 */
  readonly shade: number;
  readonly rim: number;
  /** 眼睛的閃光、劍身掃過的反光（0 護手～1 劍尖）、劍身蓄能、劍尖的星芒。 */
  readonly eye: number; readonly glint: number; readonly charge: number; readonly star: number;
  /** 整片閃白、從劍尖漫開的白光（1.7 蓋滿）。 */
  readonly flash: number; readonly white: number;
  /** 斜切窗口打開多少；1.4 以上蓋滿畫面。 */
  readonly open: number;
  /** 整張特寫的濃度，最後淡出回到戰場。 */
  readonly fade: number;
  /** 動得快的時候一格疊幾個時間點，當作動態模糊。 */
  readonly blur: number;
}

/** 定格時的鏡頭：整把劍一定入鏡，圖的下緣一定在畫面外。 */
export function holding({ hold }: Performer, aspect: number): Look {
  const tall = Math.max(hold.tall, hold.wide / aspect);
  return [hold.x + (tall * aspect - hold.wide) * .17, hold.floor - tall / 2, tall, 0];
}

export function beatAt(who: Performer, t: number, aspect: number, calm = false): Beat {
  const rest = holding(who, aspect);
  if (calm) return { look: rest, push: 0, swing: 0, breath: 0, wind: 0, lift: 0, shut: false, burst: 1, gather: 0, shade: 0, rim: .4, eye: 0, glint: -1, charge: .35, star: 0, flash: 0, white: 0, open: 2, fade: Math.min(lin(t, 0, .08), 1 - lin(t, calmSeconds - .08, calmSeconds)), blur: 1 };
  const { wake, strike, land, wind, again, white, end } = cue, [from, to] = who.gather;
  // 蓄力：慢慢推近。睜眼到出手之間完全停住，只有光在動。
  const near = smooth(t, 0, wake + .1), go = out(lin(t, strike, land + .06)), slam = lin(t, again, white);
  const start = [0, 1, 2, 3].map(i => mix(from[i]!, to[i]!, near)) as [number, number, number, number];
  start[0] -= (1 - out(lin(t, 0, .15))) * 420;
  // 睜眼那一下鏡頭頓著推進一點。
  start[2] *= 1 - .05 * out(lin(t, wake, wake + .05));
  // 亮劍時持續慢慢推近，畫面不會死掉；收尾跟著劍再衝一次。
  const creep = 1 - .035 * smooth(t, land, again) - .07 * slam * slam;
  const look = [mix(start[0], rest[0], go), mix(start[1], rest[1], go), mix(start[2], rest[2] * creep, go), mix(start[3], 0, go) + who.whirl * bump(t, strike, strike + .05, land + .1)] as [number, number, number, number];
  const shake = who.weight * (bump(t, strike + .05, land - .03, land + .2) * 11 + bump(t, again, white - .04, end) * 16);
  look[0] += Math.sin(t * 91) * shake; look[1] += Math.cos(t * 77) * shake * .6 - shake * .3;
  // 鏡頭再怎麼晃，圖的下緣都不能露出來。
  const lean = Math.abs(Math.sin(look[3]));
  look[1] = Math.min(look[1], who.hold.floor + 1 - look[2] / 2 * Math.cos(look[3]) - lean * look[2] * aspect * .5);

  const breath = Math.sin(t * 2.6), { draw, thrust } = who;
  let push = -draw * (.84 + .16 * smooth(t, .05, wake));
  if (t >= strike) push = mix(-draw, thrust, out(lin(t, strike, land - .02))) - thrust * smooth(t, land - .04, land + .14) + breath * 2.5 * smooth(t, land + .1, land + .3);
  // 收尾：先縮一下，再整把刺穿畫面。
  push += -30 * smooth(t, wind, again) + (thrust * 2.6 + 30) * slam * slam;
  const swing = who.swing * (1 - out(lin(t, strike, land + .02))) - who.swing * .1 * bump(t, land - .02, land + .05, land + .22);
  return {
    look, push, swing, breath: breath * 2.6,
    wind: mix(.4 + .5 * smooth(t, .05, wake), 1.15, smooth(t, strike, land)) - .3 * smooth(t, land + .1, 1.1),
    lift: smooth(t, .03, wake) * (1 - .92 * smooth(t, strike, land)),
    shut: t < wake,
    burst: smooth(t, strike - .02, strike + .07),
    gather: smooth(t, 0, .3) * (1 - smooth(t, strike, strike + .08)),
    shade: .5 * (1 - smooth(t, wake - .01, wake + .04)) + .16 * bump(t, wake, strike, strike + .06) + .3 * bump(t, wind, again, again + .05),
    rim: mix(.75, .4, smooth(t, strike, land)) + .35 * bump(t, .7, .9, 1.15),
    eye: bump(t, wake - .02, wake + .012, strike - .01),
    glint: lin(t, land + .05, land + .34) * 1.5 - .25,
    charge: .3 + .7 * smooth(t, land + .05, wind) + .4 * slam,
    star: bump(t, .82, .89, 1.02) + 1.3 * smooth(t, again, white),
    flash: bump(t, wake - .012, wake + .008, wake + .06) * .35 + bump(t, strike + .015, strike + .04, land - .01) * .8,
    white: 1.75 * smooth(t, again + .06, white),
    open: .75 * out(lin(t, 0, .13)) + smooth(t, wake, strike + .03) * .9,
    fade: 1 - lin(t, white + .015, end) ** 1.4,
    blur: t < .12 ? 8 : t > strike && t < land ? 10 : t > again + .02 && t < white ? 6 : 1,
  };
}

// ── 劍的幾何 ──
export interface Hilt { readonly at: Spot; readonly dir: Spot; readonly far: Spot; readonly map: readonly [number, number, number, number]; readonly slope: readonly [number, number, number, number]; readonly wide: readonly [number, number, number]; readonly ease: Spot; readonly bend: number }

/** 把「手怎麼握」和「哪一把劍」合起來：軸上每一段對到劍圖的哪一段、放大多少。 */
export function hiltOf(grip: Grip, blade: BladeLayout): Hilt {
  // 彎的劍，劍尖不在中心線上：整把轉一點，劍尖才會落在同一個地方、不跑出畫面；握柄則轉回來，留在手裡。
  const lean = Math.atan((blade.tip[1] - blade.axis) * blade.wide[1] / grip.tipT), turn = Math.PI - grip.angle * Math.PI / 180 + lean, dir = [Math.cos(turn), Math.sin(turn)] as const, guard = blade.guard ?? grip.guardT, root = grip.toGuard + guard;
  return {
    at: grip.at, dir,
    // 軸線的消失點：手沿它放大，就是朝鏡頭刺。
    far: [grip.at[0] - dir[0] / grip.persp, grip.at[1] - dir[1] / grip.persp],
    map: [grip.toGuard, grip.toPommel, root, grip.persp],
    slope: [grip.pommelT / (blade.grip[0] - blade.pommel), (grip.toGuard + grip.toPommel) / (blade.grip[1] - blade.grip[0]), guard / (blade.edge - blade.grip[1]), (grip.tipT - root) / (blade.tip[0] - blade.edge)],
    wide: [grip.gripWidth / blade.thick, blade.wide[0], blade.wide[1]],
    ease: blade.ease ?? [blade.edge - 30, blade.edge + 20], bend: grip.bend - Math.tan(lean),
  };
}

/** 劍圖上護手以外（劍身）的一點，現在在定稿圖的哪裡。 */
export function onBlade(hilt: Hilt, blade: BladeLayout, u: number, y: number, push: number): Spot {
  const t = hilt.map[2] + (u - blade.edge) * hilt.slope[3] + push, w = Math.max(.12, 1 - hilt.map[3] * t), side = (y - blade.axis) * hilt.wide[2], [dx, dy] = hilt.dir;
  return [hilt.at[0] + (t * dx + side * dy) / w, hilt.at[1] + (t * dy - side * dx) / w];
}

export const spin = ([x, y]: Spot, [px, py]: Spot, angle: number): Spot => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [px + c * (x - px) - s * (y - py), py + s * (x - px) + c * (y - py)];
};

/** 定稿圖的一點落在畫面哪裡：中心是 0、高度是 1、往上為正。 */
export function onScreen([x, y]: Spot, [cx, cy, tall, roll]: Look): Spot {
  const c = Math.cos(roll), s = Math.sin(roll);
  return [(c * (x - cx) - s * (y - cy)) / tall, -(s * (x - cx) + c * (y - cy)) / tall];
}

// ── 頭髮和布 ──
/** 一個點怎麼飄：擺動的方向和幅度、多快、相位、離根部多遠（0～1）、甩動和揚起多大。 */
export interface Tug { x: number; y: number; speed: number; phase: number; along: number; whip: number; rise: number }

const between = ([ax, ay]: Spot, [bx, by]: Spot, k: number): Spot => [ax + (bx - ax) * k, ay + (by - ay) * k];

/** 附近每一束依遠近加權平均。不能挑最近的一束：換手的地方會把頭髮扯出裂口。 */
export function tugAt(wisps: readonly Wisp[], x: number, y: number): Tug {
  const all: Tug = { x: 0, y: 0, speed: 0, phase: 0, along: 0, whip: 0, rise: 0 };
  let sum = 0;
  for (const { path, wide, swing, whip, speed, lag, phase, power = 1.5 } of wisps) {
    const spans = path.slice(1).map((to, i) => Math.hypot(to[0] - path[i]![0], to[1] - path[i]![1])), total = spans.reduce((a, b) => a + b, 0);
    let best = Infinity, along = 0, done = 0;
    spans.forEach((span, i) => {
      const a = path[i]!, b = path[i + 1]!, k = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / span ** 2), near = between(a, b, k), far = Math.hypot(x - near[0], y - near[1]);
      if (far < best) { best = far; along = (done + k * span) / total; }
      done += span;
    });
    const weight = 1 - smooth(best, wide * .5, wide * 1.05);
    if (weight <= 0) continue;
    // 前後各看一小段算方向，轉折處才不會突然跳。
    const at = (s: number): Spot => { let left = clamp(s) * total, i = 0; while (i < spans.length - 1 && left > spans[i]!) left -= spans[i++]!; return between(path[i]!, path[i + 1]!, left / spans[i]!); };
    const [ax, ay] = at(along - .12), [bx, by] = at(along + .12), long = Math.hypot(bx - ax, by - ay) || 1, grow = along ** power * weight;
    sum += weight;
    all.x -= (by - ay) / long * swing * grow; all.y += (bx - ax) / long * swing * grow; all.whip += whip * grow; all.rise += Math.min(46, whip) * grow;
    all.speed += speed * weight; all.phase += (phase - along * lag) * weight; all.along += along * weight;
  }
  // 幅度在邊緣要慢慢歸零，快慢和相位則是純平均。
  const top = Math.max(1, sum), mean = sum || 1;
  return { x: all.x / top, y: all.y / top, whip: all.whip / top, rise: all.rise / top, speed: all.speed / mean, phase: all.phase / mean, along: all.along / mean };
}
