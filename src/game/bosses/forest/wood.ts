// 巨鹿各招共用的零件：翻起來的土和葉子、從地下長出來的樹、飄落的花葉、長鳴、換階爆發。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, pick, toss, type Toss } from '../moves';
import type { EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 985, target = -260;

const soil = ['clod-a', 'leaf', 'clod-b', 'leaf'];
/** 被掀起來的土塊和葉子。 */
export const clods = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(soil, from, at, count, 2900, { seconds: 1.05, size: .6, ...options });

/** 從地下長出來：先冒一點、猛然長高、撐一下，最後散掉。art 用 claw、tree、vine、hedge、sprout。樹和藤的尖端本來就朝著隊伍。lash 是長好以後再往隊伍那邊甩幾度，hit 是甩到底的那一刻。 */
export const grow = (art: string, from: number, x: number, size: number, { seconds = 1, y = floor + 24, tilt = 0, layer = 'back', flip, extra, lash }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: EffectSpec['layer']; readonly flip?: true; readonly extra?: true; readonly lash?: readonly [hit: number, by: number] } = {}): EffectSpec => {
  const at = lash ? lash[0] - from : 0;
  return {
    art, layer, at: [x, y], from, seconds, ...flip ? { flip } : {}, ...extra ? { extra } : {},
    keys: {
      s: [[0, size * .72], [.14, size, 'out']], sy: [[0, .05], [.12, 1.13, 'out3'], [.24, 1], ...lash ? [[at - .02, 1.04], [at + .03, .94, 'in'], [at + .16, 1, 'out']] as Key[] : [], [seconds - .3, 1], [seconds, .7, 'in']],
      r: [[0, tilt - 10], [.14, tilt + 2, 'out'], [.28, tilt], ...lash ? [[at - .12, tilt + lash[1] * .45], [at, tilt - lash[1], 'in3'], [at + .14, tilt - lash[1] * .7, 'out']] as Key[] : []],
      white: [[0, .5], [.09, 0]], cut: [[0, 0], [seconds - .34, 0], [seconds, 1, 'lin']],
    },
  };
};
/** 飄在空中的葉子或花瓣：從一片範圍裡冒出來，順著風往隊伍那邊飄。編號固定，每次重播都一樣。 */
export const drift = (art: 'leaf' | 'petal', from: number, [x, y]: readonly [number, number], count: number, { wide = 500, high = 260, wind = -700, rise = -120, seconds = 1.2, size = .5, seed = 1, layer = 'front', gap = .05 }: { readonly wide?: number; readonly high?: number; readonly wind?: number; readonly rise?: number; readonly seconds?: number; readonly size?: number; readonly seed?: number; readonly layer?: EffectSpec['layer']; readonly gap?: number } = {}): EffectSpec[] =>
  Array.from({ length: count }, (_, i): EffectSpec => {
    const n = seed * 23 + i, long = seconds * pick(n + .5, .75, 1), big = size * pick(n + .2, .7, 1.25);
    return {
      art, layer, at: [x + pick(n, -wide, wide), y + pick(n + .1, -high, high)], from: from + i * gap, seconds: long, fly: [wind * pick(n + .3, .7, 1.25), rise * pick(n + .4, .5, 1.4), 260, pick(n + .6, -420, 420)], ...i % 3 ? { extra: true as const } : {},
      // 翻面：左右壓扁再打開
      keys: { s: [[0, big * .3], [.12, big, 'out']], sx: [[0, 1], [long * .35, .35], [long * .65, 1], [long, .5]], cut: [[0, 0], [long * .75, 0], [long, 1, 'lin']] },
    };
  });
/** 貼著地往外擴的一圈光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor], from, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });
/** 捲著葉子的一陣風，從右往左掃過去。 */
export const gust = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'wind', layer: 'front', at, from, seconds: .55, keys: { x: [[0, 260], [.55, -520, 'out']], s: [[0, .5 * size], [.16, size, 'out3'], [.55, 1.15 * size]], r: [[0, 8], [.55, -10]], cut: [[0, .5], [.12, 0], [.3, 0], [.55, 1, 'lin']] }, ...more });

/** 仰頭長鳴：.18 秒內把頭和角甩起來，之後一直抖到 to。power 1 是登場時示威的幅度。 */
export const howl = (from: number, to: number, power = 1): Keys => {
  const open = from + .18, hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  const shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.floor((to - open - late) / .085) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .5 * i * .085 / (to - open)), i ? 'lin' : 'out3']);
  return {
    'body.x': shake(26 * power, 4 * power), 'body.y': hold(-5 * power), 'body.r': hold(2.6 * power), 'body.sy': hold(1 + .022 * power, 1), 'body.sx': hold(1 - .008 * power, 1),
    puff: hold(1.6 * power), turn: shake(-.2, .4 * power), nod: hold(-1),
    'neck.r': hold(15 * power), 'neck.x': hold(-4 * power), 'neck.y': hold(-12 * power), 'head.r': shake(8 * power, 1.4, .02), 'jaw.r': shake(-7, 3, .04), 'tail.r': shake(-16, 6, .05),
    glow: shake(1.5 * power, .35),
  };
};

/** 石徽裡的力量爆出來：背後一圈光、貼著地的衝擊波、掀起來的草土、滿天的葉子。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [860, 480], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.6 * size, 'out3'], [.55, 3 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [820, 500], 1.4 * size, { layer: 'back' }),
  ripple(at + .02, 840, size),
  ...clods(at + .03, [820, 945], 5 + Math.round(size * 3), { layer: 'back', speed: 1300 + 250 * size, size: .5 + .2 * size, spread: 76, seed: 5, seconds: 1.1, wide: 520 }),
  ...drift('leaf', at + .02, [760, 520], 6 + Math.round(size * 4), { wind: -520, rise: -620 * size, wide: 420, seconds: 1.4, size: .5 + .1 * size, seed: 8, gap: .02 }),
  crack(at + .02, 820, 1.6, 1.3 * size, floor + 12), dust(at + .02, 420, -1, size, floor), dust(at + .02, 1300, 1, size, floor),
];
