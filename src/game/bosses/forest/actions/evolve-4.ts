import type { BossAction } from '../../types';
import { burst, chain, clods, crack, drift, dust, flare, grow, home, howl, impact, ripple, walk } from '../wood';

const at = 2.16, roar = howl(at, 3.5, 1.24), beats = [.86, 1.24] as const;
/** 從四面圍上來、把牠裹住的藤和樹根：[第幾秒, 橫向, 圖, 大小, 斜度, 翻面]。 */
const cage = [[1.42, 60, 'claw', 1.1, 8, true], [1.52, 1620, 'claw', 1.1, -8, false], [1.62, 300, 'vine', 1.5, 10, true], [1.72, 1400, 'vine', 1.5, -6, false], [1.82, 540, 'vine', 1.9, 8, true], [1.9, 1130, 'vine', 1.9, -4, false]] as const;
// 最後一次換階「復甦」：先像耗盡一樣跪下去、光全熄；心跳兩下，藤蔓從四面圍起來把牠裹成一個繭，
// 整圈一起炸開，滿樹的花同時綻放；最長的一聲長鳴之後，前蹄重重踏下，夜色跟著落下來。
export default {
  name: '換階復甦', seconds: 5.2, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 20], [1.3, 18], [1.8, 22], [at, 20]], 'body.y': [[0, 0], [.2, -6], [.5, 78, 'in'], [.62, 66, 'out'], [.8, 78], [.88, 62, 'out'], [1.08, 78], [1.26, 56, 'out'], [1.5, 76], [at, 80]], 'body.r': [[0, 0], [.2, 1], [.5, -4, 'in'], [1.3, -3.6], [at, -4.4]], 'body.sy': [[0, 1], [.5, .955, 'in'], [.88, 1, 'out'], [1.06, .96], [1.26, 1.015, 'out'], [1.5, .96], [at, .95]], 'body.sx': [[0, 1], [.5, 1.02, 'in'], [at, 1.025]],
    puff: [[0, 0], [.5, -1.4, 'in'], [.86, .6, 'out'], [1.06, -1.2], [1.24, 1.2, 'out'], [1.5, -1.3], [at, 1.8]], turn: [[0, 0], [.5, .4], [at, .3]], nod: [[0, 0], [.2, -.6], [.5, 1.4, 'in'], [at, 1.5]],
    'neck.r': [[0, 0], [.2, 5], [.54, -8, 'in'], [.7, -5, 'out'], [1.4, -7], [at, -8]], 'neck.x': [[0, 0], [.54, -8, 'in'], [1.4, 4], [at, 18]], 'neck.y': [[0, 0], [.54, -14], [at, -6]], 'head.r': [[0, 0], [.22, 6], [.58, -6, 'in'], [.74, -1, 'out'], [1.4, -4], [at, -8]], 'jaw.r': [[0, 0], [.2, -6], [.56, 12, 'in'], [.8, 7], [1.8, 11], [at, 13]], 'tail.r': [[0, 0], [.24, -10], [.6, 18, 'in'], [1.4, 12], [at, 18]],
    glow: [[0, 0], [.12, .8], [.42, -1, 'in'], [.82, -1], [.86, 1.8, 'out'], [1.04, -.7], [1.2, -.7], [1.24, 2.8, 'out'], [1.4, .4], [1.9, 2.6], [at, 3.6, 'in']], 'eye.sy': [[0, 1], [.4, .15, 'in'], [1.9, .15], [at + .1, 1.3, 'out'], [5.2, 1]],
    flare: [[0, 0], [at - .03, 0], [at, 1, 'in'], [at + .07, 1], [at + .22, 0, 'out']],
  }, roar, {
    // 最後一踏，把話說完
    'body.x': [[3.62, 34], [3.82, -26, 'in']], 'body.y': [[3.62, -40], [3.82, 46, 'in3'], [4, 24, 'out']], 'body.r': [[3.62, 11], [3.82, -3, 'in3'], [4, -1.2, 'out']], 'body.sy': [[3.62, 1.02], [3.83, .955, 'in'], [4, .99]], 'body.sx': [[3.83, 1.02, 'in'], [4, 1]], puff: [[3.62, 1.8], [3.82, -1, 'in']], turn: [[3.82, -.7, 'in']], nod: [[3.62, -1], [3.82, 1.2, 'in']],
    'neck.r': [[3.64, 9], [3.84, -8, 'in3'], [4.04, -4, 'out']], 'neck.x': [[3.82, -12, 'in']], 'neck.y': [[3.82, 0]], 'head.r': [[3.66, 7], [3.86, -9, 'in3'], [4.06, -3, 'out']], 'jaw.r': [[3.64, -7], [3.84, 12, 'in3'], [4.04, 4, 'out']], 'tail.r': [[3.66, -16], [3.88, 18, 'in']], glow: [[3.82, 2.8, 'in'], [4.2, 1]],
  }, home(4.8, roar, { 'body.x': -.1, 'body.r': -.08, 'head.r': .16, 'jaw.r': .1, 'tail.r': .22, glow: .24 }), walk('near-front', [[at + .01, at + .34, 0, 120], [3.5, 3.82, 0, 150, 3.68]], 5.2), walk('far-front', [[at + .01, at + .32, 0, 110], [3.48, 3.81, 0, 144, 3.68]], 5.2)),
  blink: [4.5],
  moments: [[at, 'launch'], [3.82, 'land'], [4.1, 'recover']],
  holds: [[at + .02, .14, .04], [3.825, .06, .1]],
  morph: [at + .02, .34],
  effects: [
    ...beats.flatMap((from, i) => [ripple(from, 840, .7 + i * .25, { layer: 'back' }), flare(from, [0, 0], 1.3 + i * .5, { on: 'core', layer: 'back' })]),
    dust(.5, 420, -1, 1.1, 990), dust(.5, 1360, 1, 1.1, 990), crack(1.26, 820, 2.4, 1.5, 998), ...drift('leaf', .55, [560, 420], 7, { wind: -90, rise: 60, wide: 420, high: 120, seconds: 1.3, size: .45, seed: 58, gap: .05 }),
    ...cage.map(([from, x, art, size, tilt, flip], i) => grow(art, from, x, size, { tilt, seconds: at + .06 - from + .3, layer: i > 3 ? 'front' : 'back', y: i > 3 ? 1024 : 1008, ...flip ? { flip } : {} })), ...cage.map(([from, x]) => dust(from, x, x < 840 ? -1 : 1, .7, 994)),
    // 繭炸開，花瓣滿天
    ...burst(at, 1.4), ...drift('petal', at, [800, 480], 22, { wind: -420, rise: -640, wide: 620, high: 300, seconds: 1.9, size: .62, seed: 70, gap: .02 }), ripple(at + .2, 840, 1.2, { extra: true }),
    grow('tree', at + .08, -60, 1.6, { tilt: -7, seconds: 2.4 }), grow('tree', at + .1, 1680, 1.7, { tilt: 7, seconds: 2.4, flip: true }), grow('vine', at + .16, -330, 1.2, { tilt: -4, seconds: 2 }), grow('hedge', at + .18, 1400, .7, { seconds: 2.1, extra: true }),
    ...drift('petal', 2.8, [600, 200], 12, { wind: -200, rise: 40, wide: 760, high: 180, seconds: 1.8, size: .55, seed: 75, gap: .08 }),
    // 最後一踏
    ...impact(3.82, [480, 940], 1.3, { layer: 'back', flat: .3, star: false }), ripple(3.82, 480, .8), crack(3.82, 380, 1.3, 1.3, 1000), ...clods(3.82, [460, 950], 7, { speed: 1200, size: .6, spread: 80, seed: 77, seconds: .85, wide: 260 }), dust(3.82, 330, -1, 1.2, 994), dust(3.82, 660, 1, 1, 994),
  ],
} satisfies BossAction;
