import type { BossAction } from '../../types';
import { burst, chain, chips, crack, dust, flakes, flare, freeze, gust, home, howl, impact, mist, ripple, spike, tails, walk } from '../ice';

const at = 1.5, roar = howl(at, 2.7, 1.1);
// 第二次換階「吹雪」：尾巴左右各甩一次，每甩一次就捲起一道更大的雪；第三次整把豎起來往下一拍，暴風雪從背後炸開，雪風從此跟著牠轉。
export default {
  name: '換階吹雪', seconds: 3.7, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, 14], [.46, -14, 'in'], [.76, 18], [.94, -16, 'in'], [1.3, 40], [at, 6, 'in']], 'body.y': [[0, 0], [.3, 24], [.46, -6, 'in'], [.76, 32], [.94, -8, 'in'], [1.3, 48], [1.36, 50], [at, 20, 'in3']], 'body.r': [[0, 0], [.3, -2], [.46, 2.4, 'in'], [.76, -2.6], [.94, 3, 'in'], [1.3, -3.6], [1.36, -3.8], [at, 0, 'in3']], 'body.sy': [[0, 1], [.3, .975], [.46, 1.01, 'in'], [.76, .97], [.94, 1.015, 'in'], [1.3, .95], [at, .99, 'in3']], 'body.sx': [[0, 1], [1.3, 1.015], [at, 1, 'in3']],
    puff: [[0, 0], [.3, .8], [.46, -.6, 'in'], [.76, 1.2], [.94, -.9, 'in'], [1.3, 2.2], [at, -.4, 'in']], turn: [[0, 0], [.3, -.6], [.46, .8, 'in'], [.76, -.8], [.94, 1, 'in'], [1.3, .3], [at, -.4, 'in']], nod: [[0, 0], [.3, .6], [.46, -.6, 'in'], [.76, .8], [.94, -.8, 'in'], [1.3, 1.3], [at, .4, 'in']],
    'head.r': [[0, 0], [.34, -6], [.5, 7, 'in'], [.8, -7], [.98, 9, 'in'], [1.34, -10], [at, -2, 'in3']], 'head.x': [[0, 0], [.96, -6], [1.3, 12], [at, -4, 'in']], 'head.y': [[0, 0], [at, 2]], 'jaw.r': [[0, 0], [.46, 8, 'in'], [.7, 4], [.94, 9, 'in'], [1.3, 12], [at, 0, 'in3']], 'near-ear.r': [[0, 0], [.34, 10], [.5, -4], [.8, 12], [.98, -4], [1.3, 18], [at, 4, 'in']], 'far-ear.r': [[0, 0], [.34, 9], [.5, -4], [.8, 11], [.98, -4], [1.3, 16], [at, 4, 'in']],
    glow: [[0, 0], [.46, 1, 'in'], [.7, .3], [.94, 1.2, 'in'], [1.16, .8], [at, 1.5, 'in']], 'eye.sy': [[0, 1], [.9, .6], [1.4, .5], [at + .1, 1.2, 'out'], [3.7, 1]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .05, 1], [at + .18, 0, 'out']],
  }, roar, home(3.3, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, glow: .2 }), tails([[0, 0, 0], [.28, -22, 4, 'out'], [.48, 15, 3, 'in'], [.76, -30, 7, 'out'], [.96, 18, 4, 'in'], [1.28, -44, 13, 'out'], [1.36, -46, 14], [at + .04, 17, -4, 'in3'], [at + .3, -20, 17, 'out'], [2.2, -13, 15], [2.7, -16, 14], [3.1, 6, -2], [3.7, 0, 0]], { late: .04 }), walk('near-front', [[1.04, at, 0, 70, 1.36]], 3.7), walk('far-front', [[1.02, at - .01, 0, 66, 1.36]], 3.7)),
  moments: [[at, 'launch'], [2.7, 'recover']],
  holds: [[at + .02, .1, .05]],
  morph: [at + .01, .32],
  effects: [
    gust(.44, [1240, 560], [-460, 60], .95, { seconds: .6, layer: 'back' }), mist(.48, [1180, 860], .7, { seconds: .7, drift: 90 }), dust(.48, 1100, 1, .8, 908), gust(.92, [1260, 480], [-720, 40], 1.25, { seconds: .65, layer: 'back' }), gust(.96, [900, 760], [-620, 20], 1, { seconds: .6 }), mist(.96, [1200, 860], 1, { seconds: .8, drift: 120 }), dust(.96, 1080, 1, 1, 908), ripple(.96, 1080, .5), crack(.96, 1080, 2, 1, 912), flare(1.24, [0, 0], 1.1, { on: 'tail', layer: 'back' }),
    ...flakes(.5, [900, 520], 8, { layer: 'back', wide: 420, high: 220, wind: -420, rise: -80, seconds: .8, size: .3, seed: 60, gap: .07 }),
    ...burst(at, 1.2), freeze(at + .03, 640, 2.4, 1.9), spike('wave', at + .04, 180, 1.2, { slide: -420, seconds: .9 }), spike('wave', at + .06, 1240, 1.2, { slide: 420, seconds: .9, flip: true }), spike('spire', at + .08, 60, .9, { tilt: -9, seconds: 1.5 }), spike('spire', at + .1, 1330, .95, { tilt: 9, flip: true, seconds: 1.5 }), spike('burst', at + .16, 560, .7, { layer: 'front', y: 942, extra: true }),
    ...impact(at, [1120, 620], 1.2, { layer: 'back' }), gust(at + .2, [1300, 240], [-1100, 60], 1.6, { seconds: .9, layer: 'back' }), gust(at + .36, [1200, 640], [-1050, -40], 1.3, { seconds: .9 }), gust(at + .6, [1300, 420], [-1100, 60], 1.4, { seconds: .9, layer: 'back', extra: true }), ...chips(at + .3, [700, 330], 6, { layer: 'back', speed: 1500, size: .45, spread: 50, seed: 64, seconds: 1.1, wide: 80 }), ...flakes(at + .2, [900, 460], 14, { wide: 620, high: 320, wind: -700, rise: -60, seconds: 1.1, size: .34, seed: 66, gap: .06 }),
  ],
} satisfies BossAction;
