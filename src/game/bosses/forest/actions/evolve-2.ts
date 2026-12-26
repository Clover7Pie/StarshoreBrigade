import type { BossAction } from '../../types';
import { burst, chain, drift, grow, home, howl, walk } from '../wood';

const at = 1.02, roar = howl(at, 1.95);
// 第一次換階「蔓生」：低頭憋住，石徽一明一暗越跳越快；猛然仰頭長鳴，角上抽出新枝，藤蔓爬滿全身。
export default {
  name: '換階蔓生', seconds: 2.8, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 22], [.68, 16, 'lin'], [.75, 28, 'lin'], [.82, 16, 'lin'], [.89, 28, 'lin'], [at, 22]], 'body.y': [[0, 0], [.55, 46], [at, 60]], 'body.r': [[0, 0], [.6, -2.4], [at, -3.2]], 'body.sy': [[0, 1], [.6, .975], [at, .955]], 'body.sx': [[0, 1], [at, 1.02]],
    puff: [[0, 0], [.6, 1], [at, 1.5]], turn: [[0, 0], [.5, .5], [at, .7]], nod: [[0, 0], [.5, 1.1], [at, 1.4]],
    'neck.r': [[0, 0], [.6, -5], [at, -8]], 'neck.x': [[0, 0], [.6, 12], [at, 18]], 'neck.y': [[0, 0], [at, 8]], 'head.r': [[0, 0], [.6, -6], [at, -9]], 'jaw.r': [[0, 0], [.5, 11], [at, 13]], 'tail.r': [[0, 0], [at, 14]],
    glow: [[0, 0], [.4, -.5], [.6, .8, 'in'], [.7, .1], [.86, 1.6, 'in'], [.94, .6], [at, 2.6, 'in']], 'eye.sy': [[0, 1], [.6, .4], [at, .4], [at + .1, 1.2, 'out'], [2.8, 1]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .04, .95], [at + .15, 0, 'out']],
  }, roar, home(2.55, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, 'tail.r': .18, glow: .2 }), walk('near-front', [[at + .01, 1.32, 0, 96]], 2.8), walk('far-front', [[at + .02, 1.3, 0, 90]], 2.8)),
  blink: [.2],
  moments: [[at, 'launch'], [1.95, 'recover']],
  holds: [[at + .02, .08, .06]],
  morph: [at + .01, .3],
  effects: [
    ...drift('leaf', .4, [820, 900], 6, { layer: 'back', wind: 40, rise: -620, wide: 520, high: 60, seconds: .8, size: .4, seed: 50, gap: .06 }),
    ...burst(at, 1), grow('vine', at + .06, 1500, 1, { tilt: 8, flip: true, seconds: 1.3 }), grow('vine', at + .08, 190, .9, { tilt: -6, seconds: 1.2 }), grow('sprout', at + .16, 420, .8, { seconds: 1.3, layer: 'front', y: 1016 }), grow('sprout', at + .2, 1240, .8, { seconds: 1.3, layer: 'front', y: 1018, extra: true }),
  ],
} satisfies BossAction;
