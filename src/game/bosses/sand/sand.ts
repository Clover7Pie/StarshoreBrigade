// 帝蠍各招共用的零件：尾巴的姿勢、兩隻螯、八隻腳、漩渦、沙柱、沙浪、沙暴、沙爆。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss, walk } from '../moves';
import type { Easing, EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 903, target = -260;
type Layer = EffectSpec['layer'];

// ── 身體 ──

/**
 * 尾巴由根到尖六個關節各轉幾度（最後一個是毒囊）。定稿的尾巴拱得很高，平常會被血條和「下一招」擋住，
 * 所以每個動作都從 `low` 開始、回到 `low`：往左前方伸，毒囊懸在螯的上方。
 */
export const poses = {
  /** 平常。 */ low: [-29, 3, 16, 2, 5, 11],
  /** 往後收，毒囊縮在背上，準備刺出去。 */ cock: [11, 24, -2, -43, -29, 88],
  /** 高高舉在前面。 */ high: [4, 6, 2, 0, -1, 13],
  /** 往後仰。 */ back: [13, 18, -5, -18, -14, 37],
  /** 往前刺到底，幾乎拉直。 */ strike: [-52, 17, 23, 12, 6, -3],
  /** 尾針插進腳前的沙裡。 */ plant: [-30, 3, 16, -3, 0, -8],
  /** 整條豎起來指著天。 */ sky: [18, 31, 7, -9, -10, 32],
  /** 軟下來垂在地上。 */ limp: [-25, -2, 10, 1, -3, 5],
  /** 身體趴平時的 limp，不會插進地裡。 */ flop: [-20, -2, 10, 1, -3, 5],
} as const;
export type Pose = keyof typeof poses | readonly [number, number, number, number, number, number];
const joints = ['tail-1', 'tail-2', 'tail-3', 'tail-4', 'tail-5', 'sting'] as const, of = (pose: Pose) => typeof pose === 'string' ? poses[pose] : pose;
/** 從一個姿勢再多轉幾度。 */
export const bend = (pose: Pose, more: readonly [number, number, number, number, number, number]): Pose => of(pose).map((v, i) => v + more[i]!) as unknown as Pose;
/** 尾巴的動作：每一拍是 [第幾秒, 姿勢, 緩動]。力量從根部傳到尖端，越外面的關節越晚到（一節晚 late 秒），甩起來才像鞭子。 */
export const tail = (beats: readonly (readonly [at: number, pose: Pose, easing?: Easing])[], late = .022): Keys => {
  const end = beats.at(-1)![0];
  return { ...Object.fromEntries(joints.map((id, k) => [`${id}.r`, beats.map(([at, pose, easing], i): Key => {
    const time = i === 0 || i === beats.length - 1 ? at : Math.min(at + late * k, (at + beats[i + 1]![0]) / 2, end - .01 * (beats.length - i));
    return easing ? [time, of(pose)[k]!, easing] : [time, of(pose)[k]!];
  })])), ...drift(end) };
};
/** 旁邊的石板一上一下、沙流來回撲，開頭和結尾都在原位。 */
export const drift = (seconds: number, rounds = Math.max(1, Math.round(seconds / 2.7))): Keys => {
  const wave = (high: number, phase: number, times = rounds, base = 0): Key[] => Array.from({ length: times * 12 + 1 }, (_, i) => [i / (times * 12) * seconds, base + high * (Math.sin(i / 12 * Math.PI * 2 + phase) - Math.sin(phase)), 'lin']);
  return {
    'float-a.y': wave(18, 0), 'float-a.r': wave(5, 1.2), 'gust-a.x': wave(-38, .3), 'gust-a.y': wave(16, 1.6), 'gust-a.r': wave(5, .9), 'gust-a.sx': wave(.08, 2.1, rounds, 1),
    'gust-b.x': wave(42, 1.1), 'gust-b.y': wave(-10, .2), 'gust-b.r': wave(-4, 1.9), 'gust-b.sx': wave(-.08, .4, rounds, 1),
  };
};
/** 接在最前面：這些數值第 0 秒都在原位，後面的段落就不用各自寫開頭。 */
export const still = (...all: readonly Keys[]): Keys => Object.fromEntries(all.flatMap(keys => Object.keys(keys)).map(name => [name, [[0, /\.s[xy]?$/.test(name) || name === 'tide' ? 1 : 0]] as const]));
/** 一隻螯：每一拍是 [第幾秒, 肩, 肘, 腕各轉幾度（正的往上抬）, 咬合（正的合起來，最多 11；負的張開）, 緩動]。 */
export const arm = (side: 'near' | 'far', beats: readonly (readonly [at: number, shoulder: number, elbow: number, wrist: number, bite: number, easing?: Easing])[]): Keys => {
  const names = side === 'near' ? ['near-shoulder', 'near-fore', 'near-claw', 'near-lower'] : ['far-upper', 'far-fore', 'far-claw', 'far-lower'];
  return Object.fromEntries(names.map((id, k) => [`${id}.r`, beats.map((beat): Key => { const value = beat[k + 1] as number, easing = beat[5]; return easing ? [beat[0], value, easing] : [beat[0], value]; })]));
};
/** 八隻腳分兩組輪流踩，前後錯開才像真的在爬。 */
const first = ['near-1', 'far-2', 'near-3', 'far-4'], second = ['far-1', 'near-2', 'far-3', 'near-4'];
/** 走幾步：每一步是 [離地, 落地, 落在離原位多遠, 抬多高]。身體在這段時間一起移過去。 */
export const crawl = (steps: readonly (readonly [from: number, to: number, x: number, high: number])[], end: number): Keys => Object.assign({}, ...[...first, ...second].map((limb, i) => {
  const late = i > 3;
  return walk(limb, steps.map(([from, to, x, high]) => { const long = to - from, start = from + (late ? long * .36 : i * long * .02); return [start, start + long * .58, x, high * (limb.startsWith('far') ? .8 : 1)] as const; }), end);
}));
/** 八隻腳幾乎同時離地撲過去，前面的先落地。before 是撲之前前腳先舉一次。 */
export const pounce = (jumps: readonly (readonly [from: number, to: number, x: number, high: number])[], end: number, before?: readonly [from: number, to: number, high: number]): Keys => Object.assign({}, ...[1, 2, 3, 4].flatMap(n => (['near', 'far'] as const).map((side, k) => walk(`${side}-${n}`, [...before && n === 1 ? [[before[0] + k * .02, before[1], 0, before[2] * (1 + k * .14), before[1] - .16] as const] : [], ...jumps.map(([from, to, x, high]) => { const wait = (n - 1) * .012 + k * .006; return [from + wait, to + wait * .6, x, high * (1 - .08 * n)] as const; })], end))));
/** 前面兩對腳用力踏一下：[離地, 落地, 抬多高]。 */
export const stomp = (steps: readonly (readonly [from: number, to: number, high: number])[], end: number, limbs: readonly string[] = ['near-1', 'far-1', 'near-2']): Keys => Object.assign({}, ...limbs.map((limb, i) => walk(limb, steps.map(([from, to, high]) => [from + i * .02, to + i * .012, 0, high * (1 - i * .2)] as const), end)));

/** 前面兩隻腳離地舉著示威，to 的時候踩回去；每一段是 [離地, 踩回, 抬多高]。身體往上撐的時候都要用，不然腳會被拉長。 */
export const rear = (holds: readonly (readonly [from: number, to: number, high: number])[], end: number, limbs: readonly string[] = ['near-1', 'far-1']): Keys => Object.assign({}, ...limbs.map((limb, i) => walk(limb, holds.map(([from, to, high]) => [from + i * .02, to - .02 + i * .02, 0, high * (1 + i * .14), Math.max(from + .1, to - .16)] as const), end)));

// ── 沙 ──

/** 飛起來的金甲碎片和石片。 */
export const shards = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['shard-a', 'shard-b', 'shard-b'], from, at, count, 2600, { seconds: .95, size: .6, ...options });
/** 一團揚起來的沙。 */
export const puff = (from: number, [x, y]: readonly [number, number], size: number, { seconds = .9, layer = 'back', extra, drift: aside = -40, rise = -80 }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly drift?: number; readonly rise?: number } = {}): EffectSpec => ({ art: 'puff', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, aside, 'out']], y: [[0, 0], [seconds, rise * size, 'out']], s: [[0, .35 * size], [.14, .95 * size, 'out3'], [seconds, 1.2 * size]], r: [[0, -10], [seconds, 14]], cut: [[0, 0], [seconds * .35, 0], [seconds, 1, 'lin']] } });
/** 沙爆：白光閃一下、帶尖刺的沙團撐開，再散成沙霧。 */
export const boom = (from: number, at: readonly [number, number], size: number, { layer = 'front', extra, fade = .75 }: { readonly layer?: Layer; readonly extra?: true; /** 沙霧多久散掉。 */ readonly fade?: number } = {}): EffectSpec[] => [
  { art: 'blast', layer, at, from, seconds: .54, ...extra ? { extra } : {}, keys: { s: [[0, .3 * size], [.07, 1.12 * size, 'out3'], [.54, 1.3 * size, 'out']], r: [[0, -10], [.54, 8, 'out']], white: [[0, .85], [.05, .3], [.12, 0]], cut: [[0, 0], [.24, 0], [.54, 1, 'lin']] } },
  puff(from + .12, [at[0], at[1] - 30 * size], size * 1.1, { layer, seconds: fade, extra: true }),
];
/** 從地上噴出來的沙刺。 */
export const spout = (from: number, x: number, size: number, { seconds = .8, y = floor + 16, tilt = 0, layer = 'back', flip, extra }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: Layer; readonly flip?: true; readonly extra?: true } = {}): EffectSpec => ({
  art: 'spout', layer, at: [x, y], from, seconds, ...flip ? { flip } : {}, ...extra ? { extra } : {},
  keys: { s: [[0, size * .7], [.1, size, 'out']], r: [[0, tilt * .4], [.12, tilt, 'out']], white: [[0, .7], [.1, 0]], sy: [[0, .05], [.11, 1.3, 'out3'], [.24, 1.05], [seconds, .3, 'in']], sx: [[0, 1.1], [.11, .92, 'out'], [seconds, 1.12]], cut: [[0, 0], [seconds * .55, 0], [seconds, 1, 'lin']] },
});
/** 往前捲過去的沙浪。 */
export const surge = (from: number, x: number, size: number, slide: number, { seconds = .7, y = floor + 20, layer = 'back', extra, flip }: { readonly seconds?: number; readonly y?: number; readonly layer?: Layer; readonly extra?: true; readonly flip?: true } = {}): EffectSpec => ({
  art: 'wave', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, ...flip ? { flip } : {},
  keys: { x: [[0, 0], [seconds, slide, 'io']], s: [[0, size]], sy: [[0, .06], [seconds * .3, 1.08, 'out3'], [seconds * .7, 1], [seconds, .25, 'in']], lean: [[0, 0], [seconds, slide * .16]], cut: [[0, 0], [seconds * .68, 0], [seconds, 1, 'lin']] },
});
/** 平躺在地上的流沙漩渦：轉得越來越快，到點往中間收。寫兩次分前後兩半，隊伍才像站在裡面。 */
export const vortex = (from: number, x: number, size: number, seconds: number, { turns = 1.6, y = floor + 6, layer = 'back', extra }: { readonly turns?: number; readonly y?: number; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({
  art: 'vortex', layer, at: [x, y], from, seconds, flat: .27, ...extra ? { extra } : {},
  keys: { s: [[0, size * .08], [.3, size * .9, 'out3'], [seconds - .16, size], [seconds, size * 1.1]], spin: [[0, 0], [seconds, -360 * turns, 'in']], white: [[0, .5], [.14, 0]], cut: [[0, 0], [seconds - .3, 0], [seconds, 1, 'lin']] },
});
/** 沙龍捲：從地上拉長起來，左右扭著往旁邊走。 */
export const twister = (from: number, x: number, size: number, seconds: number, slide = 0, { y = floor + 12, layer = 'back', extra, flip }: { readonly y?: number; readonly layer?: Layer; readonly extra?: true; readonly flip?: true } = {}): EffectSpec => {
  const beats = Math.max(3, Math.round(seconds / .09));
  return { art: 'twister', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, ...flip ? { flip } : {}, keys: {
    x: [[0, 0], [seconds, slide, 'io']], s: [[0, size * .8], [.2, size, 'out']], sy: [[0, .05], [.2, 1.12, 'out3'], [seconds - .18, 1], [seconds, .7, 'in']],
    sx: Array.from({ length: beats + 1 }, (_, i): Key => [i / beats * seconds, i % 2 ? .84 : 1.06, 'lin']), lean: Array.from({ length: beats + 1 }, (_, i): Key => [i / beats * seconds, (i % 4 < 2 ? 34 : -34) * size, 'io']),
    white: [[0, .5], [.12, 0]], cut: [[0, 0], [seconds - .22, 0], [seconds, 1, 'lin']],
  } };
};
/** 一陣沙暴：從 at 掃到 by 那麼遠，先拉長再散掉。圖的尖端朝左。 */
export const gust = (from: number, at: readonly [number, number], [dx, dy]: readonly [number, number], size: number, { seconds = .62, layer = 'front', extra, tilt = 0, flip }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly tilt?: number; readonly flip?: true } = {}): EffectSpec => ({ art: 'gust', layer, at, from, seconds, ...extra ? { extra } : {}, ...flip ? { flip } : {}, keys: { x: [[0, 0], [seconds, dx, 'out']], y: [[0, 0], [seconds, dy, 'out']], s: [[0, size * .6], [seconds * .3, size, 'out']], sx: [[0, .5], [seconds * .4, 1.15, 'out'], [seconds, 1.35]], sy: [[0, .7], [seconds * .3, 1], [seconds, .7]], r: [[0, tilt - 4], [seconds, tilt + 4]], cut: [[0, .4], [seconds * .16, 0], [seconds * .5, 0], [seconds, 1, 'lin']] } });
/** 尾針刺出去的一道光，尖端朝著飛的方向。 */
export const lance = (from: number, [x, y]: readonly [number, number], [tx, ty]: readonly [number, number], size = 1, { seconds = .26, layer = 'front', extra }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({ art: 'sting', layer, at: [(x + tx) / 2, (y + ty) / 2], from, seconds, light: true, ...extra ? { extra } : {}, keys: { s: [[0, size]], sx: [[0, .2], [.05, Math.hypot(tx - x, ty - y) / 560 / size, 'out3'], [seconds, Math.hypot(tx - x, ty - y) / 520 / size]], sy: [[0, 2.2], [.08, 1.7], [seconds, .1, 'in']], r: [[0, Math.atan2(ty - y, tx - x) * 180 / Math.PI]], white: [[0, .8], [.08, .1]] } });
/** 螯夾過去的兩道弧光。 */
export const slash = (from: number, at: readonly [number, number], size: number, { tilt = 0, flip, layer = 'front', extra }: { readonly tilt?: number; readonly flip?: true; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => ({ art: 'slash', layer, at, from, seconds: .3, light: true, ...flip ? { flip } : {}, ...extra ? { extra } : {}, keys: { s: [[0, size * .7], [.07, size * 1.1, 'out3'], [.3, size * 1.2]], r: [[0, tilt + 16], [.08, tilt, 'out3'], [.3, tilt - 5]], sy: [[0, .5], [.07, 1.1], [.3, .5]], white: [[0, 1], [.1, .2]], cut: [[0, 0], [.12, 0], [.3, 1, 'lin']] } });
/** 貼著地往外擴的一圈光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor], from, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });
/** 沙往一個點吸過去：從四周繞著飛進來。 */
export const gather = (from: number, on: string, count: number, far = 460, seconds = .42): EffectSpec[] => Array.from({ length: count }, (_, i): EffectSpec => { const a = i * 2.4, long = far * (1 + i % 3 * .22), x = Math.cos(a) * long, y = Math.sin(a) * long * .62; return { art: i % 3 ? 'shard-b' : 'puff', on, layer: i % 2 ? 'front' : 'back', at: [0, 0], from: from + i * .05, seconds, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, x], [seconds, 0, 'in']], y: [[0, y], [seconds, 0, 'in']], s: [[0, .1], [.12, i % 3 ? .55 : .34, 'out'], [seconds, .06, 'in']], r: [[0, 0], [seconds, 240]] } }; });
/** 背後升起的金色日輪，一邊轉一邊變大，到點碎開。 */
export const sunwheel = (from: number, [x, y]: readonly [number, number], size: number, seconds: number, { layer = 'back', on }: { readonly layer?: Layer; readonly on?: string } = {}): EffectSpec => ({ art: 'sun', layer, at: [x, y], from, seconds, ...on ? { on } : {}, keys: { s: [[0, size * .15], [seconds * .26, size * 1.1, 'out3'], [seconds * .36, size], [seconds, size * 1.04]], r: [[0, -160], [seconds * .34, 0, 'out3'], [seconds, 46]], white: [[0, 1], [seconds * .2, 0], [seconds * .88, 0], [seconds, 1]], cut: [[0, 0], [seconds - .08, 0], [seconds, .8, 'lin']] } });

/** 換階時身上的力量爆出來：背後一圈光、貼著地的衝擊波、噴起來的沙、往外捲的沙暴。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [860, 470], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.7 * size, 'out3'], [.55, 3.1 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [860, 480], 1.3 * size, { layer: 'back' }), ripple(at + .02, 940, size), vortex(at + .02, 940, 3.2 * size, 1.1, { turns: .9 }),
  spout(at + .03, 380, .95 * size, { tilt: -9 }), spout(at + .05, 1500, 1 * size, { tilt: 9, flip: true }), gust(at + .03, [420, 460], [-620, -70], .72 * size, { seconds: .7, tilt: 4 }), gust(at + .05, [1360, 420], [560, -90], .74 * size, { seconds: .75, tilt: -6, layer: 'back', flip: true }),
  ...shards(at + .02, [860, 470], 7 + Math.round(size * 5), { layer: 'back', speed: 1300 + 250 * size, size: .6 + .2 * size, spread: 74, seed: 5, seconds: 1.1, wide: 380 }),
  crack(at + .02, 900, 1.6, 1.4 * size, floor + 12), dust(at + .02, 420, -1, 1.1 * size, floor), dust(at + .02, 1480, 1, 1.1 * size, floor),
];
/** 舉起雙螯示威、大顎張開顫動到 to。power 1 是登場時的幅度。尾巴另外寫。 */
export const roar = (from: number, to: number, power = 1): Keys => {
  const open = from + .14, count = Math.floor((to - open) / .085), shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.max(1, Math.floor((to - open - late) / .085)) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .6 * i / (count + 1)), i ? 'lin' : 'out3']);
  const hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  return {
    'body.x': shake(20 * power, 3 * power), 'body.y': hold(-5 * power), 'body.r': hold(2.6 * power), puff: hold(1.6 * power), turn: shake(-.2, .3 * power), nod: hold(-1), 'head.r': shake(8 * power, 1.1, .02), 'head.x': hold(-4 * power),
    'fang-a.r': shake(20, 6), 'fang-b.r': shake(-20, 6), 'near-shoulder.r': hold(26 * power), 'near-fore.r': hold(-10 * power), 'near-claw.r': shake(24 * power, 1.6), 'near-lower.r': hold(-15), 'far-upper.r': hold(18 * power), 'far-fore.r': hold(8 * power), 'far-claw.r': shake(22 * power, 1.6, .02), 'far-lower.r': hold(-14), glow: shake(1.2 * power, .3),
  };
};
export { pick };
