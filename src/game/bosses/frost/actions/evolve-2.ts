import type { BossAction } from '../../types';
import { burst, chain, chips, flakes, flare, glass, home, howl, spike, tails, walk } from '../ice';

const at = 1.02, roar = howl(at, 1.95);
// 第一次換階「冰鏡」：伏低憋氣，身上的冰一明一暗越跳越快；猛然仰頭長嚎，背上竄出冰晶，幾面冰鏡在身邊翻開。
export default {
  name: '換階冰鏡', seconds: 2.8, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 22], [.68, 16, 'lin'], [.75, 28, 'lin'], [.82, 16, 'lin'], [.89, 28, 'lin'], [at, 22]], 'body.y': [[0, 0], [.55, 42], [at, 56]], 'body.r': [[0, 0], [.6, -1.8], [at, -2.6]], 'body.sy': [[0, 1], [.6, .97], [at, .95]], 'body.sx': [[0, 1], [at, 1.015]],
    puff: [[0, 0], [.6, 1.2], [at, 1.8]], turn: [[0, 0], [.5, .5], [at, .7]], nod: [[0, 0], [.5, 1.1], [at, 1.4]],
    'head.r': [[0, 0], [.6, -7], [at, -10]], 'head.x': [[0, 0], [.6, 12], [at, 18]], 'head.y': [[0, 0], [at, 4]], 'jaw.r': [[0, 0], [.5, 11], [at, 12]], 'near-ear.r': [[0, 0], [.6, 14], [at, 18]], 'far-ear.r': [[0, 0], [.6, 12], [at, 16]],
    glow: [[0, 0], [.4, -.5], [.6, .8, 'in'], [.7, .1], [.86, 1.3, 'in'], [.94, .6], [at, 1.9, 'in']], 'eye.sy': [[0, 1], [.6, .4], [at, .4], [at + .1, 1.2, 'out'], [2.8, 1]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .04, .95], [at + .15, 0, 'out']],
  }, roar, home(2.5, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, glow: .2 }), tails([[0, 0, 0], [.6, 11, -11], [at, 14, -14], [at + .22, -16, 16, 'out3'], [1.5, -11, 13], [1.95, -13, 12], [2.3, 5, -2], [2.8, 0, 0]]), walk('near-front', [[at + .01, 1.32, 0, 80]], 2.8), walk('far-front', [[at + .02, 1.3, 0, 76]], 2.8)),
  blink: [.2],
  moments: [[at, 'launch'], [1.95, 'recover']],
  holds: [[at + .02, .08, .06]],
  morph: [at + .01, .3],
  effects: [
    ...flakes(.36, [640, 860], 8, { layer: 'back', wide: 520, high: 30, wind: 20, rise: -480, seconds: .8, seed: 50, gap: .06 }),
    ...burst(at, 1), glass(at + .1, [250, 220], .6, .95, { tilt: -10 }), glass(at + .18, [980, 130], .66, .95, { tilt: 9 }), ...chips(at + .96, [250, 220], 3, { speed: 500, size: .34, seed: 31, seconds: .7 }), ...chips(at + 1.04, [980, 130], 3, { speed: 500, size: .34, seed: 32, seconds: .7 }), flare(at + .12, [250, 220], .7), flare(at + .2, [980, 130], .7),
    spike('burst', at + .06, 1330, .8, { tilt: 8, flip: true, seconds: 1.2 }), spike('burst', at + .1, 20, .75, { tilt: -8, seconds: 1.2 }), spike('burst', at + .14, 300, .5, { layer: 'front', y: 940, extra: true }), spike('burst', at + .2, 1140, .5, { layer: 'front', y: 940, extra: true }),
  ],
} satisfies BossAction;
