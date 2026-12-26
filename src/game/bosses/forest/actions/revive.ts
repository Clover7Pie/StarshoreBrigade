import type { BossAction } from '../../types';
import { chain, clods, crack, drift, dust, flare, grow, gust, impact, ripple, target, walk } from '../wood';

const call = 2.04, hit = 2.76;
/** 被吸回石徽的葉子和花瓣，每一圈越收越小：[第幾秒, 從幾度開始, 圖]。 */
const gather = Array.from({ length: 14 }, (_, i) => [.5 + i * .085, i * 137.5, i % 3 ? 'leaf' : 'petal'] as const);
/** 一排一排往隊伍推過去的荊棘牆：[第幾秒, 位置, 大小]。 */
const wall = [[2.2, 210, .5], [2.36, 40, .62], [2.52, -110, .76]] as const;
// 萬物復甦：全場最重的一招。伏低身體，把四周的花葉全部吸到肩上的石徽；
// 猛然仰頭長鳴，花葉炸成一場風暴，荊棘一排排推過去，最後一棵古樹把隊伍整個托上半空。
export default {
  name: '萬物復甦', seconds: 4.5, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 24], [1.4, 34], [1.5, 28, 'lin'], [1.58, 40, 'lin'], [1.66, 27, 'lin'], [1.74, 41, 'lin'], [1.82, 26, 'lin'], [1.9, 40, 'lin'], [call - .04, 36], [call + .13, 16, 'out3'], [2.56, 20], [hit, -40, 'in'], [3.1, -20], [4.5, 0]],
    'body.y': [[0, 0], [.6, 50], [1.4, 70], [call - .04, 78], [call + .13, -34, 'out3'], [2.56, -30], [hit, 30, 'in'], [2.9, 10, 'out'], [3.1, 20], [3.8, 4], [4.5, 0]], 'body.r': [[0, 0], [.7, -2.4], [call - .04, -3.4], [call + .13, 7, 'out3'], [2.56, 6.4], [hit, -2.4, 'in'], [3.2, .8], [4.5, 0]],
    'body.sy': [[0, 1], [.7, .975], [call - .04, .955], [call + .13, 1.035, 'out3'], [2.56, 1.02], [hit, .97, 'in'], [3.2, 1], [4.5, 1]], 'body.sx': [[0, 1], [call - .04, 1.02], [call + .13, .985, 'out3'], [2.6, 1], [4.5, 1]],
    puff: [[0, 0], [.7, .6], [1.4, 1.2], [call - .04, 1.8], [call + .13, -1.2, 'out3'], [2.5, .8], [hit, -.6, 'in'], [3.6, .4], [4.5, 0]], turn: [[0, 0], [.8, .4], [call - .04, .7], [call + .14, -.7, 'out3'], [2.6, -.5], [3.6, 0], [4.5, 0]], nod: [[0, 0], [.7, 1.1], [call - .04, 1.4], [call + .13, -1.4, 'out3'], [2.56, -1.2], [hit, 1, 'in'], [3.6, 0], [4.5, 0]],
    'neck.r': [[0, 0], [.7, -5], [call - .04, -8], [call + .15, 18, 'out3'], [2.56, 16], [hit, -7, 'in'], [3.2, 1], [4.5, 0]], 'neck.x': [[0, 0], [.7, 14], [call - .04, 22], [call + .15, -4, 'out3'], [2.6, -4], [hit, -14, 'in'], [3.4, 0], [4.5, 0]], 'neck.y': [[0, 0], [.7, 6], [call - .04, 8], [call + .15, -16, 'out3'], [2.6, -14], [hit, 4, 'in'], [3.4, 0], [4.5, 0]],
    'head.r': [[0, 0], [.7, -5], [call - .04, -8], [call + .18, 11, 'out3'], [2.3, 8], [2.38, 11, 'lin'], [2.46, 8, 'lin'], [2.58, 10], [hit + .02, -10, 'in'], [3.1, 3], [4.5, 0]], 'jaw.r': [[0, 0], [.6, 10], [call - .04, 13], [call + .15, -9, 'out3'], [2.3, -6], [2.38, -10, 'lin'], [2.46, -6, 'lin'], [2.6, -8], [hit, 12, 'in'], [3.2, 5], [4.5, 0]], 'tail.r': [[0, 0], [1.2, 14], [call - .04, 18], [call + .2, -26, 'out3'], [2.5, -14], [hit + .04, 16, 'in'], [3.4, -5], [4.5, 0]],
    'eye.sy': [[0, 1], [.8, .5], [call - .06, .4], [call + .08, 1.3, 'out'], [2.8, 1], [4.5, 1]], glow: [[0, 0], [.6, .3], [1.1, 1.6], [1.25, .7], [1.6, 2.4], [1.72, 1.2], [call - .02, 3.6, 'in'], [2.6, 2.4], [hit, 3], [3.4, .3], [4.5, 0]],
    // 角跟著長大一圈
    'antler-near.s': [[0, 1], [.8, 1.01], [call - .02, 1.06], [call + .1, 1.13, 'out3'], [2.8, 1.09], [3.7, 1], [4.5, 1]], 'antler-far.s': [[0, 1], [.8, 1.01], [call - .02, 1.06], [call + .1, 1.13, 'out3'], [2.8, 1.09], [3.75, 1], [4.5, 1]],
  }, walk('near-front', [[call + .01, hit, -40, 170, 2.54], [3.4, 3.64, 0, 30]], 4.5), walk('far-front', [[call + .01, hit - .01, -30, 160, 2.53], [3.5, 3.74, 0, 26]], 4.5)),
  moments: [[call, 'launch'], [hit, 'hit'], [3.6, 'recover']],
  holds: [[hit + .003, .24, .04]],
  effects: [
    ...gather.map(([from, start, art], i) => ({ art, layer: i % 2 ? 'back' as const : 'front' as const, on: 'core', at: [0, 0] as const, from, seconds: call + .02 - from, orbit: [620, 300, 230, start] as const, ...i > 5 ? { extra: true as const } : {}, keys: { s: [[0, .72], [call - from, .12, 'in']] as const, a: [[0, 0], [.14, 1], [call - from - .06, 1], [call + .02 - from, 0]] as const, r: [[0, i * 40], [call - from, i * 40 + 300, 'lin']] as const } })),
    ...[1.1, 1.6, 1.94].map((from, i) => flare(from, [0, 0], .8 + i * .5, { on: 'core', layer: 'back' })), crack(.9, 780, 1.8, 1.4, 998),
    // 長鳴的那一刻全部炸開
    ...impact(call, [820, 500], 1.6, { layer: 'back' }), ripple(call, 840, 1), ...drift('petal', call, [760, 480], 12, { wind: -900, rise: -520, wide: 420, high: 240, seconds: 1.3, size: .55, seed: 61, gap: .02 }), ...drift('leaf', call + .02, [700, 520], 10, { wind: -1100, rise: -360, wide: 420, high: 260, seconds: 1.2, size: .55, seed: 63, gap: .025 }),
    ...clods(call, [820, 950], 6, { layer: 'back', speed: 1200, size: .55, spread: 70, seed: 41, seconds: .9, wide: 520 }),
    gust(call + .14, [240, 560], 1), gust(call + .3, [60, 720], 1.15), gust(call + .46, [-60, 520], 1.25, { layer: 'back' }),
    ...wall.flatMap(([from, x, size], i) => [grow('hedge', from, x, size, { seconds: 1.5 - i * .1, y: 1008 }), dust(from, x - 80, -1, .8, 994), ...clods(from, [x, 950], 3, { layer: 'back', speed: 900, size: .45, spread: 50, seed: 44 + i, seconds: .7, wide: 160 })]),
    // 古樹整棵衝出來
    grow('tree', hit - .05, target - 10, 2.35, { seconds: 1.75, tilt: -4, y: 1014 }), grow('vine', hit, target - 400, 1.1, { seconds: 1.5, tilt: 14, flip: true }), grow('vine', hit + .02, target + 380, 1.1, { seconds: 1.5, tilt: -10, extra: true }), grow('hedge', hit + .04, target + 40, .9, { seconds: 1.5, layer: 'front', y: 1030 }),
    ...impact(hit, [target, 600], 2.1, { layer: 'back' }), ripple(hit, target, 1.3), ripple(hit + .14, target, 1, { extra: true }), crack(hit, target, 1.7, 2, 1000),
    ...clods(hit, [target, 900], 13, { layer: 'back', speed: 2050, size: 1, spread: 70, seed: 46, seconds: 1.5, wide: 320 }), ...drift('petal', hit + .05, [target, 300], 16, { wind: -120, rise: -160, wide: 560, high: 260, seconds: 1.3, size: .6, seed: 71, gap: .02 }),
    dust(hit, target - 160, -1, 1.7, 996), dust(hit, target + 200, 1, 1.7, 996), dust(hit + .07, target - 320, -1, 1.2, 1000), dust(hit + .07, target + 380, 1, 1.2, 1000),
  ],
} satisfies BossAction;
