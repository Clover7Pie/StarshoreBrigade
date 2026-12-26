import type { BossAction } from '../../types';
import { arm, boom, burst, chain, crack, dust, flare, gather, gust, home, impact, puff, rear, ripple, roar, shards, spout, still, sunwheel, surge, tail, twister, vortex } from '../sand';

const at = 2.2, stamp = 3.9, call = roar(at, 3.5, 1.12), beats = [.9, 1.28] as const;
const wait = {
  'body.x': [[.4, 16], [1.3, 14], [1.8, 18], [at, 16]], 'body.y': [[.2, -6], [.5, 84, 'in'], [.62, 72, 'out'], [.82, 84], [.92, 66, 'out'], [1.1, 84], [1.3, 55, 'out'], [1.54, 82], [at, 87]], 'body.r': [[.2, 1], [.5, -2, 'in'], [1.3, -1.6], [at, -2.4]], 'body.sy': [[.5, .94, 'in'], [.92, 1, 'out'], [1.08, .95], [1.3, 1.015, 'out'], [1.54, .95], [at, .94]], 'body.sx': [[.5, 1.014, 'in'], [at, 1.018]],
  puff: [[.5, -1.4, 'in'], [.9, .8, 'out'], [1.1, -1.2], [1.28, 1.5, 'out'], [1.54, -1.3], [at, 2]], turn: [[.5, .4], [at, .3]], nod: [[.2, -.6], [.5, 1.4, 'in'], [at, 1.5]], 'head.r': [[.22, 5], [.58, -8, 'in'], [.74, -4, 'out'], [1.4, -7], [at, -8]], 'head.x': [[at, 6]],
  'fang-a.r': [[.3, 10], [.6, -5, 'in'], [1.6, 4], [at, -6]], 'fang-b.r': [[.3, -10], [.6, 5, 'in'], [1.6, -4], [at, 6]], glow: [[.12, .8], [.42, -2.6, 'in'], [.86, -2.6], [.9, 1.1, 'out'], [1.08, -2], [1.24, -2], [1.28, 1.4, 'out'], [1.44, .4], [1.9, 1.4], [at, 1.9, 'in']],
  'eye-far.sy': [[.4, .15, 'in'], [1.9, .15], [at + .1, 1.25, 'out'], [5.2, 1]], 'eye-near.sy': [[.4, .15, 'in'], [1.9, .15], [at + .1, 1.25, 'out'], [5.2, 1]], flare: [[at - .03, 0], [at, 1, 'in'], [at + .07, 1], [at + .22, 0, 'out']],
} as const;
const last = {
  'body.x': [[stamp - .2, 34], [stamp, -28, 'in']], 'body.y': [[stamp - .2, -8], [stamp, 54, 'in3'], [stamp + .18, 28, 'out']], 'body.r': [[stamp - .2, 3.4], [stamp, -2.6, 'in3'], [stamp + .18, -1, 'out']], 'body.sy': [[stamp - .2, 1.02], [stamp + .01, .95, 'in'], [stamp + .18, .985]], 'body.sx': [[stamp + .01, 1.016, 'in'], [stamp + .18, 1]], puff: [[stamp - .2, 1.8], [stamp, -1, 'in']], turn: [[stamp, -.7, 'in']], nod: [[stamp - .2, -1], [stamp, 1.2, 'in']],
  'head.r': [[stamp - .16, 9], [stamp + .04, -8, 'in3'], [stamp + .22, -3, 'out']], 'head.x': [[stamp, -6, 'in']], 'fang-a.r': [[stamp - .14, 18], [stamp + .04, -5, 'in'], [stamp + .2, 12, 'out']], 'fang-b.r': [[stamp - .14, -18], [stamp + .04, 5, 'in'], [stamp + .2, -12, 'out']], glow: [[stamp, 1.6, 'in'], [stamp + .34, .9]],
} as const;
// 最後一次換階「沙海」：八隻腳攤平、光全熄，沙一層一層把牠埋起來；心跳兩下，沙塚從裡面炸開，背後升起蝕日的金輪，
// 最長的一聲怒嘯之後雙螯重重砸下，遺跡裡的沙全部往兩旁湧開，天色跟著暗下來。
export default {
  name: '換階沙海', seconds: 5.3, next: 'idle',
  keys: chain(still(wait, call), wait, arm('near', [[.3, 6, 2, 6, -8], [.56, 14.6, -6, -6, 4, 'in'], [1.6, 15.8, -7, -7, 8], [at, 19.7, -8, -9, 10]]), arm('far', [[.3, 6, 2, 6, -8], [.57, -8, -6, -6, 4, 'in'], [1.6, -9, -7, -7, 8], [at, -9, -7, -8, 10]]), call, last, arm('near', [[stamp - .18, 38, 6, 28, -14], [stamp, 13, -7, -6, 8, 'in3'], [stamp + .2, 9, -3, -2, 0, 'out']]), arm('far', [[stamp - .16, 30, 14, 26, -14], [stamp + .01, -7, -5, -5, 8, 'in3'], [stamp + .22, -3, -2, -2, 0, 'out']]), home(4.9, call, { 'body.x': -.1, 'body.r': -.08, 'head.r': .16, 'fang-a.r': .1, 'fang-b.r': .1, glow: .24 }),
    tail([[0, 'low'], [.26, 'high'], [.62, 'flop', 'in'], [.92, [-17, 0, 11, 2, 0, 9], 'out'], [1.1, 'flop'], [1.3, [-14, 2, 12, 3, 2, 12], 'out'], [1.6, 'flop'], [at, 'flop'], [at + .26, 'sky', 'out3'], [2.9, [21, 33, 4, -14, -14, 40]], [3.4, 'sky'], [stamp - .16, 'back'], [stamp + .04, [-26, 6, 14, 2, 2, 4], 'in'], [4.3, 'high'], [4.8, 'low'], [5.3, 'low']], .012), rear([[at + .01, 3.42, 96], [3.5, stamp, 140]], 5.3)),
  blink: [4.6],
  moments: [[at, 'launch'], [stamp, 'land'], [4.2, 'recover']],
  holds: [[at + .02, .14, .04], [stamp + .005, .06, .1]],
  morph: [at + .02, .34],
  effects: [
    ...beats.flatMap((from, i) => [ripple(from, 940, .7 + i * .25), flare(from, [0, 0], 1.3 + i * .5, { on: 'core', layer: 'back' })]), dust(.5, 380, -1, 1.1, 908), dust(.5, 1480, 1, 1.1, 908),
    // 沙從四面湧過來，把牠埋起來
    vortex(.7, 940, 4.2, at - .6, { turns: 1.8 }), ...([[1.3, 160, 1.1, 260], [1.44, 1700, 1.15, -260], [1.58, 320, 1.35, 260], [1.72, 1560, 1.4, -260]] as const).map(([from, x, size, slide]) => surge(from, x, size, slide, { seconds: at + .06 - from, layer: from > 1.5 ? 'front' : 'back', y: from > 1.5 ? 940 : 924, ...slide > 0 ? { flip: true as const } : {} })), ...gather(1.2, 'core', 14, 620), crack(1.3, 940, 2.4, 1.7, 916),
    ...burst(at, 1.4), ...boom(at, [900, 560], 2.4, { layer: 'back' }), ...shards(at, [900, 600], 14, { speed: 1950, size: .75, spread: 82, seed: 69, seconds: 1.25, wide: 620 }), sunwheel(at + .04, [900, 270], 2.7, 1.62), flare(at + .06, [900, 270], 3, { layer: 'back', seconds: .6 }),
    spout(at + .08, -80, 1.7, { tilt: -9, seconds: 1.4 }), spout(at + .1, 1880, 1.8, { tilt: 9, seconds: 1.4, flip: true }), spout(at + .14, 180, 1.2, { tilt: -8, seconds: 1.2 }), spout(at + .18, 1640, 1.2, { tilt: 8, flip: true, seconds: 1.2, extra: true }), twister(at + .3, -160, 1.7, 1.5, -200), twister(at + .36, 1960, 1.7, 1.5, 200, { flip: true }), puff(at + .3, [900, 240], 2.2, { seconds: 1.6 }),
    gust(2.76, [1500, 320], [-1400, 80], 1.2, { seconds: 1, layer: 'back' }), gust(3.1, [1400, 640], [-1300, 20], 1, { seconds: .95, extra: true }),
    // 最後一砸
    ...impact(stamp, [460, 870], 1.3, { layer: 'back', flat: .3, star: false }), ripple(stamp, 560, 1), crack(stamp, 420, 1.3, 1.4, 916), ...shards(stamp, [440, 870], 9, { speed: 1300, size: .56, spread: 80, seed: 77, seconds: .9, wide: 380 }), surge(stamp + .02, 300, 1.2, -460, { seconds: .75 }), surge(stamp + .04, 1300, 1.1, 460, { seconds: .75, flip: true }), dust(stamp, 260, -1, 1.3, 910), dust(stamp, 820, 1, 1.1, 910),
  ],
} satisfies BossAction;
