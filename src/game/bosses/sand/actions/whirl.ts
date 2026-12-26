import type { BossAction } from '../../types';
import { arm, boom, chain, crack, dust, flare, gather, gust, impact, puff, rear, ripple, shards, spout, surge, tail, target, twister, vortex } from '../sand';

const stab = .92, hit = 1.62;
// 流沙漩渦：尾巴高高舉起，三支針插進腳前的石磚；沙從針下一路往隊伍流過去，旋開一個大漩渦把人往下拖，尾巴一攪，整個漩渦往上炸開。
export default {
  name: '流沙漩渦', seconds: 3.3, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 30], [stab, -26, 'in'], [1.3, -20], [hit, -34, 'in'], [2.2, -8], [2.8, 3], [3.3, 0]], 'body.y': [[0, 0], [.5, -8], [.7, -10], [stab, 54, 'in3'], [1.06, 40, 'out'], [1.4, 52], [hit, 30, 'in'], [1.76, 46], [2.4, -6], [2.9, 4], [3.3, 0]],
    'body.r': [[0, 0], [.6, 2.2], [stab, -2.8, 'in3'], [1.1, -1.6, 'out'], [1.44, -2.4], [hit, 1.6, 'in'], [2.2, .6], [3.3, 0]], 'body.sy': [[0, 1], [.6, 1.015], [stab, .955, 'in3'], [1.08, .985, 'out'], [1.44, .97], [hit, 1.01], [3.3, 1]], 'body.sx': [[0, 1], [stab, 1.012, 'in'], [1.1, 1], [3.3, 1]],
    puff: [[0, 0], [.6, 1.4], [stab, -1], [1.44, 1.2], [hit, -1, 'in'], [2.4, .4], [3.3, 0]], turn: [[0, 0], [.6, .5], [stab, -.6, 'in'], [1.2, -.3], [1.4, -.8], [hit, .7, 'in'], [2.3, 0], [3.3, 0]], nod: [[0, 0], [.6, -1], [stab, 1.2, 'in'], [hit, -.6], [2.4, .3], [3.3, 0]],
    'head.r': [[0, 0], [.6, 8], [stab, -8, 'in3'], [1.08, -4, 'out'], [1.46, -7], [hit, 8, 'in'], [2.2, 2], [3.3, 0]], 'fang-a.r': [[0, 0], [.6, 12], [stab, -6, 'in'], [1.2, 6], [1.4, -4], [hit, 18, 'in'], [2.2, 4], [3.3, 0]], 'fang-b.r': [[0, 0], [.6, -12], [stab, 6, 'in'], [1.2, -6], [1.4, 4], [hit, -18, 'in'], [2.2, -4], [3.3, 0]],
    'needle-a.r': [[0, 0], [.7, 10], [stab, 0, 'in'], [3.3, 0]], 'needle-c.r': [[0, 0], [.7, -10], [stab, 0, 'in'], [3.3, 0]], glow: [[0, 0], [.6, 1], [stab, 1.6, 'in'], [1.1, .7], [1.3, 1.4], [1.44, .9], [hit, 2, 'in'], [2.2, .4], [3.3, 0]],
  }, arm('near', [[0, 0, 0, 0, 0], [.64, 16, 4, 14, -10], [stab, 10.3, -4, -6, 8, 'in3'], [1.3, 4.7, -2, -2, 2], [1.44, 6.9, -4, -5, 8], [hit, 25.3, 4, 20, -13, 'in3'], [2.1, 10, 2, 8, -4], [2.8, -2, 0, -2, 3], [3.3, 0, 0, 0, 0]]), arm('far', [[0, 0, 0, 0, 0], [.66, 16, 6, 14, -10], [stab, -6, -2, -4, 8, 'in3'], [1.32, -2, 0, -2, 2], [1.46, -5, -2, -4, 8], [hit + .02, 20, 6, 20, -13, 'in3'], [2.14, 9, 2, 8, -4], [2.84, -2, 0, -2, 3], [3.3, 0, 0, 0, 0]]),
  tail([[0, 'low'], [.42, 'back'], [.7, 'back'], [stab, 'plant', 'in3'], [1.12, 'plant'], [1.28, [-29, 4, 14, -2, 2, -12]], [1.46, [-29, 2, 17, -4, -2, -4]], [hit, 'high', 'in3'], [2.1, 'back', 'out'], [2.7, 'low'], [3, [-24, 2, 14, 0, 4, 6]], [3.3, 'low']], .01), rear([[.3, stab, 86]], 3.3)),
  moments: [[stab, 'launch'], [hit, 'hit'], [2.2, 'recover']],
  holds: [[stab + .003, .05, .08], [hit + .003, .12, .05]],
  effects: [
    ...gather(.2, 'gem', 7, 420), flare(.66, [0, 0], .9, { on: 'gem' }), ...impact(stab, [210, 850], .9, { layer: 'back', flat: .3, star: false }), flare(stab, [220, 820], .9), crack(stab, 200, 1.6, 1, 916), ...shards(stab, [220, 860], 5, { speed: 1100, size: .5, seed: 21 }), spout(stab + .01, 210, .7), dust(stab, 560, 1, 1, 908),
    surge(stab + .06, 60, .75, -330, { seconds: .5 }), vortex(stab + .04, 180, 1.4, .8, { turns: .7 }), vortex(stab + .14, target, 3.4, hit - stab + .3, { turns: 2 }), vortex(stab + .3, target, 2, hit - stab + .1, { turns: 1.6, y: 916, extra: true }),
    puff(1.2, [target - 260, 860], .7, { drift: 160 }), puff(1.28, [target + 280, 860], .7, { drift: -150 }),
    twister(hit - .1, target, 1.5, .9), ...boom(hit, [target, 700], 1.9, { layer: 'back' }), ...boom(hit + .1, [target - 230, 800], 1), ...boom(hit + .18, [target + 240, 800], 1, { extra: true }), ripple(hit, target, 1.1), ...impact(hit, [target, 680], 1.4, { layer: 'back' }),
    spout(hit, target - 330, 1.05, { tilt: -10 }), spout(hit + .04, target + 330, 1, { tilt: 10, flip: true }), ...shards(hit, [target, 780], 9, { speed: 1700, size: .6, spread: 72, seed: 24, seconds: 1.1, wide: 260 }), gust(hit + .06, [target + 260, 460], [-620, -80], .9), dust(hit, target - 180, -1, 1.3, 912), dust(hit, target + 220, 1, 1.2, 912), puff(hit + .3, [target, 600], 1.5, { layer: 'front', seconds: 1.1 }),
  ],
} satisfies BossAction;
