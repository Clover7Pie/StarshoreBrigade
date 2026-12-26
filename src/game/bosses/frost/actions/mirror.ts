import type { BossAction } from '../../types';
import { boom, chain, chips, crack, dart, dust, flakes, flare, freeze, glass, impact, mist, ripple, spike, tails, target, walk } from '../ice';

const cast = 1.12, hit = 1.42;
/** 圍著隊伍的五面冰鏡：[第幾秒出現, 橫, 直, 大小, 斜度]，由外往內出現。 */
const ring = [[.3, target - 430, 470, .84, -14], [.4, target + 430, 420, .84, 14], [.52, target - 270, 210, .92, -8], [.62, target + 270, 170, .92, 8], [.74, target, 60, 1.08, 0]] as const;
// 冰鏡幻術：前半身挺起來、尾巴一條一條張成扇形，冰鏡在隊伍四周接連翻開；頭猛然往下一點，每面鏡子同時射出冰箭，在隊伍身上交會炸開。
export default {
  name: '冰鏡幻術', seconds: 2.9, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, -8], [.9, 36], [1.02, 40], [cast, -42, 'heave'], [1.3, -30, 'out'], [hit, -34], [1.9, -10], [2.9, 0]], 'body.y': [[0, 0], [.28, 22], [.9, -26], [1.02, -28], [cast, 40, 'in3'], [1.3, 26, 'out'], [hit + .08, 36], [2, -5], [2.4, 4], [2.9, 0]], 'body.r': [[0, 0], [.28, -1.4], [.9, 8.4], [1.02, 9], [cast, -2.6, 'heave'], [1.32, -1.2, 'out'], [2, 1], [2.9, 0]],
    'body.sy': [[0, 1], [.28, .97], [.94, 1.03], [cast, .95, 'in3'], [1.32, .99, 'out'], [2, 1.01], [2.9, 1]], 'body.sx': [[0, 1], [cast, 1.02, 'in'], [1.32, 1], [2.9, 1]],
    puff: [[0, 0], [.3, -.6], [.94, 1.9], [cast, -1.2, 'in'], [2, .5], [2.9, 0]], turn: [[0, 0], [.4, -.4], [.7, .5], [.94, .8], [cast, -.8, 'heave'], [2, 0], [2.9, 0]], nod: [[0, 0], [.3, .8], [.94, -1.2], [cast, 1.4, 'in3'], [2, -.2], [2.9, 0]],
    'head.r': [[0, 0], [.3, -6], [.6, 8], [.92, 15], [1.03, 17], [cast, -12, 'in3'], [1.32, -5, 'out'], [hit + .08, 4, 'out'], [2.1, 2], [2.9, 0]], 'head.x': [[0, 0], [.94, 8], [cast, -18, 'heave'], [1.6, -8], [2.9, 0]], 'jaw.r': [[0, 0], [.4, 11], [.96, 9], [cast + .02, -14, 'in3'], [1.5, -8], [2, 5], [2.9, 0]],
    'near-ear.r': [[0, 0], [.5, -7], [1, -9], [cast + .03, 14, 'in'], [1.7, 6], [2.9, 0]], 'far-ear.r': [[0, 0], [.5, -7], [1, -9], [cast + .03, 12, 'in'], [1.7, 5], [2.9, 0]],
    'eye.sy': [[0, 1], [.5, .8], [1, 1.2], [cast, .6, 'in'], [2, 1], [2.9, 1]], glow: [[0, 0], [.4, .8], [1.02, 1.7, 'in'], [cast, 1.5], [hit, 1.5], [2.1, .2], [2.9, 0]],
  }, tails([[0, 0, 0], [.26, 6, -7], [.86, -20, 15, 'out'], [1.02, -22, 17], [1.2, 11, 5, 'out'], [1.5, -5, 8], [2.1, 4, -3], [2.9, 0, 0]], { late: .11 }), walk('near-front', [[.4, cast, -46, 130, .98], [2.2, 2.46, 0, 34]], 2.9), walk('far-front', [[.38, cast - .01, -34, 120, .98], [2.32, 2.58, 0, 30]], 2.9)),
  moments: [[1.02, 'launch'], [hit, 'hit'], [2.1, 'recover']],
  holds: [[hit + .003, .1, .06]],
  effects: [
    ...flakes(.2, [target, 420], 9, { wide: 460, high: 260, wind: -60, rise: -60, seconds: .9, size: .24, seed: 20, gap: .07 }), flare(.9, [0, -10], .8, { on: 'face' }), mist(.3, [target - 200, 880], .8, { seconds: .9 }), mist(.44, [target + 200, 880], .8, { seconds: .9, drift: 40 }),
    ...ring.flatMap(([from, x, y, size, tilt], i) => [flare(from + .02, [x, y], .7), glass(from, [x, y], size, hit + .02 - from + i * .02, { tilt }), flare(cast + i * .014, [x, y], .95), dart(cast + .02 + i * .03, hit - cast - .03 - i * .02, [x, y], [target + (i - 2) * 16, 690], .95 - i % 2 * .1), dart(cast + .1 + i * .02, hit - cast - .1, [x, y], [target - (i - 2) * 30, 740], .7, { extra: true }), ...chips(hit + .02 + i * .02, [x, y], 2, { speed: 700, size: .42, spread: 80, seed: 22 + i, seconds: .8 })]),
    dust(cast, 420, -1, .9, 908), ripple(cast, 420, .6),
    ...boom(hit, [target, 660], 1.6), ...boom(hit + .12, [target - 210, 780], .85, { extra: true }), ...boom(hit + .18, [target + 210, 780], .85, { extra: true }), ...impact(hit, [target, 660], 1.4, { layer: 'back' }), ripple(hit, target, .9), freeze(hit, target, 1.7, 1.3), crack(hit, target, 1.3, 1.4, 916),
    spike('burst', hit + .01, target - 240, .9, { seconds: 1, tilt: -8 }), spike('burst', hit + .05, target + 240, .85, { seconds: .95, tilt: 8, flip: true }), ...chips(hit, [target, 700], 9, { speed: 1500, size: .46, spread: 78, seed: 33, seconds: 1, wide: 160 }), mist(hit + .22, [target, 700], 1.3, { seconds: .95, drift: -80, layer: 'front', extra: true }), dust(hit, target - 160, -1, 1.2, 910), dust(hit, target + 160, 1, 1.1, 910),
  ],
} satisfies BossAction;
