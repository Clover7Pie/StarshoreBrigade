import type { BossAction } from '../../types';
import { arm, boom, chain, crack, dust, flare, gather, gust, impact, lance, pounce, puff, ripple, roar, shards, spout, still, sunwheel, surge, tail, target, twister, vortex } from '../sand';

const cry = 1.2, slam = 2.02, hit = 2.4, call = roar(cry - .14, 1.62, .94);
const crouch = {
  'body.x': [[.4, 14], [.6, 8, 'lin'], [.7, 20, 'lin'], [.8, 8, 'lin'], [.9, 20, 'lin'], [cry - .14, 12]], 'body.y': [[.4, 40], [cry - .14, 62]], 'body.r': [[cry - .14, -2]], 'body.sy': [[cry - .14, .95]], 'body.sx': [[cry - .14, 1.014]], puff: [[.5, 1.2], [cry - .14, 2]], turn: [[cry - .14, .5]], nod: [[cry - .14, 1.3]], 'head.r': [[cry - .14, -8]], 'head.x': [[cry - .14, 6]],
  'fang-a.r': [[.5, -4], [cry - .14, -6]], 'fang-b.r': [[.5, 4], [cry - .14, 6]], glow: [[.3, .7], [.44, .2], [.62, 1], [.76, .6], [cry - .14, 1.6]],
} as const;
// 沙海大葬：伏低，沙從四面往寶石聚；舉起雙螯一聲怒嘯，背後升起一輪金沙日輪。整隻躍起重重砸下，沙海掀成高牆壓過去，尾針引著日輪落在隊伍頭上，把人整個埋住。
export default {
  name: '沙海大葬', seconds: 4.6, next: 'idle',
  keys: chain(still(call), crouch, arm('near', [[cry - .14, 12.4, -6, -8, 9]]), arm('far', [[cry - .14, -7, -4, -6, 9]]), call, {
    'body.x': [[1.72, 34], [1.84, 10], [slam, -92, 'in'], [2.5, -80], [3.1, -74], [3.5, 0], [4.6, 0]], 'body.y': [[1.72, 56], [1.86, -120, 'out'], [slam, 66, 'in3'], [2.16, 42, 'out'], [hit, 50], [hit + .1, 58], [3.1, 24], [3.3, -40, 'out'], [3.52, 26, 'in'], [3.8, -5], [4.2, 3], [4.6, 0]], 'body.r': [[1.72, 1.6], [1.86, 6, 'out'], [slam, -3.2, 'in3'], [2.18, -1.4, 'out'], [3.1, 0], [3.32, 2.4], [3.54, -1], [4.6, 0]],
    'body.sy': [[1.72, .95], [1.86, 1.04, 'out'], [slam, .93, 'in3'], [2.18, .985, 'out'], [3.1, 1], [3.54, .97], [4.6, 1]], 'body.sx': [[1.72, 1.01], [1.86, .985, 'out'], [slam, 1.025, 'in3'], [2.18, 1.004, 'out'], [4.6, 1]],
    puff: [[1.72, -.4], [1.86, 1.8], [slam, -1.5, 'in'], [3.1, .6], [4.6, 0]], turn: [[1.86, .6], [slam, -.8, 'in'], [3.1, 0], [4.6, 0]], nod: [[1.72, .5], [1.86, -1.2], [slam, 1.4, 'in'], [3.1, 0], [4.6, 0]],
    'head.r': [[1.72, -5], [1.86, 10, 'out'], [slam + .03, -9, 'in3'], [2.2, -3, 'out'], [hit + .1, 7, 'out'], [3, 4], [3.6, -2], [4.6, 0]], 'head.x': [[1.86, 4], [slam, -8, 'in'], [3.1, 0], [4.6, 0]],
    'fang-a.r': [[1.74, -4], [1.88, 14], [slam, -6, 'in'], [2.24, 4], [hit + .08, 20, 'out'], [3, 6], [4.6, 0]], 'fang-b.r': [[1.74, 4], [1.88, -14], [slam, 6, 'in'], [2.24, -4], [hit + .08, -20, 'out'], [3, -6], [4.6, 0]], glow: [[slam, 1.6], [hit, 2.1], [3.1, .7], [3.8, 0], [4.6, 0]],
  }, arm('near', [[1.72, 4, -4, 0, 6], [1.88, 38, 8, 30, -14, 'out'], [slam, 15.3, -8, -6, 8, 'in3'], [2.2, 9.1, -4, -2, 0, 'out'], [hit + .06, 10, 0, 12, -12, 'out'], [3.1, 4, 0, 4, 0], [3.56, 2, 0, -3, 4], [4.6, 0, 0, 0, 0]]), arm('far', [[1.72, 4, 0, 0, 6], [1.9, 30, 14, 28, -14, 'out'], [slam + .02, -7, -4, -5, 8, 'in3'], [2.22, -3, -2, -2, 0, 'out'], [hit + .08, 9, 2, 12, -12, 'out'], [3.12, 4, 0, 4, 0], [3.58, -4, 0, -3, 4], [4.6, 0, 0, 0, 0]]),
  tail([[0, 'low'], [.5, 'limp'], [cry - .16, [-16, 7, 7, -12, -8, 26]], [cry + .08, 'sky', 'out3'], [1.6, [16, 28, 6, -12, -12, 34]], [1.88, 'high', 'out'], [slam + .04, 'back', 'in'], [2.2, 'cock'], [hit, [-47, 17, 23, 12, 6, -3], 'in3'], [2.6, [-39, 16, 22, 11, 5, -3], 'out'], [3.1, 'high'], [3.6, 'low'], [4, [-24, 2, 14, 0, 4, 6]], [4.6, 'low']], .012), pounce([[1.72, slam, -80, 220], [3.12, 3.5, 0, 90]], 4.6, [cry - .12, 1.66, 90])),
  moments: [[cry, 'launch'], [hit, 'hit'], [3.3, 'recover']],
  holds: [[slam + .002, .07, .06], [hit + .003, .18, .04]],
  effects: [
    ...gather(.24, 'gem', 12, 560), vortex(.3, 940, 3.6, 1.1, { turns: 1.4 }), puff(.4, [380, 890], .9, { drift: 140 }), puff(.5, [1460, 890], .9, { drift: -140 }), flare(.94, [0, 0], 1.2, { on: 'core' }),
    sunwheel(cry, [880, 330], 2.3, 1.16), flare(cry, [880, 330], 2.6, { layer: 'back', seconds: .5 }), ripple(cry, 940, 1.1), gust(cry + .04, [420, 440], [-620, -60], .95, { seconds: .7 }), gust(cry + .1, [1360, 460], [560, -60], .95, { seconds: .7, layer: 'back', flip: true }), ...shards(cry, [900, 860], 8, { layer: 'back', speed: 1300, size: .55, seed: 50, wide: 620, seconds: 1.1 }),
    ...impact(slam, [560, 880], 1.3, { layer: 'back', flat: .3, star: false }), ripple(slam, 700, 1.1), crack(slam, 600, 1.9, 1.6, 916), dust(slam, 1180, 1, 1.4, 908), dust(slam, 200, -1, 1.3, 908), ...shards(slam, [560, 870], 8, { layer: 'back', speed: 1350, size: .62, spread: 74, seed: 54, seconds: 1, wide: 480 }), spout(slam + .02, 1500, 1.1, { tilt: 10, flip: true }),
    // 沙海掀成一道牆，往隊伍壓過去
    surge(slam + .02, 260, 1.4, -560, { seconds: .62 }), surge(slam + .08, 380, 1.15, -560, { seconds: .62, layer: 'front', y: 944 }), surge(slam + .14, 160, 1.7, -420, { seconds: .7 }),
    // 日輪落下來
    sunwheel(slam + .1, [target, 170], 1.7, hit - slam + .02), flare(hit - .04, [target, 200], 1.7, { layer: 'back' }), lance(hit - .1, [target + 420, 60], [target, 640], 1.2), lance(hit - .06, [target + 340, -20], [target - 90, 660], .8, { extra: true }), lance(hit - .05, [target + 500, 160], [target + 100, 700], .8, { extra: true }),
    ...boom(hit, [target, 600], 2.5, { layer: 'back' }), ...boom(hit + .12, [target - 340, 780], 1.4), ...boom(hit + .24, [target + 330, 790], 1.35), ...boom(hit + .44, [target - 170, 800], 1, { extra: true }), ...impact(hit, [target, 580], 2.1, { layer: 'back' }), ripple(hit, target, 1.4), vortex(hit + .02, target, 4, 1.7, { turns: 1.3 }), crack(hit, target, 1.8, 2, 918),
    spout(hit, target, 2, { seconds: 1.3 }), spout(hit + .06, target - 320, 1.6, { seconds: 1.15, tilt: -9 }), spout(hit + .1, target + 310, 1.55, { seconds: 1.1, tilt: 9, flip: true }), spout(hit + .16, target - 520, 1.2, { tilt: -13 }), spout(hit + .2, target + 500, 1.15, { tilt: 13, flip: true }), twister(hit + .24, target - 160, 1.7, 1.15, -140), twister(hit + .3, target + 200, 1.6, 1.1, 120, { flip: true, extra: true }),
    gust(hit + .1, [target + 420, 400], [-920, -60], 1.4, { seconds: .75 }), gust(hit + .3, [target + 380, 640], [-820, 60], 1.15, { seconds: .7, extra: true }), ...shards(hit, [target, 740], 16, { speed: 2050, size: .75, spread: 72, seed: 58, seconds: 1.3, wide: 320 }), puff(hit + .4, [target, 420], 2.3, { layer: 'front', seconds: 1.3 }), puff(hit + .6, [target - 340, 660], 1.5, { layer: 'front', seconds: 1.1, extra: true }),
    dust(hit, target - 160, -1, 1.7, 914), dust(hit, target + 220, 1, 1.5, 914), dust(3.52, 360, -1, .8, 908), dust(3.52, 1440, 1, .8, 908),
  ],
} satisfies BossAction;
