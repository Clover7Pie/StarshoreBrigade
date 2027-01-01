import type { BossAction } from '../../types';
import { bite, burst, chain, coil, drift, eyes, flare, gather, home, look, puff, rear, roar, still, weave, wheel } from '../silk';

const at = 1.5, call = roar(at, 2.6, 1.06), squint = eyes([[.5, .3], [at, .35], [at + .1, 1.2, 'out'], [3.5, 1]]);
const twist = {
  'body.x': [[.3, 20], [.62, -14], [.94, 24], [1.26, -10], [at, 14]], 'body.y': [[.4, 30], [.94, 40], [at, 54]], 'body.r': [[.3, 1.6], [.62, -2], [.94, 1.8], [1.26, -2], [at, -2.4]], 'body.sy': [[.6, .98], [at, .955]], puff: [[.6, 1], [at, 1.8]], turn: [[.3, 1], [.62, -1], [.94, 1], [1.26, -.8], [at, .4]], nod: [[.5, .8], [at, 1.4]],
  'waist.r': [[.3, 3], [.62, -5], [.94, 2], [at, -6]], 'head.r': [[.34, 4], [.66, -5], [.98, 4], [at, -8]], 'head.x': [[at, 6]], 'abdomen.r': [[.36, 4], [.68, -7], [1, 2], [at, -13]], ...bite([[.5, -5], [at, -7]]), ...look([[.3, 60, 'io'], [.62, -60, 'io'], [.94, 60, 'io'], [1.26, -40, 'io'], [at, 0]]), glow: [[.4, .6], [.6, 0], [.94, 1.2, 'in'], [1.1, .5], [at, 2, 'in']],
  flare: [[at - .02, 0], [at, 1, 'in'], [at + .05, .95], [at + .17, 0, 'out']],
} as const;
// 第二次換階「命運纏繞」：身體左右扭著，一圈圈絲從腳邊往上捲、把自己裹在光裡；爆開時背上長出刺冠，絲帶往後飛揚。
export default {
  name: '換階纏繞', seconds: 3.5, next: 'idle',
  keys: chain(still(twist, call, squint), twist, squint, call, home(3.2, call, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'fang-a.r': .1, 'fang-b.r': .1, 'pupil.x': .2, glow: .2 }), rear([[at + .01, 2.76, 124]], 3.5), drift(3.5)),
  blink: [.1],
  moments: [[at, 'launch'], [2.6, 'recover']],
  holds: [[at + .02, .1, .05]],
  morph: [at + .01, .32],
  effects: [...gather(.3, 'core', 8, 620), ...coil(.3, [770, 900], 3.1, at, { rise: -30 }), ...coil(.62, [820, 660], 2.8, at, { rise: 0, turn: -1 }), ...coil(.94, [860, 420], 2.3, at, { rise: 30, extra: true }), ...burst(at, 1.2), weave(at + .02, 770, 3.5, 1.4), wheel(at + .04, [1150, 330], 2.5, 1.1, { turn: 90 }), flare(at + .12, [0, 0], 1.4, { on: 'core' }), puff(at + .2, [200, 940], .9, { drift: -120, layer: 'front' }), puff(at + .24, [1420, 930], .9, { drift: 120 })],
} satisfies BossAction;
