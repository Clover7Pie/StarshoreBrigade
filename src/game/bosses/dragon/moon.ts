// 白龍各招共用的零件：翅膀的收放、月光的碎片和星屑、晶刺、月光圈、咆哮、換階爆發。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss } from '../moves';
import type { Easing, EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 988, target = -380;
type Layer = EffectSpec['layer'];

/** 每一節翅膀在「舉高一格」和「全收起來」時轉幾度。四片翼膜以腕部為軸，收起來時一片疊一片。 */
const wing: Readonly<Record<string, readonly [up: number, fold: number]>> = { 'arm-a': [-11, 9], 'arm-b': [-9, 9], 'fan-a': [-8, 46], 'fan-b': [-6, 33], 'fan-c': [-4, 19], 'fan-d': [-1, 6], 'far-arm': [-12, 10], 'far-fan': [-12, 24] };
/** 兩隻翅膀一起動：[第幾秒, 舉多高（−1 壓到最低、1 舉到最高）, 收多少（0 張開、1 收起）, 緩動]。遠側和外側晚一點點跟上。 */
export const wings = (list: readonly (readonly [at: number, up: number, fold?: number, easing?: Easing])[]): Keys => Object.fromEntries(Object.entries(wing).map(([part, [lift, shut]], i) => [`${part}.r`, list.map(([at, up, fold = 0, easing], n): Key => [n && n < list.length - 1 ? at + i % 6 * .012 : at, up * lift + fold * shut, easing ?? 'io'])]));

/** 月亮的碎塊和石屑，被掀起來再落下。 */
export const shards = (from: number, at: readonly [number, number], count: number, { dark, ...options }: Toss & { readonly dark?: boolean } = {}) => toss([dark ? 'chunk-dark' : 'chunk', 'shard-a', 'shard-b'], from, at, count, 2900, { seconds: 1.05, size: .5, ...options });
/** 慢慢飄、自己會亮的星屑。編號固定，每次重播都一樣。 */
export const sparks = (from: number, [x, y]: readonly [number, number], count: number, { wide = 500, high = 120, wind = -40, rise = -200, seconds = 1.2, size = .5, seed = 1, layer = 'front', gap = .04 }: { readonly wide?: number; readonly high?: number; readonly wind?: number; readonly rise?: number; readonly seconds?: number; readonly size?: number; readonly seed?: number; readonly layer?: Layer; readonly gap?: number } = {}): EffectSpec[] =>
  Array.from({ length: count }, (_, i): EffectSpec => {
    const n = seed * 23 + i, long = seconds * pick(n + .5, .7, 1), big = size * pick(n + .2, .55, 1.25);
    return { art: 'spark', layer, light: true, at: [x + pick(n, -wide, wide), y + pick(n + .1, -high, high)], from: from + i * gap, seconds: long, fly: [wind * pick(n + .3, .4, 1.4), rise * pick(n + .4, .6, 1.3), 60, pick(n + .6, -60, 60)], ...i % 3 ? { extra: true as const } : {}, keys: { s: [[0, 0], [long * .25, big, 'out'], [long * .55, big * .6], [long * .7, big * .9], [long, 0, 'in']] } };
  });
/** 往一點吸過去的星屑，蓄力用。 */
export const gather = (from: number, on: string, count: number, { far = 380, seconds = .4, gap = .05, size = .45, art = 'spark' }: { readonly far?: number; readonly seconds?: number; readonly gap?: number; readonly size?: number; readonly art?: string } = {}): EffectSpec[] => Array.from({ length: count }, (_, i): EffectSpec => {
  const a = 2.1 + i * 2.4, r = far * (.75 + i % 3 * .2), x = Math.cos(a) * r, y = Math.sin(a) * r * .8;
  return { art, on, layer: 'front', at: [0, 0], from: from + i * gap, seconds, light: true, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, x], [seconds, 0, 'in']], y: [[0, y], [seconds, 0, 'in']], s: [[0, 0], [seconds * .3, size, 'out'], [seconds, size * .25, 'in']], r: [[0, 0], [seconds, 120]] } };
});
/** 從地裡竄出來的月晶：一叢 burst、一根 spire，或貼地捲過去的霜浪 wave。 */
export const spout = (art: 'burst' | 'spire' | 'wave' | 'burst-red' | 'spire-red' | 'wave-red', from: number, x: number, size: number, { seconds = 1, y = floor + 18, tilt = 0, layer = 'back', flip, extra, slide = 0 }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: Layer; readonly flip?: true; readonly extra?: true; readonly slide?: number } = {}): EffectSpec => ({
  art, layer, at: [x, y], from, seconds, light: true, ...flip ? { flip } : {}, ...extra ? { extra } : {},
  keys: { x: [[0, 0], [seconds, slide, 'out']], s: [[0, size * .7], [.12, size, 'out']], r: [[0, tilt * .4], [.14, tilt, 'out']], white: [[0, .7], [.12, 0]], sy: [[0, .05], [.13, 1.14, 'out3'], [.24, 1], [seconds - .24, 1], [seconds, .74, 'in']], sx: [[0, 1.2], [.14, .95, 'out'], [.3, 1]], cut: [[0, 0], [seconds - .34, 0], [seconds, 1, 'lin']] },
});
/** 一團霜霧炸開。 */
export const boom = (from: number, at: readonly [number, number], size: number, { layer = 'front', red, extra }: { readonly layer?: Layer; readonly red?: boolean; readonly extra?: true } = {}): EffectSpec => ({ art: red ? 'blast-red' : 'blast', layer, at, from, seconds: .66, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .3 * size], [.08, 1.12 * size, 'out3'], [.66, 1.34 * size, 'out']], r: [[0, -10], [.66, 8, 'out']], white: [[0, .9], [.06, .3], [.12, 0]], cut: [[0, 0], [.3, 0], [.66, 1, 'lin']] } });
/** 貼著地往外擴的一圈月光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor - 6], from, seconds: .55, flat: .26, light: true, keys: { s: [[0, 1], [.55, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.55, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });
/** 咆哮的聲浪：從嘴邊往隊伍一圈一圈擴過去。 */
export const waves = (from: number, count: number, { gap = .16, size = 1, on = 'mouth', red }: { readonly gap?: number; readonly size?: number; readonly on?: string; readonly red?: boolean } = {}): EffectSpec[] => Array.from({ length: count }, (_, i): EffectSpec => ({ art: red ? 'ring-red' : 'ring', layer: 'front', on, at: [-20, 0], from: from + i * gap, seconds: .6, light: true, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, 0], [.6, -420 * size, 'out']], s: [[0, .25 * size], [.6, 1.9 * size, 'out']], sx: [[0, .7], [.6, .5]], spin: [[0, i * 40], [.6, i * 40 + 50]], a: [[0, .95], [.3, .8], [.6, 0]] } }));
/** 一團白霧往旁邊散。 */
export const puff = (from: number, [x, y]: readonly [number, number], size: number, { seconds = 1, layer = 'back', drift = 0, extra }: { readonly seconds?: number; readonly layer?: Layer; readonly drift?: number; readonly extra?: true } = {}): EffectSpec => ({ art: 'puff', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, drift, 'out']], y: [[0, 0], [seconds, -120 * size, 'out']], s: [[0, .3 * size], [.18, .9 * size, 'out3'], [seconds, 1.2 * size]], r: [[0, -6], [seconds, 10]], a: [[0, .95], [seconds * .4, .85], [seconds, 0]] } });
/** 翅膀掀起的風：一道風往 slide 的方向掃過去，正的往右。 */
export const gust = (from: number, [x, y]: readonly [number, number], size: number, slide: number, { seconds = .6, layer = 'front', tilt = 0, extra }: { readonly seconds?: number; readonly layer?: Layer; readonly tilt?: number; readonly extra?: true } = {}): EffectSpec => ({ art: 'gust', layer, at: [x, y], from, seconds, ...slide > 0 ? { flip: true as const } : {}, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, slide, 'out']], s: [[0, .5 * size], [.14, size, 'out3'], [seconds, 1.12 * size]], sx: [[0, .5], [.16, 1, 'out']], r: [[0, tilt], [seconds, tilt * .6]], a: [[0, .4], [.08, 1], [seconds * .5, .9], [seconds, 0]] } });

/** 張口咆哮：.16 秒內仰頭張翅，之後一直抖到 to。power 1 是登場時示威的幅度。 */
export const howl = (from: number, to: number, power = 1): Keys => {
  const open = from + .16, hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  const shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.floor((to - open - late) / .085) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .5 * i * .085 / (to - open)), i ? 'lin' : 'out3']);
  return {
    'body.x': shake(18 * power, 3 * power), 'body.y': hold(8 * power), 'body.r': hold(3 * power), 'body.sy': hold(1 + .02 * power, 1), 'body.sx': hold(1 - .006 * power, 1), puff: hold(1.6 * power), turn: shake(-.2, .3 * power), nod: hold(-1),
    'neck.r': hold(13 * power), 'head.r': shake(10 * power, 1.4, .02), 'head.x': hold(-4 * power), 'jaw.r': shake(-15, 2.4, .03), 'tail-1.r': shake(-7, 2, .05), 'tail-2.r': shake(-10, 4, .08), glow: shake(1.2 * power, .25),
  };
};
/** 換階爆出來的那一下：背後一圈光、貼地的月光圈、噴出去的碎塊。size 1 是第二階的分量。 */
export const burst = (at: number, size: number, red = false): EffectSpec[] => [
  { art: red ? 'rays-red' : 'rays', layer: 'back', at: [700, 460], from: at, seconds: .6, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.9 * size, 'out3'], [.6, 3.4 * size]], r: [[0, 0], [.6, 16]], a: [[0, 1], [.28, .9], [.6, 0]] } },
  { art: red ? 'ring-red' : 'ring', layer: 'back', at: [700, 480], from: at + .02, seconds: .5, light: true, keys: { s: [[0, .6], [.5, 3.6 * size, 'out3']], spin: [[0, 0], [.5, 40]], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] } },
  ripple(at + .02, 760, size), ...shards(at + .02, [720, 560], 5 + Math.round(size * 3), { layer: 'back', speed: 1350 + 250 * size, size: .4 + .12 * size, spread: 72, seed: 5, seconds: 1.1, wide: 420, dark: red }),
  ...sparks(at + .05, [720, 640], 8 + Math.round(size * 4), { wide: 640, high: 260, rise: -300, seed: 8 }), crack(at + .02, 760, 1.6, 1.3 * size, floor + 10), dust(at + .02, 380, -1, size, floor), dust(at + .02, 1180, 1, size, floor), ...impact(at, [700, 480], 1.1 * size, { layer: 'back', star: false }),
];
/** 收尾：最後幾顆星屑超出動作長度就不放。其他特效超出時照樣報錯，才不會不知不覺少一塊。 */
export const within = (end: number, list: readonly EffectSpec[]): EffectSpec[] => list.filter(({ art, from, seconds }) => art !== 'spark' || from + seconds <= end);
