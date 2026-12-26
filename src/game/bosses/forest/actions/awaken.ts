import type { BossAction } from '../../types';
import { chain, clods, crack, drift, dust, flare, grow, impact, ripple, target, walk } from '../wood';

const slam = 1.66, hit = 1.88;
// 古樹甦醒：整個前半身人立起來，角上的光一亮再亮；兩隻前蹄一起砸下，樹根順著裂開的地面衝過去，一棵古樹在隊伍腳下醒過來。
export default {
  name: '古樹甦醒', seconds: 3.5, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, -24], [.92, 70], [1.2, 78], [1.28, 72, 'lin'], [1.35, 82, 'lin'], [1.42, 72, 'lin'], [1.49, 80], [slam, -40, 'heave'], [1.92, -44], [2.4, -16], [3.5, 0]], 'body.y': [[0, 0], [.32, 38], [.92, -78], [1.2, -90], [1.48, -94], [slam, 80, 'in3'], [1.8, 54, 'out'], [2, 66], [2.5, -6], [2.8, 6], [3.5, 0]],
    'body.r': [[0, 0], [.32, -3.4], [.92, 17], [1.2, 19.4], [1.48, 20], [slam, -4, 'in3'], [1.82, -1.6, 'out'], [2.1, -2.2], [2.6, 1], [3.5, 0]], 'body.sy': [[0, 1], [.32, .97], [.92, 1.025], [slam, .93, 'in3'], [1.84, .985, 'out'], [2.5, 1.01], [3.5, 1]], 'body.sx': [[0, 1], [.92, .99], [slam, 1.03, 'in3'], [1.84, 1.005, 'out'], [3.5, 1]],
    puff: [[0, 0], [.32, -.8], [1.2, 1.8], [1.5, 2.1], [slam, -1.5, 'in'], [2.4, .6], [3.5, 0]], turn: [[0, 0], [.9, .5], [1.48, .7], [slam, -.7, 'in'], [2.4, 0], [3.5, 0]], nod: [[0, 0], [.32, .9], [1, -1.2], [1.48, -1.4], [slam, 1.4, 'in'], [2.4, 0], [3.5, 0]],
    'neck.r': [[0, 0], [.34, -5], [1, 6], [1.48, 8], [slam + .02, -8, 'in3'], [1.86, -3, 'out'], [2.5, 3], [3.5, 0]], 'neck.x': [[0, 0], [.34, 12], [1, 4], [slam, -16, 'in'], [2.4, 0], [3.5, 0]], 'neck.y': [[0, 0], [1.2, -6], [slam, 4, 'in'], [2.4, 0], [3.5, 0]],
    'head.r': [[0, 0], [.36, -7], [1.04, -4], [1.48, 2], [slam + .03, -11, 'in3'], [1.9, -2, 'out'], [2.6, 3], [3.5, 0]], 'jaw.r': [[0, 0], [.4, 12], [1, 2], [1.44, -9], [slam, 13, 'in3'], [1.9, 3], [2.4, 7], [3.5, 0]], 'tail.r': [[0, 0], [.4, 10], [1.1, -20], [1.48, -26], [slam + .04, 24, 'in'], [2.1, -10], [3.5, 0]],
    'eye.sy': [[0, 1], [.9, .7], [1.48, 1.2], [slam, .5, 'in'], [2.2, 1], [3.5, 1]], glow: [[0, 0], [.5, .3], [1.2, 1.4], [1.48, 2.8, 'in'], [slam, 3.2], [2, 1], [2.7, 0], [3.5, 0]],
  }, walk('near-front', [[.42, slam, -40, 250, 1.5]], 3.5), walk('far-front', [[.4, slam - .01, -30, 270, 1.5]], 3.5), walk('far-hind', [[.5, slam - .02, 30, 30, 1.5], [2.3, 2.5, 0, 22]], 3.5)),
  moments: [[1.5, 'launch'], [hit, 'hit'], [2.6, 'recover']],
  holds: [[hit + .003, .16, .05]],
  effects: [
    flare(1.1, [0, 0], .8, { on: 'core', layer: 'back' }), flare(1.36, [0, 0], 1.3, { on: 'core', layer: 'back' }), ...drift('leaf', .7, [620, 860], 8, { layer: 'back', wind: 60, rise: -700, wide: 560, high: 80, seconds: 1, size: .42, seed: 30, gap: .07 }),
    ripple(slam, 560, 1), crack(slam, 480, 1.7, 1.5, 998), crack(slam + .05, 110, 1.6, 1.2, 998), dust(slam, 780, 1, 1.3, 990), dust(slam, 380, -1, 1.2, 990),
    ...clods(slam, [520, 950], 7, { layer: 'back', speed: 1300, size: .62, spread: 74, seed: 32, seconds: 1, wide: 400 }),
    grow('claw', slam + .03, 260, .62, { tilt: -4 }), grow('claw', slam + .08, 120, .78, { tilt: -6 }), grow('claw', slam + .13, -20, .92, { tilt: -8 }),
    grow('tree', hit - .04, target, 1.75, { seconds: 1.45, tilt: -3, y: 1010 }), grow('claw', hit, target - 330, .8, { seconds: 1.2, tilt: 6, flip: true }), grow('claw', hit + .03, target + 260, .74, { seconds: 1.15, tilt: -6, layer: 'front', y: 1020, extra: true }),
    ...impact(hit, [target, 620], 1.7, { layer: 'back' }), ripple(hit, target, 1.1), crack(hit, target, 1.5, 1.7, 1000),
    ...clods(hit, [target, 900], 11, { layer: 'back', speed: 1800, size: .85, spread: 74, seed: 38, seconds: 1.3, wide: 240 }), ...drift('leaf', hit + .04, [target, 380], 12, { wind: -160, rise: -260, wide: 420, high: 160, seconds: 1.4, size: .55, seed: 40, gap: .012 }), dust(hit, target - 100, -1, 1.4, 996), dust(hit, target + 160, 1, 1.2, 996),
  ],
} satisfies BossAction;
