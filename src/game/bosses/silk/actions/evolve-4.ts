import type { BossAction, EffectSpec } from '../../types';
import { bite, burst, chain, crack, curtain, drift, dust, eyes, flare, gather, home, impact, look, puff, rear, ripple, roar, shards, spout, still, strand, weave, wheel } from '../silk';

const at = 2.2, stamp = 3.9, end = 5.3, call = roar(at, 3.5, 1.12), beats = [.9, 1.28] as const, squint = eyes([[.4, .12, 'in'], [1.9, .12], [at + .1, 1.22, 'out'], [end, 1]]);
const wait = {
  'body.x': [[.4, 14], [1.3, 12], [1.8, 16], [at, 14]], 'body.y': [[.2, -6], [.5, 90, 'in'], [.62, 78, 'out'], [.82, 90], [.92, 70, 'out'], [1.1, 90], [1.3, 58, 'out'], [1.54, 88], [at, 92]], 'body.r': [[.2, 1], [.5, -1.6, 'in'], [1.3, -1.2], [at, -2]], 'body.sy': [[.5, .95, 'in'], [.92, 1, 'out'], [1.08, .955], [1.3, 1.015, 'out'], [1.54, .955], [at, .945]],
  puff: [[.5, -1.4, 'in'], [.9, .8, 'out'], [1.1, -1.2], [1.28, 1.5, 'out'], [1.54, -1.3], [at, 1.8]], turn: [[.5, .4], [at, .3]], nod: [[.2, -.6], [.5, 1.4, 'in'], [at, 1.5]], 'waist.r': [[.22, 3], [.58, -6, 'in'], [at, -6]], 'head.r': [[.22, 5], [.58, -8, 'in'], [.74, -4, 'out'], [1.4, -7], [at, -8]], 'head.x': [[at, 6]], 'abdomen.r': [[.2, -4], [.58, 5, 'in'], [.76, 0, 'out'], [.96, -4, 'out'], [1.12, 2], [1.32, -6, 'out'], [1.56, 2], [at, -8]],
  ...bite([[.3, 10], [.6, -5, 'in'], [1.6, 4], [at, -6]]), ...look([[.3, 0], [at, 0]]), glow: [[.12, .8], [.42, -2.6, 'in'], [.86, -2.6], [.9, 1.1, 'out'], [1.08, -2], [1.24, -2], [1.28, 1.4, 'out'], [1.44, .4], [1.9, 1.4], [at, 1.9, 'in']], flare: [[at - .03, 0], [at, 1, 'in'], [at + .07, 1], [at + .22, 0, 'out']],
} as const;
const last = {
  'body.x': [[stamp - .2, 30], [stamp, -24, 'in']], 'body.y': [[stamp - .2, -16], [stamp, 48, 'in3'], [stamp + .18, 24, 'out']], 'body.r': [[stamp - .2, 4], [stamp, -2.4, 'in3'], [stamp + .18, -1, 'out']], 'body.sy': [[stamp - .2, 1.02], [stamp + .01, .955, 'in'], [stamp + .18, .985]], puff: [[stamp - .2, 1.6], [stamp, -1, 'in']], turn: [[stamp, -.7, 'in']], nod: [[stamp - .2, -1], [stamp, 1.2, 'in']],
  'waist.r': [[stamp - .18, 7], [stamp + .02, -6, 'in3'], [stamp + .22, -2, 'out']], 'head.r': [[stamp - .16, 9], [stamp + .04, -8, 'in3'], [stamp + .22, -3, 'out']], 'head.x': [[stamp, -6, 'in']], 'abdomen.r': [[stamp - .16, -6], [stamp + .08, 6, 'in3'], [stamp + .3, -2, 'io']], ...bite([[stamp - .14, 18], [stamp + .04, -5, 'in'], [stamp + .2, 12, 'out']]), glow: [[stamp, 1.6, 'in'], [stamp + .34, .9]],
} as const;
/** 頭頂上方，洞頂裂開的石頭一塊一塊掉下來。 */
const rubble = ([[.0, -80], [.12, 520], [.2, 1180], [.32, 220], [.4, 1500]] as const).map(([late, x], i): EffectSpec => ({ art: i % 2 ? 'shard-b' : 'shard-a', layer: i % 2 ? 'front' : 'back', at: [x, -460], from: at + .3 + late, seconds: 1, fly: [i % 2 ? 40 : -50, 300, 2300, i % 2 ? 220 : -190], ...i > 2 ? { extra: true as const } : {}, keys: { s: [[0, 1 + i % 3 * .25]], cut: [[0, 0], [.72, 0], [.95, 1, 'lin'], [1, 1]] } }));
// 最後一次換階「千絲萬劫」：八隻腳攤平、三顆眼睛都閉上，絲一層一層把洞窟蓋住；心跳兩下，光從絲裡炸開，身後展開整輪光冕。
// 最長的一聲怒嘯之後前腳重重踩下，洞頂跟著裂開，看得見外面的蝕日。
export default {
  name: '換階千絲', seconds: end, next: 'idle',
  keys: chain(still(wait, call, squint), wait, squint, call, last, home(4.9, call, { 'body.x': -.1, 'body.r': -.08, 'head.r': .16, 'fang-a.r': .1, 'fang-b.r': .1, 'pupil.x': .2, glow: .24 }), rear([[at + .01, 3.42, 130], [3.5, stamp, 180]], end), drift(end)),
  blink: [4.7],
  moments: [[at, 'launch'], [stamp, 'land'], [4.2, 'recover']],
  holds: [[at + .02, .14, .04], [stamp + .005, .06, .1]],
  morph: [at + .02, .34],
  effects: [
    ...beats.flatMap((from, i) => [ripple(from, 770, .7 + i * .25), flare(from, [0, 0], 1.3 + i * .5, { on: 'core', layer: 'back' })]), dust(.5, 200, -1, 1.1, 990), dust(.5, 1420, 1, 1.1, 990),
    ...curtain(.6, 160, 300, 1.15, { seconds: 1.7 }), ...curtain(.84, 1400, 340, 1.2, { seconds: 1.5, flip: true }), ...curtain(1.08, 640, 200, 1.1, { seconds: 1.25 }), ...curtain(1.3, 1080, 160, 1.05, { seconds: 1.05, flip: true, extra: true }), ...curtain(1.46, 360, 420, 1, { seconds: .9, layer: 'front' }), ...gather(1.2, 'core', 10, 700), weave(.6, 770, 3.4, 1.8),
    ...burst(at, 1.55), wheel(at + .02, [980, 260], 3.6, 1.6, { turn: 80 }), ...rubble, ...([[-300, -260], [1900, -200], [700, -620]] as const).map(([x, y], i) => strand(at + .1 + i * .03, [860, 340], [x, y], .8, { layer: 'back', seconds: .8 })),
    ...impact(stamp, [140, 960], 1.3, { layer: 'back', flat: .3, star: false }), ripple(stamp, 260, 1.2), crack(stamp, 300, 1.4, 1.6, 996), weave(stamp, 700, 3.7, 1.3), spout(stamp + .02, -220, 1.1, { tilt: -10 }), spout(stamp + .06, 1480, 1, { tilt: 10, flip: true }), dust(stamp, 0, -1, 1.5, 990), dust(stamp, 700, 1, 1.4, 990), ...shards(stamp, [200, 950], 7, { layer: 'back', speed: 1300, size: .5, spread: 72, seed: 45, wide: 360 }), puff(stamp + .06, [-60, 940], 1, { layer: 'front', drift: -120 }),
  ],
} satisfies BossAction;
