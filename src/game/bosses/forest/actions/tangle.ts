import type { BossAction } from '../../types';
import { chain, clods, crack, drift, dust, flare, grow, impact, ripple, target, walk } from '../wood';

const stomp = .98, hit = 1.5;
// 蔓生：前半身抬起來重踏一腳，荊棘從隊伍身邊竄出地面，蓄著力往後仰，再整叢抽下去。
export default {
  name: '蔓生', seconds: 2.9, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, -10], [.74, 40], [.84, 44], [stomp, -34, 'heave'], [1.2, -30], [hit, -50, 'in'], [1.8, -20], [2.9, 0]], 'body.y': [[0, 0], [.28, 22], [.74, -34], [.84, -38], [stomp, 40, 'in3'], [1.1, 20, 'out'], [1.32, 26], [hit, 34, 'in'], [1.7, 8], [2.9, 0]],
    'body.r': [[0, 0], [.28, -2], [.74, 9.6], [.84, 10.4], [stomp, -3, 'heave'], [1.14, -1, 'out'], [1.34, 1.4], [hit, -3, 'in'], [1.8, .4], [2.9, 0]], 'body.sy': [[0, 1], [.74, 1.02], [stomp + .01, .955, 'in'], [1.16, .995], [hit, .975, 'in'], [1.8, 1], [2.9, 1]], 'body.sx': [[0, 1], [stomp + .01, 1.02, 'in'], [1.2, 1], [2.9, 1]],
    puff: [[0, 0], [.74, 1.6], [stomp, -1, 'in'], [1.34, .7], [hit, -.7, 'in'], [2, .3], [2.9, 0]], turn: [[0, 0], [.7, .6], [stomp, -.6, 'heave'], [1.34, .2], [hit, -.9, 'in'], [2, 0], [2.9, 0]], nod: [[0, 0], [.28, .7], [.78, -1.1], [stomp, 1.1, 'in'], [1.34, -.6], [hit, 1.2, 'in'], [2, 0], [2.9, 0]],
    'neck.r': [[0, 0], [.28, -4], [.8, 12], [stomp + .01, -6, 'heave'], [1.16, -2, 'out'], [1.36, 9], [hit, -7, 'in3'], [1.9, 2], [2.9, 0]], 'neck.x': [[0, 0], [.8, 8], [stomp, -14, 'in'], [1.36, 6], [hit, -18, 'in'], [2, 0], [2.9, 0]], 'neck.y': [[0, 0], [.8, -8], [stomp, 6, 'in'], [1.6, 0], [2.9, 0]],
    'head.r': [[0, 0], [.32, -5], [.82, 9], [stomp + .03, -9, 'in'], [1.18, -2, 'out'], [1.38, 9], [hit + .02, -10, 'in3'], [1.7, 3], [2.9, 0]], 'jaw.r': [[0, 0], [.36, 10], [.84, -6], [stomp + .02, 12, 'in'], [1.36, 4], [hit, -9, 'in'], [1.8, 5], [2.9, 0]], 'tail.r': [[0, 0], [.8, 16], [stomp + .06, -20, 'in'], [1.4, 12], [hit + .04, -16, 'in'], [2, 6], [2.9, 0]],
    'eye.sy': [[0, 1], [.5, .7], [.84, 1.15], [stomp, .7], [1.8, 1], [2.9, 1]], glow: [[0, 0], [.5, .4], [.84, 2], [stomp, 2.6, 'in'], [1.2, 1.2], [hit, 2.4, 'in'], [2, .2], [2.9, 0]],
  }, walk('near-front', [[.36, stomp, -20, 150, .86]], 2.9), walk('far-front', [[.34, stomp - .01, -10, 140, .86]], 2.9)),
  moments: [[.84, 'launch'], [hit, 'hit'], [2.1, 'recover']],
  holds: [[hit + .003, .13, .05]],
  effects: [
    flare(.7, [0, 0], .8, { on: 'core', layer: 'back' }),
    ripple(stomp, 500, .7), crack(stomp, 470, 1.6, 1.1, 996), dust(stomp, 650, 1, 1, 990), dust(stomp, 340, -1, .9, 990), ...clods(stomp, [490, 955], 5, { layer: 'back', speed: 1000, size: .5, spread: 66, seed: 12, seconds: .8, wide: 220 }),
    grow('vine', stomp + .04, 150, .7, { seconds: 1.4, tilt: 4, lash: [hit + .03, 12], extra: true }),
    grow('vine', stomp + .08, target + 70, 1.45, { seconds: 1.6, tilt: 12, lash: [hit, 34], y: 1012 }), grow('vine', stomp + .13, target - 130, 1.15, { seconds: 1.45, tilt: 14, lash: [hit + .02, 30], y: 1006 }), grow('vine', stomp + .16, target + 250, .95, { seconds: 1.4, tilt: 8, lash: [hit + .04, 26], layer: 'front', y: 1022 }),
    ...clods(stomp + .08, [target + 160, 950], 6, { layer: 'back', speed: 900, size: .5, spread: 60, seed: 24, seconds: .7, wide: 240 }), dust(stomp + .08, target + 100, -1, .9, 994),
    ...impact(hit, [target - 40, 740], 1.4), ripple(hit, target, .8), crack(hit, target, 1.3, 1.2, 998),
    ...drift('leaf', hit, [target, 760], 9, { wind: -520, rise: -480, wide: 240, high: 150, seconds: 1, size: .5, seed: 33, gap: .012 }), ...clods(hit, [target, 930], 6, { speed: 1250, size: .55, spread: 78, seed: 18, seconds: .9, wide: 200 }), dust(hit, target - 60, -1, 1.2, 994), dust(hit, target + 120, 1, 1, 994),
  ],
} satisfies BossAction;
