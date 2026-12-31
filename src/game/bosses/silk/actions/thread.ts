import type { BossAction } from '../../types';
import { bite, chain, crack, drift, dust, flare, impact, look, pose, puff, rear, ripple, splat, stomp, strand, target } from '../silk';

const shot = .86, hit = 1.16;
// 牽絲：往後一坐，大肚子高高翹起來、前腳離地舉著；猛地往前一甩，三束絲貼住隊伍腳邊，前腳踩下去往回一扯，整條絲繃成直線把人拉一個踉蹌。
export default {
  name: '牽絲', seconds: 2.7, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 46], [.76, 58], [shot, 14, 'in3'], [hit - .06, -26, 'out'], [hit + .08, 34, 'out3'], [1.5, 30], [1.9, 4], [2.7, 0]], 'body.y': [[0, 0], [.36, 20], [.76, 34], [shot, -14, 'in'], [hit, 34, 'in'], [1.36, 22], [1.7, 28], [2.1, -5], [2.7, 0]],
    'body.r': [[0, 0], [.4, 2.6], [.78, 5], [shot + .04, -2.4, 'in3'], [hit - .04, -2], [hit + .1, 2.6, 'out3'], [1.6, .6], [2.7, 0]], 'body.sy': [[0, 1], [.76, .96], [shot + .02, 1.02, 'out'], [hit, .965, 'in'], [1.4, .99], [2.7, 1]],
    puff: [[0, 0], [.7, 1.4], [shot, -1, 'in'], [1.3, .4], [2.7, 0]], turn: [[0, 0], [.7, .8], [shot + .04, -1, 'in'], [1.5, -.2], [2.7, 0]], nod: [[0, 0], [.7, -.9], [shot + .04, 1.2, 'in'], [1.6, -.2], [2.7, 0]],
    'head.x': [[0, 0], [.7, 10], [shot + .04, -12, 'in3'], [hit + .08, 6, 'out'], [1.8, 0], [2.7, 0]], 'abdomen.sy': [[0, 1], [.74, 1.035], [shot + .06, .965, 'in'], [1.1, 1.01], [2.7, 1]],
    glow: [[0, 0], [.4, .4], [.78, 1.5, 'in'], [hit, 1.7], [1.6, .3], [2.7, 0]],
  }, pose([[0, 0, 0, 0], [.4, 5, 5, 12], [.76, 8, 9, 21], [shot, -8, -9, -5, 'in3'], [hit - .05, -5, -6, -1], [hit + .1, 5, 7, 6, 'out3'], [1.6, 0, 2, 1], [2.1, -1, -1, 0], [2.7, 0, 0, 0]]),
  bite([[0, 0], [.7, -6], [shot, 20, 'out'], [hit + .05, -8, 'in'], [1.5, 6], [2.7, 0]]), look([[0, 0], [.3, -50, 'io'], [1.6, -80], [2.1, 0, 'io'], [2.7, 0]]), rear([[.2, shot + .02, 150]], 2.7), stomp([[.42, shot + .04, 70]], 2.7, ['near-2']), drift(2.7)),
  moments: [[shot, 'launch'], [hit, 'hit'], [1.55, 'recover']],
  holds: [[hit + .003, .1, .05]],
  effects: [
    flare(.7, [0, 0], .7, { on: 'gem' }), puff(.5, [1180, 960], .6, { drift: 90 }),
    strand(shot, [150, 700], [target - 40, 700], 1.15, { seconds: .86, shoot: .12 }), strand(shot + .03, [200, 600], [target - 190, 480], .8, { seconds: .8, shoot: .13 }), strand(shot + .05, [240, 800], [target + 60, 880], .8, { seconds: .8, shoot: .13, layer: 'back' }),
    dust(shot + .04, 40, -1, 1, 988), ripple(shot + .04, 120, .5),
    splat(shot + .13, [target + 30, 880], .62, { layer: 'back', turn: 20 }), splat(shot + .15, [target - 170, 470], .5, { turn: -30, extra: true }), splat(hit, [target, 700], 1.35), ...impact(hit, [target, 700], 1.05), ripple(hit, target, .8), crack(hit, target, 1.1, 1, 996),
    puff(hit + .08, [target - 90, 860], .9, { drift: -110, layer: 'front' }), puff(hit + .12, [target + 150, 900], .7, { drift: 100 }), dust(hit, target - 150, -1, 1.1, 990), dust(hit + .02, target + 180, 1, 1, 990),
  ],
} satisfies BossAction;
