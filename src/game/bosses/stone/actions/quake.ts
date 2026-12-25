import type { BossAction } from '../../types';
import { chain, crack, dust, flare, impact, ripple, rise, rubble, target, walk } from '../rock';

const hit = 1.86, slam = 1.66;
// 地脈撼動：用後腳撐起半個身體，停在最高點抖著蓄力；整個龜殼砸回地面，岩刺沿著地脈一路刺到隊伍腳下。
export default {
  name: '地脈撼動', seconds: 3.4, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, -20], [.9, 60], [1.2, 66], [1.28, 60, 'lin'], [1.35, 70, 'lin'], [1.42, 60, 'lin'], [1.49, 68], [slam, -30, 'heave'], [1.9, -36], [2.4, -14], [3.4, 0]], 'body.y': [[0, 0], [.32, 40], [.9, -40], [1.2, -46], [1.48, -48], [slam, 92, 'in3'], [1.8, 66, 'out'], [2, 78], [2.5, -4], [2.8, 6], [3.4, 0]],
    'body.r': [[0, 0], [.32, -3], [.9, 12], [1.2, 13.4], [1.48, 14], [slam, -3.4, 'in3'], [1.82, -1.4, 'out'], [2.1, -2], [2.6, .8], [3.4, 0]], 'body.sy': [[0, 1], [.32, .97], [.9, 1.025], [slam, .92, 'in3'], [1.84, .985, 'out'], [2.5, 1.01], [3.4, 1]], 'body.sx': [[0, 1], [.9, .99], [slam, 1.035, 'in3'], [1.84, 1.005, 'out'], [3.4, 1]],
    puff: [[0, 0], [.32, -.8], [1.2, 1.8], [1.5, 2.1], [slam, -1.6, 'in'], [2.4, .6], [3.4, 0]], turn: [[0, 0], [.9, .6], [1.48, .8], [slam, -.7, 'in'], [2.4, 0], [3.4, 0]], nod: [[0, 0], [.32, .9], [1, -1.2], [1.48, -1.4], [slam, 1.4, 'in'], [2.4, 0], [3.4, 0]],
    'neck.r': [[0, 0], [.34, -8], [1, 12], [1.48, 15], [slam + .02, -14, 'in3'], [1.86, -7, 'out'], [2.5, 3], [3.4, 0]], 'neck.x': [[0, 0], [.34, 40], [1, 14], [slam, -40, 'in'], [2.4, 0], [3.4, 0]],
    'head.r': [[0, 0], [.36, -8], [1.04, 10], [1.48, 14], [slam + .03, -16, 'in3'], [1.9, -4, 'out'], [2.6, 3], [3.4, 0]], 'jaw.r': [[0, 0], [.4, 14], [1, -6], [1.48, -14], [slam, 15, 'in3'], [1.9, 4], [2.4, 9], [3.4, 0]], 'tail.r': [[0, 0], [.4, 8], [1.1, -14], [1.48, -18], [slam + .04, 18, 'in'], [2.1, -8], [3.4, 0]],
    'eye.sy': [[0, 1], [.9, .7], [1.48, 1.2], [slam, .5, 'in'], [2.2, 1], [3.4, 1]], glow: [[0, 0], [.5, .3], [1.2, 1.4], [1.48, 2.8, 'in'], [slam, 3.2], [2, 1], [2.6, 0], [3.4, 0]],
    'slab-1.y': [[0, 0], [slam, 0], [1.76, -24, 'out'], [1.92, 0, 'in']], 'slab-2.y': [[0, 0], [slam, 0], [1.78, -28, 'out'], [1.96, 0, 'in']], 'slab-3.y': [[0, 0], [slam + .02, 0], [1.81, -28, 'out'], [2, 0, 'in']], 'slab-4.y': [[0, 0], [slam + .02, 0], [1.83, -22, 'out'], [2.02, 0, 'in']],
  }, walk('near-front', [[.42, slam, -30, 210, 1.5]], 3.4), walk('far-front', [[.4, slam - .01, -20, 200, 1.5]], 3.4), walk('far-hind', [[.5, slam - .02, 30, 34, 1.5], [2.3, 2.5, 0, 20]], 3.4)),
  moments: [[1.5, 'launch'], [hit, 'hit'], [2.5, 'recover']],
  holds: [[hit + .003, .16, .05]],
  effects: [
    flare(1.1, [0, 0], .8, { on: 'core', layer: 'back' }), flare(1.36, [0, 0], 1.3, { on: 'core', layer: 'back' }), ...rubble(1.1, [760, 960], 5, { layer: 'back', speed: 620, size: .4, spread: 50, seed: 30, seconds: .6, wide: 520 }),
    // 砸下來
    ripple(slam, 620, 1.05), crack(slam, 520, 1.7, 1.7, 988), crack(slam + .05, 130, 1.6, 1.2, 988), dust(slam, 820, 1, 1.4, 980), dust(slam, 400, -1, 1.2, 980), dust(slam + .04, 1380, 1, 1, 976),
    ...rubble(slam, [560, 940], 7, { layer: 'back', speed: 1350, size: .65, spread: 74, seed: 32, seconds: 1, wide: 420 }),
    // 岩刺一路刺過去
    rise('tooth', slam + .03, 250, .9, { tilt: -10, flip: true }), rise('fangs', slam + .07, 130, 1.05, { tilt: -12 }), rise('fangs', slam + .11, -10, 1.3, { tilt: -10 }), rise('spire', slam + .15, -130, 1.3, { tilt: -9, seconds: 1.15 }),
    rise('twin', hit - .02, target, 1.75, { tilt: -8, seconds: 1.4, y: 1006 }), rise('fangs', hit, target - 210, 1.35, { tilt: -18, seconds: 1.25 }), rise('fangs', hit + .04, target + 190, 1, { tilt: 10, seconds: 1.15, layer: 'front', y: 1016, extra: true }),
    ...impact(hit, [target, 640], 1.6, { layer: 'back' }), ripple(hit, target, 1.1),
    ...rubble(hit, [target, 860], 11, { layer: 'back', speed: 1850, size: .95, spread: 74, seed: 38, seconds: 1.3, wide: 240 }), dust(hit, target - 100, -1, 1.4, 984), dust(hit, target + 160, 1, 1.2, 984),
  ],
} satisfies BossAction;
