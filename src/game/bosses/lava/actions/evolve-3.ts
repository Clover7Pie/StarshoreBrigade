import type { BossAction } from '../../types';
import { burst, chain, crack, drops, dust, embers, flare, home, howl, impact, pool, ripple, rocks, smoke, spout, walk } from '../fire';

const at = 1.5, roar = howl(at, 2.7, 1.12);
// 第二次換階「火山噴發」：前爪連砸兩下，每砸一下裂縫就往外亮得更遠；第三下整個撐起來砸落，背上長出火山口，兩側的地面同時噴發。
export default {
  name: '換階火山噴發', seconds: 3.7, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, 14], [.46, -14, 'in'], [.76, 18], [.94, -16, 'in'], [1.3, 44], [at, 6, 'in']], 'body.y': [[0, 0], [.3, -14], [.46, 34, 'in'], [.76, -14], [.94, 44, 'in'], [1.3, -34], [1.36, -38], [at, 72, 'in3']], 'body.r': [[0, 0], [.3, 5], [.46, -1.2, 'in'], [.76, 7], [.94, -1.8, 'in'], [1.3, 12], [1.36, 12.6], [at, -2.6, 'in3']], 'body.sy': [[0, 1], [.46, .97, 'in'], [.94, .96, 'in'], [1.3, 1.02], [at, .93, 'in3']], 'body.sx': [[0, 1], [.94, 1.01, 'in'], [at, 1.03, 'in3']],
    puff: [[0, 0], [.3, .8], [.46, -.6, 'in'], [.76, 1.2], [.94, -.9, 'in'], [1.3, 2], [at, -1.4, 'in']], turn: [[0, 0], [.76, .5], [1.3, .7], [at, -.4, 'in']], nod: [[0, 0], [.3, -.6], [.46, .8, 'in'], [.76, -.8], [.94, 1, 'in'], [1.3, -1.2], [at, 1.4, 'in']],
    'head.r': [[0, 0], [.34, 7], [.5, -5, 'in'], [.8, 9], [.98, -7, 'in'], [1.34, 12], [at, -8, 'in3']], 'head.x': [[0, 0], [.96, -6], [1.3, 8], [at, -8, 'in']], 'head.y': [[0, 0], [at, 2]], 'jaw.r': [[0, 0], [.46, 8, 'in'], [.7, -4], [.94, 8, 'in'], [1.3, -16], [at, 8, 'in3']], 'tail.r': [[0, 0], [.32, 9], [.5, -10, 'in'], [.8, 11], [.98, -13, 'in'], [1.32, 15], [at, -18, 'in']],
    glow: [[0, 0], [.46, 1, 'in'], [.7, .3], [.94, 1.2, 'in'], [1.16, .8], [at, 1.5, 'in']], 'eye.sy': [[0, 1], [.9, .6], [1.4, .5], [at + .1, 1.25, 'out'], [3.7, 1]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .05, 1], [at + .18, 0, 'out']],
  }, roar, home(3.4, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, 'tail.r': .18, glow: .2 }), walk('near-front', [[.12, .46, 0, 100], [.56, .94, 0, 130], [1.04, at, 0, 180, 1.36]], 3.7), walk('far-front', [[.1, .45, 0, 104], [.54, .93, 0, 134], [1.02, at - .01, 0, 190, 1.36]], 3.7)),
  moments: [[at, 'launch'], [2.7, 'recover']],
  holds: [[at + .02, .1, .05]],
  morph: [at + .01, .32],
  effects: [
    ripple(.46, 500, .45), crack(.46, 480, 1.6, .9, 912), dust(.46, 360, -1, .7, 908), spout('splash', .5, 260, .5, { seconds: .8 }), ripple(.94, 500, .6), crack(.94, 400, 2, 1.2, 914), dust(.94, 360, -1, .9, 908), dust(.94, 700, 1, .8, 908), spout('geyser', .97, 180, .6, { seconds: .8, tilt: -6 }), spout('geyser', 1, 1480, .6, { seconds: .8, flip: true, tilt: 6 }), flare(1.2, [0, 0], 1.1, { on: 'back', layer: 'back' }),
    ...rocks(.94, [500, 880], 4, { layer: 'back', speed: 900, size: .4, spread: 66, seed: 60, seconds: .7, wide: 240 }),
    ...burst(at, 1.2), pool(at + .03, 800, 2.1, 1.9), spout('geyser', at + .04, 20, 1.5, { tilt: -7, seconds: 1.3 }), spout('geyser', at + .07, 1600, 1.6, { tilt: 7, seconds: 1.3, flip: true }), spout('blade', at + .1, 260, .8, { tilt: -8, seconds: 1.5 }), spout('blade', at + .12, 1360, .8, { tilt: 8, flip: true, seconds: 1.5 }), spout('splash', at + .16, 640, .8, { layer: 'front', y: 942, extra: true }),
    ...impact(at, [500, 860], 1.2, { layer: 'back', flat: .3, star: false }), ...drops(at + .3, [860, 330], 6, { layer: 'back', speed: 1500, size: .5, spread: 50, seed: 64, seconds: 1.1, wide: 80 }), smoke(at + .3, [860, 240], 1.4, { seconds: 1.5 }), ...embers(at + .4, [800, 760], 10, { wide: 700, high: 160, seed: 66, gap: .07 }),
  ],
} satisfies BossAction;
