import type { BossAction } from '../../types';
import { arm, burst, chain, flare, home, puff, rear, roar, shards, still, tail, twister } from '../sand';

const at = 1.02, call = roar(at, 1.95);
const crouch = {
  'body.x': [[.6, 22], [.68, 16, 'lin'], [.75, 28, 'lin'], [.82, 16, 'lin'], [.89, 28, 'lin'], [at, 22]], 'body.y': [[.55, 42], [at, 58]], 'body.r': [[.6, -1.4], [at, -2]], 'body.sy': [[.6, .97], [at, .95]], 'body.sx': [[at, 1.014]], puff: [[.6, 1.2], [at, 1.8]], turn: [[.5, .5], [at, .7]], nod: [[.5, 1.1], [at, 1.4]],
  'head.r': [[.6, -6], [at, -8]], 'head.x': [[at, 6]], 'fang-a.r': [[.5, -5], [at, -7]], 'fang-b.r': [[.5, 5], [at, 7]], glow: [[.4, -.5], [.6, .8, 'in'], [.7, .1], [.86, 1.3, 'in'], [.94, .6], [at, 1.9, 'in']], 'eye-far.sy': [[.6, .4], [at, .4], [at + .1, 1.2, 'out'], [2.8, 1]], 'eye-near.sy': [[.6, .4], [at, .4], [at + .1, 1.2, 'out'], [2.8, 1]],
  flare: [[at - .02, 0], [at, 1, 'in'], [at + .04, .95], [at + .15, 0, 'out']],
} as const;
// 第一次換階「流沙」：伏低縮起雙螯，寶石越跳越快；猛然撐起來示威，腳下的石磚化成流沙，兩邊拔起沙龍捲。
export default {
  name: '換階流沙', seconds: 2.8, next: 'idle',
  keys: chain(still(crouch, call), crouch, arm('near', [[.6, 7.5, -6, -6, 8], [at, 12.4, -7, -8, 10]]), arm('far', [[.6, -6, -4, -5, 8], [at, -8, -5, -6, 10]]), call, home(2.5, call, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'fang-a.r': .1, 'fang-b.r': .1, glow: .2 }), tail([[0, 'low'], [.6, [-18, 6, 10, -8, -4, 22]], [at, [-14, 9, 6, -16, -10, 34]], [at + .22, 'high', 'out3'], [1.5, [8, 12, 0, -4, -4, 18]], [1.95, 'high'], [2.4, 'low'], [2.8, 'low']], .012), rear([[at + .01, 2.1, 90]], 2.8)),
  blink: [.2],
  moments: [[at, 'launch'], [1.95, 'recover']],
  holds: [[at + .02, .08, .06]],
  morph: [at + .01, .3],
  effects: [puff(.4, [420, 880], .7, { drift: 120 }), puff(.5, [1400, 880], .7, { drift: -120 }), ...burst(at, 1), twister(at + .08, 60, 1.05, 1.1, -160), twister(at + .14, 1640, 1.15, 1.1, 150, { flip: true }), flare(at + .1, [0, 0], .9, { on: 'gem' }), ...shards(at + .3, [900, 820], 4, { layer: 'back', speed: 900, seed: 31, wide: 500 })],
} satisfies BossAction;
