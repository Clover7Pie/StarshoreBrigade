import type { BossAction } from '../../types';
import { boom, burst, chain, gather, home, howl, spout, walk, wings, within } from '../moon';

const at = 1.06, end = 2.9, roar = howl(at, 2);
// 第一次換階「霜月」：伏低把翅膀收緊，星屑往月冠聚；猛然仰頭張翅，背上和尾巴竄出一叢叢霜晶，腳邊結出一圈冰環。
export default {
  name: '換階霜月', seconds: end, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 20], [.68, 15, 'lin'], [.75, 25, 'lin'], [.82, 15, 'lin'], [.89, 25, 'lin'], [at, 20]], 'body.y': [[0, 0], [.55, 44], [at, 60]], 'body.r': [[0, 0], [.6, -1.4], [at, -2.2]], 'body.sy': [[0, 1], [.6, .97], [at, .95]], 'body.sx': [[0, 1], [at, 1.016]],
    puff: [[0, 0], [.6, 1.2], [at, 1.8]], turn: [[0, 0], [.5, .5], [at, .7]], nod: [[0, 0], [.5, 1.1], [at, 1.4]], 'neck.r': [[0, 0], [.6, -9], [at, -12]], 'head.r': [[0, 0], [.6, -5], [at, -8]], 'head.x': [[0, 0], [at, 6]], 'jaw.r': [[0, 2], [.5, 8], [at, 10]], 'tail-1.r': [[0, 0], [at, 9]], 'tail-2.r': [[0, 0], [at, 13]],
    glow: [[0, 0], [.4, -.4], [.6, .8, 'in'], [.7, .1], [.86, 1.3, 'in'], [.94, .6], [at, 1.9, 'in']], 'eye.sy': [[0, 1], [.6, .4], [at, .4], [at + .1, 1.2, 'out'], [end, 1]], flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .04, .95], [at + .15, 0, 'out']],
  }, roar, home(2.62, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, 'tail-2.r': .18, glow: .2 }), wings([[0, 0, .06], [.6, -.3, .7], [at, -.4, .85], [at + .15, 1.2, 0, 'out3'], [2, 1, 0], [end, 0, .06]]), walk('near-front', [[at + .01, 1.34, 0, 80]], end), walk('far-front', [[at + .02, 1.32, 0, 76]], end)),
  blink: [.2],
  moments: [[at, 'launch'], [2, 'recover']],
  holds: [[at + .02, .08, .06]],
  morph: [at + .01, .3],
  effects: within(end, [
    ...gather(.3, 'crown', 12, { gap: .05 }), ...burst(at, 1), boom(at + .04, [230, 940], .6, { layer: 'back' }), boom(at + .08, [1300, 930], .6, { layer: 'back' }), spout('burst', at + .1, 120, .6, { tilt: -7 }), spout('burst', at + .14, 1420, .62, { tilt: 7, flip: true }), spout('wave', at + .06, 330, .6, { slide: -260, seconds: .8, extra: true }),
  ]),
} satisfies BossAction;
