// 炎蜥各招共用的零件：熔岩彈、噴泉、火焰、爆炸、黑煙、火星、咆哮、換階爆發。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss } from '../moves';
import type { EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 904, target = -260;
type Layer = EffectSpec['layer'];

/** 被掀起來的黑岩塊。 */
export const rocks = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['rock-a', 'rock-b'], from, at, count, 2900, { seconds: 1.05, size: .5, ...options });
/** 噴出來的熔岩滴，自己會亮；火和煙都是縮小或淡掉，不用 cut，那個破開的白邊像水花。 */
export const drops = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(['drop', 'spit', 'drop'], from, at, count, 2600, { seconds: .9, size: .4, ...options }).map((one): EffectSpec => { const { cut, s, ...keys } = one.keys!; return { ...one, light: true, keys: { ...keys, s: [...s!, [one.seconds * .55, s!.at(-1)![1]], [one.seconds, 0, 'in']] } }; });

/** 熔岩彈：從一點飛到另一點，頭永遠朝著飛的方向。gravity 越大弧線越高。 */
export const shot = (from: number, seconds: number, [x, y]: readonly [number, number], [tx, ty]: readonly [number, number], size: number, { gravity = 2400, layer = 'front', extra }: { readonly gravity?: number; readonly layer?: Layer; readonly extra?: true } = {}): EffectSpec => {
  const vx = (tx - x) / seconds, vy = (ty - y) / seconds - gravity * seconds / 2;
  // 圖上的石頭朝左下 20 度
  const heading = (t: number) => (Math.atan2(vy + gravity * t, vx) * 180 / Math.PI + 360) % 360 - 160;
  return { art: 'bomb', layer, at: [x, y], from, seconds, light: true, fly: [vx, vy, gravity, 0], ...extra ? { extra } : {}, keys: { s: [[0, size * .4], [Math.min(.1, seconds / 3), size, 'out']], r: Array.from({ length: 9 }, (_, i): Key => [seconds * i / 8, heading(seconds * i / 8), 'lin']) } };
};

/** 從地裡衝出來再落回去的東西：噴泉 geyser、火焰 splash、火浪 wave、黑岩刃 blade。 */
export const spout = (art: 'geyser' | 'splash' | 'wave' | 'blade', from: number, x: number, size: number, { seconds = .9, y = floor + 20, tilt = 0, layer = 'back', flip, extra, slide = 0 }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: Layer; readonly flip?: true; readonly extra?: true; readonly slide?: number } = {}): EffectSpec => {
  const sway = Array.from({ length: Math.max(0, Math.floor((seconds - .5) / .12)) }, (_, i): Key => [.24 + i * .12, i % 2 ? 1.05 : .95]);
  return {
    art, layer, at: [x, y], from, seconds, ...art === 'blade' ? {} : { light: true as const }, ...flip ? { flip } : {}, ...extra ? { extra } : {},
    keys: {
      x: [[0, 0], [seconds, slide, 'out']], s: [[0, size * .7], [.12, size, 'out']], r: [[0, tilt * .4], [.14, tilt, 'out']], white: [[0, .5], [.09, 0]],
      sy: [[0, .05], [.13, 1.16, 'out3'], ...art === 'blade' ? [[.24, 1] as const] : sway, [seconds - .24, 1], [seconds, art === 'blade' ? .7 : .35, 'in']],
      sx: [[0, 1.2], [.14, .94, 'out'], [.3, 1], [seconds - .24, 1], [seconds, .82, 'in']], ...art === 'blade' ? { cut: [[0, 0], [seconds - .34, 0], [seconds, 1, 'lin']] as Key[] } : { a: [[0, 1], [seconds - .16, 1], [seconds, 0, 'lin']] as Key[] },
    },
  };
};
/** 地上的一灘熔岩：攤開、亮著，最後冷掉。 */
export const pool = (from: number, x: number, size: number, seconds: number, y = floor + 14): EffectSpec => ({ art: 'puddle', layer: 'back', at: [x, y], from, seconds, light: true, keys: { s: [[0, size * .25], [.22, size, 'out3'], [seconds, size * 1.06]], sy: [[0, .8]], white: [[0, .5], [.12, 0]], a: [[0, 1], [seconds - .5, 1], [seconds, 0]] } });
/** 往上滾的黑煙。 */
export const smoke = (from: number, [x, y]: readonly [number, number], size: number, { seconds = 1.2, layer = 'back', extra, drift = 60 }: { readonly seconds?: number; readonly layer?: Layer; readonly extra?: true; readonly drift?: number } = {}): EffectSpec => ({ art: 'smoke', layer, at: [x, y], from, seconds, ...extra ? { extra } : {}, keys: { x: [[0, 0], [seconds, drift]], y: [[0, 0], [seconds, -200 * size, 'out']], s: [[0, .35 * size], [.2, .9 * size, 'out3'], [seconds, 1.25 * size]], r: [[0, -6], [seconds, 10]], a: [[0, .95], [seconds * .45, .9], [seconds, 0]] } });
/** 一團爆炸：白光閃一下、火球撐開，散成黑煙。 */
export const boom = (from: number, at: readonly [number, number], size: number, { layer = 'front', extra, fade = .9 }: { readonly layer?: Layer; readonly extra?: true; /** 黑煙多久散掉。 */ readonly fade?: number } = {}): EffectSpec[] => [
  { art: 'blast', layer, at, from, seconds: .62, light: true, ...extra ? { extra } : {}, keys: { s: [[0, .3 * size], [.08, 1.12 * size, 'out3'], [.62, 1.32 * size, 'out']], r: [[0, -8], [.62, 6, 'out']], white: [[0, .8], [.05, .25], [.11, 0]], a: [[0, 1], [.32, 1], [.62, 0]] } },
  smoke(from + .16, [at[0], at[1] - 60 * size], size, { layer, seconds: fade, extra: true }),
];
/** 往上飄的火星：從一片範圍裡冒出來，越飄越小。編號固定，每次重播都一樣。 */
export const embers = (from: number, [x, y]: readonly [number, number], count: number, { wide = 500, high = 120, wind = -120, rise = -520, seconds = 1.1, size = .24, seed = 1, layer = 'front', gap = .04 }: { readonly wide?: number; readonly high?: number; readonly wind?: number; readonly rise?: number; readonly seconds?: number; readonly size?: number; readonly seed?: number; readonly layer?: Layer; readonly gap?: number } = {}): EffectSpec[] =>
  Array.from({ length: count }, (_, i): EffectSpec => {
    const n = seed * 23 + i, long = seconds * pick(n + .5, .7, 1), big = size * pick(n + .2, .7, 1.3);
    return { art: 'drop', layer, light: true, at: [x + pick(n, -wide, wide), y + pick(n + .1, -high, high)], from: from + i * gap, seconds: long, fly: [wind * pick(n + .3, .4, 1.4), rise * pick(n + .4, .6, 1.3), 120, pick(n + .6, -240, 240)], ...i % 3 ? { extra: true as const } : {}, keys: { s: [[0, big * .4], [.1, big, 'out'], [long, big * .15, 'in']], r: [[0, 70]], white: [[0, .5], [long * .5, 0]] } };
  });
/** 貼著地往外擴的一圈光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor], from, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });

/** 張口咆哮：.16 秒內前半身撐起來、頭往上甩，之後一直抖到 to。power 1 是登場時示威的幅度。 */
export const howl = (from: number, to: number, power = 1): Keys => {
  const open = from + .16, hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  const shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.floor((to - open - late) / .085) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .5 * i * .085 / (to - open)), i ? 'lin' : 'out3']);
  return {
    'body.x': shake(20 * power, 4 * power), 'body.y': hold(4 * power), 'body.r': hold(2.6 * power), 'body.sy': hold(1 + .03 * power, 1), 'body.sx': hold(1 - .008 * power, 1),
    puff: hold(1.8 * power), turn: shake(-.2, .4 * power), nod: hold(-1),
    'head.r': shake(15 * power, 1.5, .02), 'head.x': hold(-8 * power), 'head.y': hold(-6 * power), 'jaw.r': shake(-17, 3, .03), 'tail.r': shake(-12, 5, .05),
    glow: shake(1.3 * power, .3),
  };
};

/** 背上的熔岩爆出來：背後一圈光、貼著地的衝擊波、背晶之間噴出的火焰和岩塊。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [840, 420], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.6 * size, 'out3'], [.55, 3 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [840, 430], 1.3 * size, { layer: 'back' }), spout('geyser', at + .01, 860, 1.05 * size, { y: 560, seconds: .8 }),
  ripple(at + .02, 840, size),
  ...rocks(at + .02, [840, 440], 4 + Math.round(size * 3), { layer: 'back', speed: 1350 + 250 * size, size: .45 + .15 * size, spread: 72, seed: 5, seconds: 1.1, wide: 380 }),
  ...drops(at + .01, [850, 400], 6 + Math.round(size * 4), { speed: 1300 + 280 * size, size: .4 + .12 * size, spread: 70, seed: 8, seconds: 1.1, wide: 330 }),
  crack(at + .02, 820, 1.6, 1.3 * size, floor + 12), dust(at + .02, 420, -1, size, floor), dust(at + .02, 1260, 1, size, floor),
];
