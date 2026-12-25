// 玄龜各招共用的零件：碎石、從地下竄出來的岩刺、咆哮、換階爆發。時間都是動作的第幾秒。
import { crack, dust, impact, type Keys, toss, type Toss } from '../moves';
import type { EffectSpec, Key } from '../types';

export { chain, crack, dust, home, impact, walk } from '../moves';
/** 腳踩的高度；招式打在隊伍那邊的位置。 */
export const floor = 972, target = -260;

const rocks = ['rock-a', 'rock-c', 'shard-a', 'rock-d', 'rock-b', 'shard-b'];
export const rubble = (from: number, at: readonly [number, number], count: number, options: Toss = {}) => toss(rocks, from, at, count, 3000, { seconds: 1.05, size: .7, ...options });

/** 岩石從地下竄出來：先冒一點、猛然長高、撐一下，最後碎掉。art 用 tooth、fangs、spire、twin、slab。 */
export const rise = (art: string, from: number, x: number, size: number, { seconds = 1, y = floor + 22, tilt = 0, layer = 'back', flip, extra, slide = 0 }: { readonly seconds?: number; readonly y?: number; readonly tilt?: number; readonly layer?: EffectSpec['layer']; readonly flip?: true; readonly extra?: true; readonly slide?: number } = {}): EffectSpec => ({
  art, layer, at: [x, y], from, seconds, ...flip ? { flip } : {}, ...extra ? { extra } : {},
  keys: { s: [[0, size * .8], [.12, size, 'out']], sy: [[0, .05], [.1, 1.14, 'out3'], [.2, 1], [seconds - .3, 1], [seconds, .7, 'in']], r: [[0, tilt * .4], [.12, tilt, 'out']], x: [[0, 0], [seconds, slide, 'out']], white: [[0, .5], [.09, 0]], cut: [[0, 0], [seconds - .34, 0], [seconds, 1, 'lin']] },
});
/** 貼著地往外擴的一圈光。 */
export const ripple = (from: number, x: number, size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'shock', layer: 'back', at: [x, floor], from, seconds: .5, flat: .26, light: true, keys: { s: [[0, 1], [.5, 6 * size, 'out3']], cut: [[0, 0], [.2, 0], [.5, 1, 'lin']] }, ...more });
/** 一閃而過的光芒。 */
export const flare = (from: number, at: readonly [number, number], size: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'rays', layer: 'front', at, from, seconds: .3, light: true, flash: true, keys: { s: [[0, .4 * size], [.07, 1.2 * size, 'out3'], [.3, 1.4 * size]], r: [[0, size * 40], [.3, size * 40 + 14]], a: [[0, 1], [.12, .9], [.3, 0]] }, ...more });

/** 仰頭咆哮：.16 秒內抬起來，之後整隻一直抖到 to。power 1 是登場時示威的幅度。 */
export const howl = (from: number, to: number, power = 1): Keys => {
  const open = from + .16, hold = (value: number, sag = .94): Key[] => [[open, value, 'out3'], [to, value * sag]];
  const shake = (value: number, by: number, late = 0): Key[] => Array.from({ length: Math.floor((to - open - late) / .085) + 1 }, (_, i): Key => [open + late + i * .085, value + (i % 2 ? by : -by) * (1 - .5 * i * .085 / (to - open)), i ? 'lin' : 'out3']);
  return {
    'body.x': shake(-14 * power, 5 * power), 'body.y': hold(-8), 'body.r': hold(2.4 * power), 'body.sy': hold(1 + .025 * power, 1), 'body.sx': hold(1 - .008 * power, 1),
    puff: hold(1.8 * power), turn: shake(-.2, .4 * power), nod: hold(-1.1),
    'neck.r': hold(9 * power), 'neck.x': hold(-34 * power), 'neck.y': hold(-10 * power), 'head.r': shake(11 * power, 1.6, .02), 'jaw.r': shake(-13, 4, .04), 'tail.r': shake(-9, 4, .05),
    glow: shake(1.5 * power, .35),
  };
};

/** 殼裡的力量爆出來：背後一圈光、貼著地的衝擊波、從殼上崩開的碎石、腳邊竄出來的岩刺。size 1 是第二階的分量。 */
export const burst = (at: number, size: number): EffectSpec[] => [
  { art: 'rays', layer: 'back', at: [905, 330], from: at, seconds: .55, light: true, flash: true, keys: { s: [[0, 1.4 * size], [.1, 2.6 * size, 'out3'], [.55, 3 * size]], r: [[0, 0], [.55, 14]], a: [[0, 1], [.26, .9], [.55, 0]] } },
  ...impact(at, [905, 320], 1.4 * size, { layer: 'back' }),
  ripple(at + .02, 860, size),
  ...rubble(at, [880, 330], 6 + Math.round(size * 3), { speed: 1350 + 300 * size, size: .55 + .15 * size, spread: 78, seed: 21, seconds: 1.15, wide: 330 }),
  ...rubble(at + .03, [800, 930], 4 + Math.round(size * 3), { layer: 'back', speed: 1300 + 250 * size, size: .6 + .2 * size, spread: 76, seed: 5, seconds: 1.1, wide: 520 }),
  crack(at + .02, 820, 1.6, 1.3 * size, floor + 14), dust(at + .02, 420, -1, size, floor), dust(at + .02, 1300, 1, size, floor),
];
