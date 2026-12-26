import type { BossAction } from '../../types';
import { arm, burst, chain, crack, dust, flare, gather, gust, home, impact, puff, rear, ripple, roar, shards, spout, still, tail, twister } from '../sand';

const plant = .74, at = 1.5, call = roar(at, 2.6, 1.08);
const crouch = {
  'body.x': [[.4, 24], [plant, -14, 'in'], [1.1, -8], [1.2, -14, 'lin'], [1.28, 0, 'lin'], [1.36, -14, 'lin'], [at, -4, 'lin']], 'body.y': [[.4, -4], [plant, 58, 'in3'], [.88, 42, 'out'], [at, 66]], 'body.r': [[.4, 1.8], [plant, -2.8, 'in3'], [.9, -1.8, 'out'], [at, -2.4]], 'body.sy': [[.4, 1.012], [plant, .95, 'in3'], [.9, .98, 'out'], [at, .945]], 'body.sx': [[plant, 1.014, 'in3'], [at, 1.016]],
  puff: [[.4, 1.2], [plant, -1], [at, 2]], turn: [[.4, .5], [plant, -.5], [at, .4]], nod: [[.4, -.9], [plant, 1.2, 'in3'], [at, 1.4]], 'head.r': [[.4, 7], [plant, -8, 'in3'], [at, -8]], 'head.x': [[at, 6]], 'fang-a.r': [[.4, 12], [plant, -6, 'in'], [at, -6]], 'fang-b.r': [[.4, -12], [plant, 6, 'in'], [at, 6]],
  glow: [[.4, .8], [plant, 1.4, 'in'], [.9, .1], [1.1, 1.3, 'in'], [1.2, .5], [1.36, 1.7, 'in'], [1.42, 1], [at, 2.2, 'in']], 'eye-far.sy': [[1, .35], [at, .35], [at + .1, 1.2, 'out'], [3.6, 1]], 'eye-near.sy': [[1, .35], [at, .35], [at + .1, 1.2, 'out'], [3.6, 1]], flare: [[at - .03, 0], [at, 1, 'in'], [at + .05, 1], [at + .18, 0, 'out']],
} as const;
// 第二次換階「沙暴」：尾針插進地裡，把底下的金砂一口一口抽上來；全身鼓起、猛然拔出，三支針揚起滿天金砂，背甲長出新的尖角。
export default {
  name: '換階沙暴', seconds: 3.6, next: 'idle',
  keys: chain(still(crouch, call), crouch, arm('near', [[.4, 14, 2, 12, -10], [plant, 12.1, -6, -6, 9, 'in3'], [at, 14.7, -7, -8, 10]]), arm('far', [[.4, 13, 4, 12, -10], [plant, -7, -4, -5, 9, 'in3'], [at, -8, -5, -7, 10]]), call, home(3.24, call, { 'body.x': -.18, 'body.y': -.1, 'body.r': -.1, 'head.r': .14, 'fang-a.r': .1, 'fang-b.r': .1, glow: .2 }), tail([[0, 'low'], [.44, 'back'], [plant, 'plant', 'in3'], [1.1, [-30, 4, 15, -2, 1, -10]], [at - .04, 'plant'], [at + .22, 'sky', 'out3'], [2, [21, 33, 4, -14, -14, 40]], [2.6, 'high'], [3.2, 'low'], [3.6, 'low']], .012), rear([[.2, plant, 66], [at + .01, 2.76, 96]], 3.6)),
  blink: [.2],
  moments: [[at, 'launch'], [2.6, 'recover']],
  holds: [[plant + .003, .05, .08], [at + .02, .1, .05]],
  morph: [at + .01, .32],
  effects: [
    ...impact(plant, [220, 850], .8, { layer: 'back', flat: .3, star: false }), crack(plant, 220, 1.8, 1.1, 916), spout(plant, 210, .7), ...shards(plant, [220, 860], 4, { speed: 1000, size: .46, seed: 61 }), ripple(1.1, 940, .7), ripple(1.36, 940, .9), ...gather(.86, 'gem', 10, 520), flare(1.1, [0, 0], .8, { on: 'gem' }), flare(1.36, [0, 0], 1.1, { on: 'gem' }),
    ...burst(at, 1.2), spout(at + .06, 60, 1.2, { tilt: -10, seconds: 1.1 }), spout(at + .1, 1720, 1.2, { tilt: 10, flip: true, seconds: 1.1 }), twister(at + .1, 200, 1.4, 1.3, -260), twister(at + .16, 1560, 1.5, 1.3, 240, { flip: true }), flare(at + .16, [0, 0], 1.6, { on: 'gem', layer: 'back' }),
    gust(at + .3, [1400, 200], [-1300, 60], 1.1, { seconds: .95, layer: 'back' }), gust(at + .55, [1300, 560], [-1200, 20], .95, { seconds: .9, extra: true }), puff(at + .3, [900, 260], 1.8, { seconds: 1.3 }), dust(at, 700, -1, 1.2, 910),
  ],
} satisfies BossAction;
