import type { BossAction } from '../../types';
import { burst, chain, embers, home, howl, pool, spout, walk } from '../fire';

const at = 1.02, roar = howl(at, 1.95);
// 第一次換階「熔岩吐息」：伏低憋氣，裂縫一明一暗越跳越快；猛然仰頭咆哮，背上的晶體一根根竄出來，腳邊冒出熔岩。
export default {
  name: '換階熔岩吐息', seconds: 2.8, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 22], [.68, 16, 'lin'], [.75, 28, 'lin'], [.82, 16, 'lin'], [.89, 28, 'lin'], [at, 22]], 'body.y': [[0, 0], [.55, 44], [at, 58]], 'body.r': [[0, 0], [.6, -1.4], [at, -2]], 'body.sy': [[0, 1], [.6, .97], [at, .945]], 'body.sx': [[0, 1], [at, 1.02]],
    puff: [[0, 0], [.6, 1.2], [at, 1.8]], turn: [[0, 0], [.5, .5], [at, .7]], nod: [[0, 0], [.5, 1.1], [at, 1.4]],
    'head.r': [[0, 0], [.6, -5], [at, -7]], 'head.x': [[0, 0], [.6, 12], [at, 18]], 'head.y': [[0, 0], [at, 4]], 'jaw.r': [[0, 0], [.5, 8], [at, 10]], 'tail.r': [[0, 0], [at, 12]],
    glow: [[0, 0], [.4, -.5], [.6, .8, 'in'], [.7, .1], [.86, 1.3, 'in'], [.94, .6], [at, 1.9, 'in']], 'eye.sy': [[0, 1], [.6, .4], [at, .4], [at + .1, 1.2, 'out'], [2.8, 1]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .04, .95], [at + .15, 0, 'out']],
  }, roar, home(2.55, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, 'tail.r': .18, glow: .2 }), walk('near-front', [[at + .01, 1.32, 0, 84]], 2.8), walk('far-front', [[at + .02, 1.3, 0, 80]], 2.8)),
  blink: [.2],
  moments: [[at, 'launch'], [1.95, 'recover']],
  holds: [[at + .02, .08, .06]],
  morph: [at + .01, .3],
  effects: [
    ...embers(.36, [820, 860], 8, { layer: 'back', wide: 520, high: 30, wind: 10, seconds: .8, seed: 50, gap: .06 }),
    ...burst(at, 1), pool(at + .04, 800, 1.7, 1.6), spout('geyser', at + .06, 1480, .75, { tilt: 7, flip: true }), spout('geyser', at + .1, 170, .7, { tilt: -7 }), spout('splash', at + .14, 420, .6, { layer: 'front', y: 940 }), spout('splash', at + .2, 1240, .6, { layer: 'front', y: 940, extra: true }),
  ],
} satisfies BossAction;
