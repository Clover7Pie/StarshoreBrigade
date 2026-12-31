// 蛛后各招共用的零件：肚子和頭的姿勢、八隻腳、魔眼看哪裡，還有各種絲。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss, walk } from '../moves';
import type { Easing, EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 990, target = -310;
type Layer = EffectSpec['layer'];
type Spot = readonly [number, number];

// ── 身體 ──

/** 絲球一上一下、慢慢轉，開頭和結尾都在原位。每個動作都要寫。 */
export const drift = (seconds: number, rounds = Math.max(1, Math.round(seconds / 2.7))): Keys => {
  const wave = (high: number, phase: number): Key[] => Array.from({ length: rounds * 12 + 1 }, (_, i) => [i / (rounds * 12) * seconds, high * (Math.sin(i / 12 * Math.PI * 2 + phase) - Math.sin(phase)), 'lin']);
  return { 'float-a.y': wave(20, 0), 'float-a.x': wave(9, 1.1), 'float-a.r': wave(9, .6) };
};
/** 接在最前面：這些數值第 0 秒都在原位，後面的段落就不用各自寫開頭。 */
export const still = (...all: readonly Keys[]): Keys => Object.fromEntries(all.flatMap(keys => Object.keys(keys)).map(name => [name, [[0, /\.s[xy]?$/.test(name) || name === 'tide' ? 1 : 0]] as const]));
/** 前後兩半的姿勢：每一拍是 [第幾秒, 頸子轉幾度（正的抬頭）, 頭再轉幾度, 肚子抬幾度（正的翹起來）, 緩動]。頭比頸子、肚子比身體晚一點點到，才有重量。 */
export const pose = (beats: readonly (readonly [at: number, neck: number, head: number, belly: number, easing?: Easing])[]): Keys => {
  const line = (pick: (beat: (typeof beats)[number]) => number, late: number): Key[] => beats.map((beat, i) => { const time = i === 0 || i === beats.length - 1 ? beat[0] : Math.min(beat[0] + late, (beat[0] + beats[i + 1]![0]) / 2); return beat[4] ? [time, pick(beat), beat[4]] : [time, pick(beat)]; });
  return { 'waist.r': line(b => b[1], 0), 'head.r': line(b => b[2], .03), 'abdomen.r': line(b => -b[3], .05) };
};
/** 兩根牙一起開合：正的張開。 */
export const bite = (beats: readonly (readonly [at: number, open: number, easing?: Easing])[]): Keys => ({ 'fang-a.r': beats.map(([at, v, e]): Key => e ? [at, v, e] : [at, v]), 'fang-b.r': beats.map(([at, v, e]): Key => e ? [at, -v, e] : [at, -v]) });
/** 魔眼的瞳孔看哪裡：往左最多 −95、往右最多 95。 */
export const look = (beats: readonly (readonly [at: number, x: number, easing?: Easing])[]): Keys => ({ 'pupil.x': beats.map(([at, v, e]): Key => e ? [at, v, e] : [at, v]) });
/** 三顆眼睛張多大，1 是平常。 */
export const eyes = (beats: readonly Key[]): Keys => ({ 'eye-far.sy': beats, 'eye-near.sy': beats, 'orb.sy': beats });

/** 八隻腳分兩組輪流踩，前後錯開才像真的在爬。 */
const first = ['near-1', 'far-2', 'near-3', 'far-4'], second = ['far-1', 'near-2', 'far-3', 'near-4'];
/** 走幾步：每一步是 [離地, 落地, 落在離原位多遠, 抬多高]。身體在這段時間一起移過去。 */
export const crawl = (steps: readonly (readonly [from: number, to: number, x: number, high: number])[], end: number): Keys => Object.assign({}, ...[...first, ...second].map((limb, i) => {
  const late = i > 3;
  return walk(limb, steps.map(([from, to, x, high]) => { const long = to - from, start = from + (late ? long * .36 : 0) + i % 4 * long * .025; return [start, start + long * .54, x, high * (limb.startsWith('far') ? .8 : 1)] as const; }), end);
}));
/** 八隻腳幾乎同時離地撲過去，前面的先落地。before 是撲之前前腳先舉一次。 */
export const pounce = (jumps: readonly (readonly [from: number, to: number, x: number, high: number])[], end: number, before?: readonly [from: number, to: number, high: number]): Keys => Object.assign({}, ...[1, 2, 3, 4].flatMap(n => (['near', 'far'] as const).map((side, k) => walk(`${side}-${n}`, [
  ...before && n === 1 ? [[before[0] + k * .02, before[1], 0, before[2] * (1 + k * .14), before[1] - .16] as const] : [],
  ...jumps.map(([from, to, x, high]) => [from + (n - 1) * .012 + k * .006, to + (n - 1) * .012 + k * .006, x, high * (1 - (n - 1) * .1)] as const),
], end))));
/** 前面幾隻腳用力踏一下：[離地, 落地, 抬多高]。 */
export const stomp = (steps: readonly (readonly [from: number, to: number, high: number])[], end: number, limbs: readonly string[] = ['near-1', 'far-1', 'near-2']): Keys => Object.assign({}, ...limbs.map((limb, i) => walk(limb, steps.map(([from, to, high]) => [from + i * .02, to + i * .012, 0, high * (1 - i * .16)] as const), end)));
/** 前面的腳離地舉著，to 的時候踩回去；每一段是 [離地, 踩回, 抬多高, 往前伸多遠]。身體往上撐的時候都要用，不然腳會被拉長。 */
export const rear = (holds: readonly (readonly [from: number, to: number, high: number])[], end: number, limbs: readonly string[] = ['near-1', 'far-1']): Keys => Object.assign({}, ...limbs.map((limb, i) => walk(limb, holds.map(([from, to, high]) => [from + i * .02, to - .02 + i * .02, 0, high * (1 - i * .12), Math.max(from + .1, to - .16)] as const), end)));
/** 一隻腳離地在空中比劃：每一點是 [第幾秒, 往右, 往下, 緩動]，頭尾都踩在原位。 */
export const wave = (limb: string, from: number, to: number, points: readonly (readonly [at: number, x: number, y: number, easing?: Easing])[], end: number): Keys => ({
  [`${limb}.x`]: [[0, 0], [from, 0, 'lin'], ...points.map(([at, x, , e]): Key => e ? [at, x, e] : [at, x]), [to - .03, 0, 'io'], ...to < end ? [[end, 0] as const] : []],
  [`${limb}.y`]: [[0, 0], [from - .01, 0, 'lin'], ...points.map(([at, , y, e]): Key => e ? [at, y, e] : [at, y]), [to - .03, -20, 'in'], [to, 0, 'in'], ...to < end ? [[end, 0] as const] : []],
});

// ── 絲 ──

/** 飛起來的甲殼碎片。 */
export const shards = (from: number, at: Spot, count: number, options: Toss = {}) => toss(['shard-a', 'shard-b', 'shard-b'], from, at, count, 2600, { seconds: .95, size: .6, ...options });
/** 一團絲絮。 */
export const puff = (from: number, [x, y]: Spot, size: number, { seconds = .9, layer = 'back', extra, drift: aside = -40, rise = -70 }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly drift?: number; readonly rise?: number } = {}): EffectSpec => ({ art: 'puff', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, aside, 'out']], y: [[0, 0], [seconds, rise, 'out']], s: [[0, .25 * size], [.14, .8 * size, 'out3'], [seconds, 1.05 * size]], r: [[0, -12], [seconds, 16]], cut: [[0, 0], [seconds * .3, 0], [seconds, 1, 'lin']] } });
/** 從 at 射到 to 的一束絲：咻地拉長，貼上去以後繃緊，最後斷掉散開。seconds 是整條留多久。 */
export const strand = (from: number, [x, y]: Spot, [tx, ty]: Spot, thick = 1, { seconds = .6, layer = 'front', shoot = .09, extra }: { readonly seconds?: number; readonly layer?: Layer; readonly shoot?: number; readonly extra?: true } = {}): EffectSpec => {
  const dx = tx - x, dy = ty - y, long = Math.hypot(dx, dy) / 900, angle = Math.atan2(-dy, -dx) * 180 / Math.PI, half: readonly [number, number] = [dx / 2, dy / 2];
  return { art: 'strand', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: {
    x: [[0, 0], [shoot, half[0], 'out']], y: [[0, 0], [shoot, half[1], 'out']], r: [[0, angle]], sx: [[0, long * .08], [shoot, long * 1.04, 'out'], [seconds, long]],
    sy: [[0, 1.5 * thick], [shoot, 1.05 * thick, 'out'], [shoot + .06, .7 * thick], [shoot + .12, .85 * thick], [seconds, .4 * thick, 'in']], white: [[0, .9], [shoot + .04, 0]], cut: [[0, 0], [seconds * .62, 0], [seconds, 1, 'lin']],
  } };
};
/** 絲花炸開。 */
export const splat = (from: number, at: Spot, size: number, { layer = 'front', extra, seconds = .56, turn = 0 }: { readonly layer?: Layer; readonly extra?: true; readonly seconds?: number; readonly turn?: number } = {}): EffectSpec => ({ art: 'splat', layer, at, from, seconds, ...extra ? { extra } : {}, keys: { s: [[0, .25 * size], [.07, 1.15 * size, 'out3'], [.14, size], [seconds, 1.12 * size]], r: [[0, turn - 16], [seconds, turn + 6, 'out']], white: [[0, 1], [.05, .4], [.13, 0]], cut: [[0, 0], [seconds * .5, 0], [seconds, 1, 'lin']] } });
/** 一張網飛過去、張開，到 lands 罩下來壓扁，再多留 stay 秒。 */
export const net = (from: number, [x, y]: Spot, [tx, ty]: Spot, lands: number, size: number, stay = .7, { layer = 'front', high = 260, spin = 200 }: { readonly layer?: Layer; readonly high?: number; readonly spin?: number } = {}): EffectSpec => {
  const fly = lands - from, all = fly + stay;
  return { art: 'net', layer, at: [x, y], from, seconds: all, keys: {
    x: [[0, 0], [fly * .7, (tx - x) * .86, 'out'], [fly, tx - x, 'in']], y: [[0, 0], [fly * .55, Math.min(0, ty - y) * .7 - high, 'out'], [fly * .74, Math.min(0, ty - y) * .7 - high * .96], [fly, ty - y, 'in3'], [fly + .08, ty - y - 16, 'out'], [all, ty - y + 26]],
    s: [[0, .12 * size], [fly * .3, .4 * size], [fly * .72, 1.04 * size, 'out3'], [fly, size]], sy: [[0, 1], [fly * .74, .86], [fly, .62, 'in'], [fly + .08, .74, 'out'], [all, .6]], sx: [[0, 1], [fly * .74, 1.02], [fly, 1.18, 'in'], [fly + .1, 1.08, 'out'], [all, 1.04]],
    spin: [[0, 0], [fly * .74, spin, 'out'], [all, spin]], white: [[0, .6], [fly * .3, 0], [fly - .01, 0], [fly + .01, .7], [fly + .12, 0]], cut: [[0, 0], [fly + stay * .5, 0], [all, 1, 'lin']],
  } };
};
/** 一圈一圈捲上去的絲環，到 tight 猛然收緊再彈開。寫兩半，隊伍才像站在裡面。 */
export const coil = (from: number, [x, y]: Spot, size: number, tight: number, { rise = 0, extra, turn = 1 }: { readonly rise?: number; readonly extra?: true; readonly turn?: 1 | -1 } = {}): EffectSpec[] => {
  const long = tight - from, all = long + .42;
  return (['far', 'near'] as const).map((half): EffectSpec => ({ art: 'coil', layer: half === 'far' ? 'back' : 'front', half, at: [x, y], from, seconds: all, ...extra ? { extra } : {}, keys: {
    y: [[0, rise * .5 + 60], [Math.min(.24, long * .5), 0, 'out3'], [long, 0], [all, rise]], s: [[0, 2.1 * size], [Math.min(.24, long * .5), 1.35 * size, 'out3'], [long - .05, 1.42 * size], [long, .86 * size, 'in3'], [all, 1.2 * size, 'out']], sx: [[0, 1], [long * .5, 1.03], [long, .92, 'in']],
    r: [[0, -7 * turn], [long, 5 * turn], [all, 0]], white: [[0, .7], [.12, 0], [long - .02, 0], [long + .01, .9], [long + .14, 0]], cut: [[0, 0], [long + .1, 0], [all, 1, 'lin']],
  } }));
};
/** 從洞頂垂下來的一排絲，唰地掉到 y，彈一下再收上去。上半截另外接一段直的，頂端才會一直伸到畫面外。 */
export const curtain = (from: number, x: number, y: number, size: number, { seconds = .9, layer = 'back', extra, flip, down = .16 }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly flip?: true; readonly down?: number } = {}): EffectSpec[] => {
  const drop: readonly Key[] = [[0, -1100], [down, 0, 'in'], [down + .08, -46, 'out'], [down + .22, 0], [down + .36, -16], [seconds - .2, 0], [seconds, -700, 'in']], more = { layer, from, seconds, ...extra ? { extra } : {}, ...flip ? { flip } : {} };
  return [{ art: 'fall', at: [x, y], ...more, keys: { y: drop, s: [[0, size]], white: [[0, .6], [down, .3], [down + .12, 0]] } }, { art: 'cord', at: [x, y + 26 * size], ...more, keys: { y: drop, s: [[0, size]], sy: [[0, 18]], white: [[0, .6], [down, .3], [down + .12, 0]] } }];
};
/** 從地上翻起來的一圈絲。 */
export const spout = (from: number, x: number, size: number, { seconds = .8, y = floor + 16, tilt = 0, layer = 'back', flip, extra }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: Layer; readonly flip?: true; readonly extra?: true } = {}): EffectSpec => ({
  art: 'spout', layer, at: [x, y], from, seconds, ...flip ? { flip } : {}, ...extra ? { extra } : {},
  keys: { s: [[0, size * .7], [.1, size, 'out']], r: [[0, tilt * .4], [.12, tilt, 'out']], white: [[0, .7], [.1, 0]], sy: [[0, .05], [.11, 1.25, 'out3'], [.24, 1.02], [seconds, .4, 'in']], sx: [[0, 1.1], [.11, .92, 'out'], [seconds, 1.12]], cut: [[0, 0], [seconds * .55, 0], [seconds, 1, 'lin']] },
});
/** 三道絲劃過去的痕跡。 */
export const slash = (from: number, at: Spot, size: number, { tilt = 0, flip, layer = 'front', extra }: { readonly tilt?: number; readonly flip?: true; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({ art: 'slash', layer, at, from, seconds: .3, light: true, ...flip ? { flip } : {}, ...extra ? { extra } : {}, keys: { s: [[0, size * .7], [.07, size * 1.1, 'out3'], [.3, size * 1.2]], r: [[0, tilt - 12], [.3, tilt + 8, 'out']], white: [[0, 1], [.1, 0]], cut: [[0, 0], [.12, 0], [.3, 1, 'lin']] } });
/** 地上鋪開的一張大網，從中間往外長。 */
export const weave = (from: number, x: number, size: number, seconds: number, { layer = 'back', y = floor - 36, extra }: { readonly layer?: Layer; readonly y?: number; readonly extra?: true } = {}): EffectSpec => ({ art: 'floor', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { s: [[0, .1 * size], [.22, 1.06 * size, 'out3'], [.34, size], [seconds, 1.03 * size]], sy: [[0, .7]], white: [[0, 1], [.2, .2], [.34, 0]], cut: [[0, 0], [seconds * .68, 0], [seconds, 1, 'lin']] } });
/** 背後展開的圓網，一邊轉一邊張大。 */
export const wheel = (from: number, at: Spot, size: number, seconds: number, { layer = 'back', on, turn = 40, extra }: { readonly layer?: Layer; readonly on?: string; readonly turn?: number; readonly extra?: true } = {}): EffectSpec => ({ art: 'web', layer, at, from, seconds, ...on ? { on } : {}, ...extra ? { extra } : {}, keys: { s: [[0, .1 * size], [.2, 1.08 * size, 'out3'], [.32, size], [seconds, 1.05 * size]], r: [[0, -turn], [seconds, turn * .5, 'out']], white: [[0, 1], [.2, .2], [.32, 0]], cut: [[0, 0], [seconds * .66, 0], [seconds, 1, 'lin']] } });
/** 貼著地往外擴的一圈光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor - 20], from, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: Spot, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });
/** 絲從四周往一個點收過去。 */
export const gather = (from: number, on: string, count: number, far = 460, seconds = .42): EffectSpec[] => Array.from({ length: count }, (_, i): EffectSpec => {
  const a = i * 2.4 + .4, long = far * (1 + i % 3 * .22), x = Math.cos(a) * long, y = Math.sin(a) * long * .62;
  return { art: i % 3 ? 'strand' : 'ball', on, layer: i % 2 ? 'front' : 'back', at: [0, 0], from: from + i * .05, seconds, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, x], [seconds, 0, 'in']], y: [[0, y], [seconds, 0, 'in']], s: [[0, i % 3 ? .16 : .3], [seconds, .1]], r: [[0, Math.atan2(y, x) * 180 / Math.PI]], a: [[0, 0], [.08, 1], [seconds, 1]], white: [[0, .6]] } };
});

/** 換階時身上的力量爆出來：背後一圈光、貼著地的衝擊波、翻起來的絲、射向四周的絲束。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [900, 480], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.9 * size, 'out3'], [.55, 3.3 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [900, 500], 1.3 * size, { layer: 'back' }), ripple(at + .02, 790, size), spout(at + .03, 240, .9 * size, { tilt: -9 }), spout(at + .05, 1420, .95 * size, { tilt: 9, flip: true }),
  ...([[-560, -90], [-430, -420], [1960, 60], [1850, -330], [560, -560], [1320, -600]] as const).map(([x, y], i) => strand(at + .02 + i * .014, [860 + (x - 860) * .22, 480 + (y - 480) * .22], [860 + (x - 860) * (.72 + .12 * size), 480 + (y - 480) * (.72 + .12 * size)], .62 * size, { layer: 'back', seconds: .62, ...i > 3 ? { extra: true as const } : {} })),
  ...shards(at + .02, [860, 520], 6 + Math.round(size * 5), { layer: 'back', speed: 1300 + 250 * size, size: .5 + .2 * size, spread: 74, seed: 5, seconds: 1.1, wide: 380 }),
  crack(at + .02, 780, 1.6, 1.3 * size, floor + 6), dust(at + .02, 240, -1, 1.1 * size, floor), dust(at + .02, 1440, 1, 1.1 * size, floor),
];
/** 撐起來示威、張開牙顫動到 to。power 1 是登場時的幅度。 */
export const roar = (from: number, to: number, power = 1): Keys => {
  const open = from + .14, count = Math.floor((to - open) / .085), shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.max(1, Math.floor((to - open - late) / .085)) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .6 * i / (count + 1)), i ? 'lin' : 'out3']);
  const hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  return {
    'body.x': shake(16 * power, 3 * power), 'body.y': hold(-14 * power), 'body.r': hold(3 * power), puff: hold(1.4 * power), turn: shake(-.2, .3 * power), nod: hold(-1), 'waist.r': hold(6 * power), 'head.r': shake(8 * power, 1.1, .02), 'head.x': hold(-4 * power), 'abdomen.r': hold(-5 * power),
    'fang-a.r': shake(20, 6), 'fang-b.r': shake(-20, 6), glow: shake(1.2 * power, .3), ...look([[open, -46, 'out3'], [to, -40]]),
  };
};
export { pick };
