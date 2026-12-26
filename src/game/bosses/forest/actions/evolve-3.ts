import type { BossAction } from '../../types';
import { burst, chain, clods, crack, dust, flare, grow, home, howl, impact, ripple, walk } from '../wood';

const at = 1.5, roar = howl(at, 2.7, 1.12);
// 第二次換階「甦醒」：前蹄連踏兩下，每踏一下樹根就往外裂得更遠；第三下人立起來整個砸落，兩側的古樹同時破土。
export default {
  name: '換階甦醒', seconds: 3.7, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, 14], [.46, -14, 'in'], [.76, 18], [.94, -16, 'in'], [1.3, 48], [at, 6, 'in']], 'body.y': [[0, 0], [.3, -24], [.46, 30, 'in'], [.76, -22], [.94, 40, 'in'], [1.3, -56], [1.36, -60], [at, 72, 'in3']], 'body.r': [[0, 0], [.3, 4], [.46, -1.6, 'in'], [.76, 6.4], [.94, -2.2, 'in'], [1.3, 14], [1.36, 14.4], [at, -3.4, 'in3']], 'body.sy': [[0, 1], [.46, .98, 'in'], [.94, .97, 'in'], [1.3, 1.02], [at, .94, 'in3']], 'body.sx': [[0, 1], [.94, 1.01, 'in'], [at, 1.025, 'in3']],
    puff: [[0, 0], [.3, .8], [.46, -.6, 'in'], [.76, 1.2], [.94, -.9, 'in'], [1.3, 2], [at, -1.4, 'in']], turn: [[0, 0], [.76, .5], [1.3, .7], [at, -.4, 'in']], nod: [[0, 0], [.3, -.6], [.46, .8, 'in'], [.76, -.8], [.94, 1, 'in'], [1.3, -1.2], [at, 1.4, 'in']],
    'neck.r': [[0, 0], [.32, 4], [.48, -5, 'in'], [.78, 5], [.96, -7, 'in'], [1.32, 6], [at, -9, 'in3']], 'neck.x': [[0, 0], [.96, 8], [1.3, 6], [at, -10, 'in']], 'neck.y': [[0, 0], [at, 4]], 'head.r': [[0, 0], [.34, 4], [.5, -7, 'in'], [.8, 5], [.98, -9, 'in'], [1.34, 3], [at, -9, 'in3']], 'jaw.r': [[0, 0], [.46, 11, 'in'], [.7, 2], [.94, 12, 'in'], [1.3, -7], [at, 12, 'in3']], 'tail.r': [[0, 0], [.32, -12], [.5, 13, 'in'], [.8, -14], [.98, 16, 'in'], [1.32, -20], [at, 18, 'in']],
    glow: [[0, 0], [.46, 1.2, 'in'], [.7, .3], [.94, 2, 'in'], [1.16, .8], [at, 3.2, 'in']], 'eye.sy': [[0, 1], [.9, .6], [1.4, .5], [at + .1, 1.25, 'out'], [3.7, 1]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .05, 1], [at + .18, 0, 'out']],
  }, roar, home(3.4, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, 'tail.r': .18, glow: .2 }), walk('near-front', [[.12, .46, 0, 96], [.56, .94, 0, 130], [1.04, at, 0, 190, 1.36]], 3.7), walk('far-front', [[.1, .45, 0, 90], [.54, .93, 0, 124], [1.02, at - .01, 0, 200, 1.36]], 3.7)),
  moments: [[at, 'launch'], [2.7, 'recover']],
  holds: [[at + .02, .1, .05]],
  morph: [at + .01, .32],
  effects: [
    ripple(.46, 520, .45), crack(.46, 500, 1.6, .9, 996), dust(.46, 380, -1, .7, 990), grow('sprout', .5, 300, .6, { seconds: 1 }), ripple(.94, 520, .6), crack(.94, 420, 2, 1.2, 998), dust(.94, 380, -1, .9, 990), dust(.94, 700, 1, .8, 990), grow('claw', .97, 180, .5, { seconds: 1 }), grow('claw', 1, 1500, .5, { seconds: 1, flip: true }), flare(1.2, [0, 0], 1.1, { on: 'core', layer: 'back' }),
    ...clods(.94, [520, 960], 4, { layer: 'back', speed: 900, size: .42, spread: 66, seed: 60, seconds: .7, wide: 240 }),
    ...burst(at, 1.2), grow('tree', at + .03, 40, 1.2, { tilt: -6, seconds: 1.8 }), grow('tree', at + .06, 1600, 1.3, { tilt: 5, seconds: 1.8, flip: true }), grow('claw', at + .1, -200, .8, { tilt: -10, seconds: 1.4 }), grow('claw', at + .12, 1330, .6, { tilt: 6, seconds: 1.5, flip: true, extra: true }),
    ...impact(at, [520, 920], 1.2, { layer: 'back', flat: .3, star: false }),
  ],
} satisfies BossAction;
