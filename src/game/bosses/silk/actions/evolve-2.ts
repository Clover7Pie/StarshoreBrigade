import type { BossAction } from '../../types';
import { bite, burst, chain, drift, eyes, flare, home, look, puff, rear, roar, still, weave, wheel } from '../silk';

const at = 1.02, call = roar(at, 1.95), squint = eyes([[.6, .4], [at, .4], [at + .1, 1.15, 'out'], [2.8, 1]]);
const crouch = {
  'body.x': [[.6, 20], [.68, 14, 'lin'], [.75, 26, 'lin'], [.82, 14, 'lin'], [.89, 26, 'lin'], [at, 20]], 'body.y': [[.55, 36], [at, 50]], 'body.r': [[.6, -1.4], [at, -2]], 'body.sy': [[.6, .975], [at, .96]], puff: [[.6, 1.2], [at, 1.6]], turn: [[.5, .5], [at, .7]], nod: [[.5, 1.1], [at, 1.4]],
  'waist.r': [[at, -4]], 'head.r': [[.6, -5], [at, -7]], 'head.x': [[at, 6]], 'abdomen.r': [[.6, -5], [at, -10]], ...bite([[.5, -5], [at, -7]]), ...look([[.3, 0], [at, 0]]), glow: [[.4, -.5], [.6, .8, 'in'], [.7, .1], [.86, 1.3, 'in'], [.94, .6], [at, 1.9, 'in']],
  flare: [[at - .02, 0], [at, 1, 'in'], [at + .04, .95], [at + .15, 0, 'out']],
} as const;
// 第一次換階「捕獵蛛網」：伏低縮緊，魔眼越跳越亮；猛然撐起來示威，腳下鋪開一張網，背後也張起一輪。
export default {
  name: '換階蛛網', seconds: 2.8, next: 'idle',
  keys: chain(still(crouch, call, squint), crouch, squint, call, home(2.5, call, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'fang-a.r': .1, 'fang-b.r': .1, 'pupil.x': .2, glow: .2 }), rear([[at + .01, 2.1, 110]], 2.8), drift(2.8)),
  blink: [.2],
  moments: [[at, 'launch'], [1.95, 'recover']],
  holds: [[at + .02, .08, .06]],
  morph: [at + .01, .3],
  effects: [puff(.4, [300, 960], .6, { drift: 120 }), puff(.5, [1300, 960], .6, { drift: -120 }), ...burst(at, 1), weave(at + .02, 770, 3.3, 1.2), wheel(at + .04, [1200, 330], 1.9, 1, { turn: 70 }), flare(at + .1, [0, 0], .9, { on: 'gem' })],
} satisfies BossAction;
