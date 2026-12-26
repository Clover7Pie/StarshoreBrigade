import type { BossAction } from '../../types';
import { boom, chain, crack, drops, dust, embers, flare, impact, pool, ripple, rocks, shot, smoke, spout, target, walk } from '../fire';

const roar = 1.26, slam = 1.98, hit = 2.3;
// 煉獄大爆發：全身的裂縫亮到發白，背上的火山先往天上噴出一柱火；整隻跳起來砸落，火浪捲過去，滿天的熔岩彈跟著砸下，隊伍腳下炸成一片火海。
export default {
  name: '煉獄大爆發', seconds: 4.4, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 16], [.5, 10, 'lin'], [.58, 22, 'lin'], [.66, 10, 'lin'], [.74, 24, 'lin'], [.82, 10, 'lin'], [.9, 22, 'lin'], [roar, -6, 'in'], [1.34, 6, 'lin'], [1.42, -6, 'lin'], [1.5, 8], [1.84, 40], [slam, -56, 'heave'], [2.4, -50], [2.9, -14], [4.4, 0]], 'body.y': [[0, 0], [.4, 44], [1, 62], [roar, 0, 'in3'], [1.5, 6], [1.66, 50], [1.84, -60, 'out'], [slam, 84, 'in3'], [2.14, 58, 'out'], [hit, 64], [2.44, 74], [3.1, 4], [3.6, -4], [4, 4], [4.4, 0]],
    'body.r': [[0, 0], [1, -2.6], [roar, 5, 'in3'], [1.5, 4], [1.66, -1], [1.84, 13, 'out'], [slam, -3.4, 'in3'], [2.14, -1.4, 'out'], [3, 1.2], [4.4, 0]], 'body.sy': [[0, 1], [1, .945], [roar, 1.035, 'in3'], [1.66, .96], [1.84, 1.03], [slam, .92, 'in3'], [2.16, .985, 'out'], [3, 1.01], [4.4, 1]], 'body.sx': [[0, 1], [1, 1.02], [roar, .99, 'in'], [slam, 1.035, 'in3'], [2.16, 1.005, 'out'], [4.4, 1]],
    puff: [[0, 0], [.5, 1.2], [1, 2.4], [roar, 1.4], [1.6, -.4], [1.84, 1.8], [slam, -1.6, 'in'], [3, .6], [4.4, 0]], turn: [[0, 0], [1, .6], [roar, -.4, 'in'], [1.84, .7], [slam, -.8, 'in'], [3, 0], [4.4, 0]], nod: [[0, 0], [1, 1.5], [roar, -1.4, 'in3'], [1.66, .4], [1.84, -1.2], [slam, 1.5, 'in'], [3, 0], [4.4, 0]],
    'head.r': [[0, 0], [1, -8], [roar + .02, 21, 'in3'], ...Array.from({ length: 4 }, (_, i) => [roar + .08 + i * .06, i % 2 ? 21 : 17, 'lin'] as const), [1.66, -4], [1.84, 13, 'out'], [slam + .03, -9, 'in3'], [2.2, -2, 'out'], [hit + .1, 9, 'out'], [2.9, 6], [3.5, -1], [4.4, 0]], 'head.x': [[0, 0], [1, 18], [roar, -10, 'in'], [1.84, 6], [slam, -16, 'in'], [3, 0], [4.4, 0]],
    'jaw.r': [[0, 0], [1, 10], [roar, -22, 'in3'], [1.52, -18], [1.7, 4], [1.86, -12], [slam, 8, 'in3'], [2.24, 0], [hit + .08, -21, 'out'], [2.9, -14], [3.4, 4], [4.4, 0]], 'tail.r': [[0, 0], [1, 10], [roar + .04, -24, 'in'], [1.6, -8], [1.84, 16], [slam + .05, -26, 'in'], [2.5, 8], [3.2, -7], [4.4, 0]],
    'eye.sy': [[0, 1], [.6, .5], [1, .4], [roar, 1.3, 'in'], [1.84, 1.1], [slam, .5, 'in'], [2.8, 1], [4.4, 1]], glow: [[0, 0], [.3, .8], [.42, .2], [.6, 1.1], [.74, .7], [1, 1.5], [roar, 1.8, 'in'], [slam, 1.5], [hit, 1.6], [3, .8], [3.7, 0], [4.4, 0]],
  }, walk('near-front', [[1.68, slam, -50, 230, 1.86], [3.1, 3.36, 0, 36]], 4.4), walk('far-front', [[1.67, slam - .01, -40, 240, 1.86], [3.22, 3.48, 0, 32]], 4.4), walk('near-hind', [[1.74, slam - .02, -30, 60, 1.88], [3.34, 3.58, 0, 28]], 4.4), walk('far-hind', [[1.73, slam - .03, -30, 60, 1.88], [3.44, 3.68, 0, 26]], 4.4)),
  moments: [[roar, 'launch'], [hit, 'hit'], [3.2, 'recover']],
  holds: [[slam + .002, .07, .06], [hit + .003, .18, .04]],
  effects: [
    ...embers(.2, [780, 870], 14, { layer: 'back', wide: 640, high: 30, wind: 10, rise: -620, seconds: .9, size: .28, seed: 50, gap: .055 }), crack(.5, 760, 2.4, 1.6, 914), pool(.56, 740, 1.7, 2.2), flare(.6, [0, 0], .9, { on: 'back', layer: 'back' }), flare(.95, [0, 0], 1.4, { on: 'back', layer: 'back' }),
    // 背上的火山往天上噴
    { art: 'rays', layer: 'back', on: 'back', at: [0, -40], from: roar, seconds: .5, light: true, flash: true, keys: { s: [[0, 1.2], [.1, 2.7, 'out3'], [.5, 3.1]], r: [[0, 0], [.5, 14]], a: [[0, 1], [.24, .9], [.5, 0]] } },
    spout('geyser', roar, 850, 1.9, { y: 470, seconds: .72 }), ripple(roar, 800, 1), ...drops(roar, [850, 330], 10, { layer: 'back', speed: 2100, size: .6, spread: 44, seed: 52, seconds: 1.1, wide: 90 }), smoke(roar + .12, [860, 60], 1.7, { seconds: 1.5 }),
    ...impact(slam, [500, 880], 1.3, { layer: 'back', flat: .3, star: false }), ripple(slam, 520, 1), crack(slam, 420, 1.9, 1.6, 916), dust(slam, 740, 1, 1.4, 908), dust(slam, 320, -1, 1.3, 908), ...rocks(slam, [500, 870], 7, { layer: 'back', speed: 1350, size: .6, spread: 74, seed: 54, seconds: 1, wide: 420 }),
    spout('wave', slam + .01, 330, 1.25, { seconds: .7, slide: -640, y: 926 }), spout('wave', slam + .06, 420, .9, { seconds: .66, slide: -560, layer: 'front', y: 944, extra: true }),
    // 噴上去的熔岩彈同時砸下來
    shot(hit - .42, .42, [target + 620, -260], [target + 30, 760], 1.35, { gravity: 700 }), shot(hit - .3, .42, [target + 180, -300], [target - 330, 840], .95, { gravity: 700 }), shot(hit - .18, .42, [target + 860, -260], [target + 330, 850], .95, { gravity: 700 }), shot(hit + .06, .4, [target + 100, -300], [target - 170, 860], .8, { gravity: 700, extra: true }), shot(hit + .2, .4, [target + 640, -300], [target + 200, 860], .8, { gravity: 700, extra: true }),
    spout('geyser', hit - .02, target, 2.35, { seconds: 1.4, y: 940 }), spout('geyser', hit + .1, target - 330, 1.6, { seconds: 1.2, tilt: -8 }), spout('geyser', hit + .22, target + 330, 1.5, { seconds: 1.15, tilt: 8, flip: true }), spout('splash', hit, target - 30, 1.7, { seconds: 1.35, layer: 'front', y: 946 }), spout('splash', hit + .1, target + 380, 1, { seconds: 1.1, layer: 'front', y: 940, extra: true }), pool(hit, target, 2.7, 1.8),
    ...boom(hit, [target, 620], 2.1, { layer: 'back' }), ...boom(hit + .12, [target - 330, 780], 1.2), ...boom(hit + .24, [target + 330, 790], 1.2), ...boom(hit + .46, [target - 170, 800], .9, { extra: true }), ...boom(hit + .6, [target + 200, 800], .9, { extra: true }), ...impact(hit, [target, 600], 2, { layer: 'back' }), ripple(hit, target, 1.4), crack(hit, target, 1.8, 2, 918),
    ...drops(hit, [target, 760], 14, { speed: 2100, size: .65, spread: 72, seed: 58, seconds: 1.35, wide: 260 }), ...rocks(hit, [target, 800], 9, { layer: 'back', speed: 1900, size: .8, spread: 74, seed: 60, seconds: 1.3, wide: 320 }), ...embers(hit + .2, [target, 700], 14, { wide: 520, high: 200, rise: -420, seconds: 1.4, size: .3, seed: 62, gap: .038 }),
    smoke(hit + .4, [target, 420], 2, { seconds: 1.5 }), smoke(hit + .5, [target - 330, 600], 1.3, { seconds: 1.3, extra: true }), dust(hit, target - 140, -1, 1.6, 914), dust(hit, target + 200, 1, 1.4, 914),
  ],
} satisfies BossAction;
