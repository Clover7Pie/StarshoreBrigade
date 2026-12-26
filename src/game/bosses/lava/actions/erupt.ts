import type { BossAction } from '../../types';
import { boom, chain, crack, drops, dust, embers, flare, impact, pool, ripple, rocks, shot, smoke, spout, target, walk } from '../fire';

const slam = 1.18, hit = 1.62;
// 火山噴發：前半身整個撐起來，兩隻前爪一起砸進地裡；裂縫一路亮過去，噴泉一柱接一柱往隊伍跑，最後在腳下衝成一座火山。
export default {
  name: '火山噴發', seconds: 3.3, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, -18], [.86, 60], [1.04, 66], [slam, -46, 'heave'], [1.4, -40], [hit, -44], [2.1, -16], [3.3, 0]], 'body.y': [[0, 0], [.3, 34], [.86, -28], [1.04, -33], [slam, 74, 'in3'], [1.32, 50, 'out'], [1.5, 58], [hit, 52], [hit + .1, 66], [2.2, -4], [2.6, 5], [3.3, 0]],
    'body.r': [[0, 0], [.3, -2], [.86, 13], [1.04, 14.4], [slam, -3, 'in3'], [1.34, -1.4, 'out'], [2.2, 1], [3.3, 0]], 'body.sy': [[0, 1], [.3, .97], [.9, 1.03], [slam, .93, 'in3'], [1.34, .985, 'out'], [hit + .08, .965], [2.2, 1.01], [3.3, 1]], 'body.sx': [[0, 1], [.9, .99], [slam, 1.03, 'in3'], [1.34, 1.005, 'out'], [3.3, 1]],
    puff: [[0, 0], [.3, -.8], [.9, 1.9], [1.04, 2.1], [slam, -1.4, 'in'], [2.2, .5], [3.3, 0]], turn: [[0, 0], [.9, .7], [slam, -.7, 'in'], [2.2, 0], [3.3, 0]], nod: [[0, 0], [.3, .9], [.9, -1.3], [slam, 1.4, 'in'], [2.2, 0], [3.3, 0]],
    'head.r': [[0, 0], [.34, -6], [.92, 12], [1.05, 14], [slam + .03, -8, 'in3'], [1.4, -2, 'out'], [hit, -4], [hit + .1, 7, 'out'], [2.3, 2], [3.3, 0]], 'jaw.r': [[0, 0], [.36, 9], [.9, -14], [1.05, -18], [slam + .02, 8, 'in3'], [1.5, 4], [hit + .08, -18, 'out'], [2.1, -8], [2.6, 4], [3.3, 0]], 'tail.r': [[0, 0], [.34, 8], [.92, 16], [slam + .05, -24, 'in'], [1.6, 8], [2.2, -6], [3.3, 0]],
    'eye.sy': [[0, 1], [.7, .75], [1.05, 1.2], [slam, .5, 'in'], [2, 1], [3.3, 1]], glow: [[0, 0], [.5, .6], [1.04, 1.4, 'in'], [slam, 1.5], [hit, 1.4], [2.2, .4], [3.3, 0]],
  }, walk('near-front', [[.38, slam, -40, 210, 1.05], [2.4, 2.66, 0, 34]], 3.3), walk('far-front', [[.36, slam - .01, -30, 220, 1.05], [2.52, 2.78, 0, 30]], 3.3)),
  moments: [[1.04, 'launch'], [hit, 'hit'], [2.4, 'recover']],
  holds: [[slam + .002, .07, .06], [hit + .003, .14, .05]],
  effects: [
    ...embers(.4, [560, 880], 8, { layer: 'back', wide: 380, high: 20, wind: 20, rise: -560, seconds: .8, seed: 30, gap: .06 }), flare(.9, [0, 0], 1.1, { on: 'back', layer: 'back' }),
    ...impact(slam, [480, 880], 1.1, { layer: 'back', flat: .3, star: false }), ripple(slam, 480, .8), crack(slam, 440, 1.8, 1.4, 914), crack(slam + .1, 60, 1.6, 1.3, 916), dust(slam, 720, 1, 1.2, 908), dust(slam, 330, -1, 1.1, 908), ...rocks(slam, [480, 870], 6, { layer: 'back', speed: 1150, size: .5, spread: 72, seed: 32, seconds: .9, wide: 300 }),
    ...([[.07, 270, .62], [.15, 130, .72], [.23, -10, .82], [.32, -130, .95]] as const).flatMap(([late, x, size], i) => [spout('geyser', slam + late, x, size, { seconds: .72, tilt: -5, ...i % 2 ? { flip: true as const } : {} }), pool(slam + late, x, size * .55, 1.1), ...drops(slam + late, [x, 860], 2, { speed: 900, size: .36, spread: 40, seed: 40 + i, seconds: .6 })]),
    spout('geyser', hit - .04, target, 2.05, { seconds: 1.15, y: 936 }), spout('geyser', hit + .06, target - 260, 1.15, { seconds: .95, tilt: -8 }), spout('geyser', hit + .1, target + 250, 1.05, { seconds: .9, tilt: 7, flip: true }), spout('splash', hit, target, 1.35, { seconds: 1.05, layer: 'front', y: 940 }), pool(hit, target, 2, 1.5),
    ...boom(hit, [target, 660], 1.6, { layer: 'back' }), ...impact(hit, [target, 640], 1.6, { layer: 'back' }), ripple(hit, target, 1.1), crack(hit, target, 1.5, 1.7, 916),
    ...drops(hit, [target, 780], 12, { speed: 1850, size: .55, spread: 62, seed: 38, seconds: 1.2, wide: 160 }), ...rocks(hit, [target, 820], 7, { layer: 'back', speed: 1700, size: .65, spread: 74, seed: 44, seconds: 1.2, wide: 240 }), dust(hit, target - 100, -1, 1.4, 912), dust(hit, target + 160, 1, 1.2, 912),
    // 噴上去的又掉下來
    shot(2.02, .34, [target - 520, 120], [target - 300, 850], .6, { gravity: 900, extra: true }), ...boom(2.36, [target - 300, 830], .55, { extra: true, fade: .75 }), smoke(hit + .3, [target, 520], 1.6, { seconds: 1.3 }), smoke(hit + .4, [target + 220, 640], 1, { seconds: 1.1, extra: true }),
  ],
} satisfies BossAction;
