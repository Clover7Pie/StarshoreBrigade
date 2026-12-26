import type { BossAction } from '../../types';
import { arm, boom, chain, crack, dust, flare, gather, gust, impact, lance, puff, rear, ripple, shards, spout, surge, tail, target, twister } from '../sand';

const call = .96, whip = 1.56, hit = 1.8;
// 黃金沙暴：尾巴整條豎起來指天，三支尾針亮成一束，金砂繞著身體捲成三道龍捲；雙螯往前一揮，尾巴甩下去，沙暴一道接一道撞進隊伍。
export default {
  name: '黃金沙暴', seconds: 3.6, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 14], [.6, 8, 'lin'], [.68, 20, 'lin'], [.76, 8, 'lin'], [.84, 20, 'lin'], [call, 16], [1.3, 38], [whip, -40, 'in3'], [hit, -52, 'out'], [2.4, -30], [2.9, 4], [3.6, 0]], 'body.y': [[0, 0], [.4, 34], [.86, 48], [call + .06, -8, 'out3'], [1.3, -6], [whip, 42, 'in3'], [hit, 28, 'out'], [2.1, 38], [2.7, -5], [3.1, 4], [3.6, 0]],
    'body.r': [[0, 0], [.86, -2], [call + .06, 2.6, 'out3'], [1.32, 2.8], [whip, -3, 'in3'], [hit, -1.8, 'out'], [2.5, .4], [3.6, 0]], 'body.sy': [[0, 1], [.86, .96], [call + .06, 1.03, 'out3'], [1.32, 1.015], [whip, .955, 'in3'], [1.74, .985, 'out'], [3.6, 1]], 'body.sx': [[0, 1], [.86, 1.012], [call + .06, .99, 'out3'], [whip, 1.02, 'in3'], [1.76, 1], [3.6, 1]],
    puff: [[0, 0], [.86, -1], [call + .06, 1.8, 'out3'], [whip, -1, 'in'], [2.6, .4], [3.6, 0]], turn: [[0, 0], [.86, .4], [1.3, .9], [whip, -1, 'in3'], [2.4, -.3], [3.6, 0]], nod: [[0, 0], [.86, 1], [call + .06, -1.2, 'out3'], [whip, 1.2, 'in3'], [2.4, .3], [3.6, 0]],
    'head.r': [[0, 0], [.86, -6], [call + .08, 9, 'out3'], [1.32, 8], [whip, -8, 'in3'], [hit, -3, 'out'], [2.6, 2], [3.6, 0]], 'fang-a.r': [[0, 0], [.86, -6], [call + .06, 20, 'out3'], [1.12, 12, 'lin'], [1.2, 20, 'lin'], [1.3, 13, 'lin'], [whip, -4, 'in'], [hit, 14, 'out'], [2.4, 0], [3.6, 0]], 'fang-b.r': [[0, 0], [.86, 6], [call + .06, -20, 'out3'], [1.12, -12, 'lin'], [1.2, -20, 'lin'], [1.3, -13, 'lin'], [whip, 4, 'in'], [hit, -14, 'out'], [2.4, 0], [3.6, 0]],
    'needle-a.r': [[0, 0], [.86, 8], [call, -9, 'in'], [1.4, -9], [whip, 8, 'in'], [2.4, 0], [3.6, 0]], 'needle-c.r': [[0, 0], [.86, -8], [call, 9, 'in'], [1.4, 9], [whip, -8, 'in'], [2.4, 0], [3.6, 0]], glow: [[0, 0], [.4, .6], [.56, .2], [.74, 1.2], [.86, .7], [call, 2, 'in'], [1.3, 1.4], [hit, 1.9, 'in'], [2.5, .4], [3.6, 0]],
  }, arm('near', [[0, 0, 0, 0, 0], [.86, 8.3, -6, -8, 9], [call + .08, 28, 2, 26, -14, 'out3'], [1.34, 32, 6, 28, -14], [whip, 12.1, -10, -4, 9, 'in3'], [hit, 6.4, -4, 2, -8, 'out'], [2.5, 3, 0, 2, 2], [3.6, 0, 0, 0, 0]]), arm('far', [[0, 0, 0, 0, 0], [.86, -7, -4, -6, 9], [call + .1, 20, 12, 24, -14, 'out3'], [1.36, 22, 14, 26, -14], [whip + .03, -4, -6, -2, 9, 'in3'], [hit + .03, 3, 0, 2, -8, 'out'], [2.54, 3, 0, 2, 2], [3.6, 0, 0, 0, 0]]),
  tail([[0, 'low'], [.5, 'limp'], [.84, [-14, 8, 6, -14, -10, 30]], [call + .06, 'sky', 'out3'], [1.3, [21, 33, 4, -14, -14, 40]], [whip + .02, 'strike', 'in3'], [hit, [-46, 14, 20, 10, 4, -2], 'out'], [2.3, 'high'], [2.9, 'low'], [3.2, [-24, 2, 14, 0, 4, 6]], [3.6, 'low']], .014), rear([[call - .06, whip, 110]], 3.6)),
  moments: [[call, 'launch'], [hit, 'hit'], [2.5, 'recover']],
  holds: [[hit + .003, .14, .05]],
  effects: [
    ...gather(.3, 'gem', 9, 520), puff(.4, [400, 880], .8, { drift: 130 }), puff(.5, [1400, 880], .8, { drift: -120 }),
    flare(call, [0, 0], 1.7, { on: 'gem', layer: 'back' }), ripple(call, 940, 1), ...shards(call, [900, 860], 6, { layer: 'back', speed: 1100, size: .5, seed: 40, wide: 560 }),
    // 三道龍捲：在身後拔起來，揮下去時往前衝
    twister(call + .04, 1480, 1.35, .9, -260), twister(call + .1, 360, 1.05, .56, -260), twister(call + .16, 900, 1.6, .74, -340, { flip: true }), gust(call + .1, [1300, 260], [-900, -40], .95, { seconds: .8, layer: 'back' }), gust(call + .26, [1100, 700], [-900, 40], .8, { seconds: .7, extra: true }),
    ...([[-.05, 320, 300, .9], [0, 420, 380, .7], [.04, 360, 220, .7]] as const).map(([late, x, y, size]) => lance(hit - .12 + late, [target + x, y], [target - 20, 700], size, late ? { extra: true } : {})),
    gust(whip + .02, [240, 640], [-560, 10], 1.15, { seconds: .5 }), gust(whip + .1, [300, 420], [-640, 60], 1, { seconds: .55 }), surge(whip, 160, 1, -420, { seconds: .55 }), dust(whip, 640, 1, 1.2, 908), crack(whip, 420, 1.4, 1.1, 916),
    ...boom(hit, [target, 640], 2.1, { layer: 'back' }), ...boom(hit + .1, [target - 300, 780], 1.2), ...boom(hit + .2, [target + 280, 780], 1.15), ...impact(hit, [target, 620], 1.7, { layer: 'back' }), ripple(hit, target, 1.2), crack(hit, target, 1.6, 1.4, 918),
    twister(hit + .02, target - 280, 1.35, 1.05, -120), twister(hit + .08, target + 260, 1.3, 1, 100, { flip: true }), twister(hit + .14, target, 1.75, 1.05, -30), gust(hit + .05, [target + 420, 420], [-920, -40], 1.25, { seconds: .75 }), gust(hit + .24, [target + 380, 660], [-820, 40], 1.05, { seconds: .7 }), gust(hit + .42, [target + 340, 300], [-820, 0], .95, { seconds: .7, extra: true }),
    spout(hit + .06, target - 470, 1.05, { tilt: -12 }), spout(hit + .1, target + 460, 1, { tilt: 12, flip: true }), ...shards(hit, [target, 760], 12, { speed: 1850, size: .62, spread: 74, seed: 44, seconds: 1.2, wide: 320 }), puff(hit + .4, [target, 520], 1.9, { layer: 'front', seconds: 1.1 }), dust(hit, target - 180, -1, 1.5, 912), dust(hit, target + 220, 1, 1.4, 912),
  ],
} satisfies BossAction;
