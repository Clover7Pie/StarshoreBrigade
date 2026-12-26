import type { BossAction } from '../../types';
import { chain, clods, crack, drift, dust, flare, grow, impact, target, walk } from '../wood';

const hit = 1.12;
/** 一株一株竄過去：[第幾秒, 位置, 大小]。 */
const trail = [[.8, 200, .55], [.87, 80, .62], [.94, -40, .72], [1.02, -150, .85]] as const;
// 萌芽：前蹄刨兩下地，壓低頭；角往上一挑，樹根帶著新芽從土裡一路竄到隊伍腳下。
export default {
  name: '萌芽', seconds: 2.4, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, 30], [.66, 46], [.72, 48], [.84, -80, 'heave'], [1, -88, 'out'], [1.3, -70], [1.8, -20], [2.4, 0]], 'body.y': [[0, 0], [.34, 20], [.7, 40], [.84, -22, 'in'], [1, -26, 'out'], [1.34, 8], [1.8, 10], [2.4, 0]],
    'body.r': [[0, 0], [.34, -1.8], [.7, -3.6], [.84, 5.6, 'heave'], [1.02, 6.4, 'out'], [1.4, 1], [2.4, 0]], 'body.sx': [[0, 1], [.7, .985], [.82, 1.02, 'in'], [1, 1], [2.4, 1]], 'body.sy': [[0, 1], [.7, .975], [.86, 1.025, 'in'], [1.1, 1.01], [1.5, 1], [2.4, 1]],
    turn: [[0, 0], [.4, .5], [.7, .8], [.86, -.9, 'heave'], [1.4, -.3], [2.4, 0]], nod: [[0, 0], [.6, 1], [.72, 1.3], [.86, -1.3, 'in'], [1.3, -.4], [2.4, 0]], puff: [[0, 0], [.6, 1], [.86, -.7, 'in'], [1.4, .4], [2.4, 0]],
    'neck.r': [[0, 0], [.4, -4], [.7, -7], [.86, 15, 'heave'], [1.06, 17, 'out'], [1.5, 2], [2.4, 0]], 'neck.x': [[0, 0], [.4, 14], [.7, 20], [.84, -14, 'heave'], [1.1, -12], [1.6, 0], [2.4, 0]], 'neck.y': [[0, 0], [.7, 10], [.9, -14, 'in'], [1.5, 0], [2.4, 0]],
    'head.r': [[0, 0], [.42, -5], [.72, -9], [.9, 16, 'heave'], [1.1, 9, 'out'], [1.4, -3], [1.7, 1], [2.4, 0]], 'jaw.r': [[0, 0], [.4, 9], [.72, 13], [.9, -8, 'in'], [1.3, 5], [2.4, 0]], 'tail.r': [[0, 0], [.6, 14], [.9, -24, 'in'], [1.3, 12], [1.7, -5], [2.4, 0]],
    'eye.sy': [[0, 1], [.4, .72], [.72, .6], [.9, 1.15], [1.5, 1], [2.4, 1]], glow: [[0, 0], [.4, .4], [.72, 1.8, 'in'], [.86, 2.4], [1.2, 1], [1.7, .1], [2.4, 0]],
  }, walk('near-front', [[.1, .28, 0, 46], [.36, .54, 0, 50], [.73, 1.24, -70, 90, 1.02], [1.5, 1.8, 0, 40]], 2.4), walk('far-front', [[.74, 1.3, -60, 84, 1.06], [1.62, 1.9, 0, 36]], 2.4)),
  moments: [[.72, 'launch'], [hit, 'hit'], [1.6, 'recover']],
  holds: [[hit + .003, .09, .05]],
  effects: [
    dust(.24, 640, 1, .5, 990), dust(.5, 640, 1, .6, 990), ...clods(.5, [640, 975], 3, { layer: 'back', speed: 620, size: .36, toward: 40, spread: 30, seed: 2, seconds: .5 }),
    flare(.84, [0, 0], .7, { on: 'clash' }), ...clods(.82, [340, 960], 5, { speed: 1100, size: .5, toward: -20, spread: 44, seed: 6, seconds: .8, wide: 120 }),
    ...trail.flatMap(([from, x, size], i) => [grow('claw', from, x, size, { seconds: .95, tilt: -6 }), dust(from, x + 40, 1, .5, 990), ...i % 2 ? clods(from, [x, 960], 3, { layer: 'back', speed: 760, size: .4, spread: 50, seed: 10 + i, seconds: .6 }) : [grow('sprout', from + .1, x + 90, .5, { seconds: 1, layer: 'front', y: 1014 })]]),
    grow('claw', hit - .05, target + 50, 1.35, { seconds: 1.05, tilt: -8, y: 1012 }), grow('sprout', hit + .06, target + 190, .8, { seconds: 1.1, layer: 'front', y: 1018 }), grow('sprout', hit + .12, target - 150, .6, { seconds: 1, layer: 'front', y: 1016, extra: true }),
    ...impact(hit, [target - 10, 720], 1.2), crack(hit, target, 1.2, 1, 996),
    ...clods(hit, [target, 900], 7, { speed: 1350, size: .6, spread: 78, seed: 17, seconds: .9, wide: 140 }), ...drift('leaf', hit, [target + 40, 760], 7, { wind: -380, rise: -520, wide: 160, high: 120, seconds: .9, size: .46, seed: 21, gap: .012 }), dust(hit, target - 60, -1, 1, 992),
  ],
} satisfies BossAction;
