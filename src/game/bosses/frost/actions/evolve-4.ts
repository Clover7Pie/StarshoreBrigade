import type { BossAction } from '../../types';
import { boom, burst, chain, chips, chunks, crack, dust, flakes, flare, freeze, glass, gust, home, howl, impact, mist, ripple, spike, tails, walk } from '../ice';

const at = 2.16, roar = howl(at, 3.5, 1.14), beats = [.86, 1.24] as const;
/** 從四面長起來、把牠封住的冰：[第幾秒, 橫向, 圖, 大小, 斜度, 翻面]。 */
const cage = [[1.42, -60, 'spire', 1.5, 10, true], [1.52, 1420, 'spire', 1.5, -10, false], [1.62, 160, 'spire', 1.9, 7, true], [1.72, 1210, 'spire', 1.9, -7, false], [1.82, 430, 'spire', 2.3, 4, true], [1.9, 940, 'spire', 2.3, -4, false]] as const;
// 最後一次換階「零度」：先像凍僵一樣趴下去、光全熄；心跳兩下，冰柱從四面圍起來把牠整隻封住，
// 冰一起炸開，頭上長出冰冠；最長的一聲長嚎之後，前爪重重踏下，天色跟著暗下來。
export default {
  name: '換階零度', seconds: 5.2, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 18], [1.3, 16], [1.8, 20], [at, 18]], 'body.y': [[0, 0], [.2, -6], [.5, 92, 'in'], [.62, 80, 'out'], [.8, 92], [.88, 72, 'out'], [1.08, 92], [1.26, 62, 'out'], [1.5, 90], [at, 94]], 'body.r': [[0, 0], [.2, 1], [.5, -3, 'in'], [1.3, -2.6], [at, -3.2]], 'body.sy': [[0, 1], [.5, .94, 'in'], [.88, 1, 'out'], [1.06, .95], [1.26, 1.02, 'out'], [1.5, .95], [at, .94]], 'body.sx': [[0, 1], [.5, 1.015, 'in'], [at, 1.02]],
    puff: [[0, 0], [.5, -1.4, 'in'], [.86, .8, 'out'], [1.06, -1.2], [1.24, 1.5, 'out'], [1.5, -1.3], [at, 2]], turn: [[0, 0], [.5, .4], [at, .3]], nod: [[0, 0], [.2, -.6], [.5, 1.4, 'in'], [at, 1.5]],
    'head.r': [[0, 0], [.22, 7], [.58, -9, 'in'], [.74, -4, 'out'], [1.4, -8], [at, -10]], 'head.x': [[0, 0], [.54, -4, 'in'], [at, 14]], 'head.y': [[0, 0], [at, 0]], 'jaw.r': [[0, 0], [.2, -6], [.56, 11, 'in'], [.8, 8], [1.8, 11], [at, 12]], 'near-ear.r': [[0, 0], [.2, -5], [.6, 27, 'in'], [1.8, 25], [at, 20]], 'far-ear.r': [[0, 0], [.2, -5], [.6, 24, 'in'], [1.8, 22], [at, 18]],
    glow: [[0, 0], [.12, .8], [.42, -2.6, 'in'], [.82, -2.6], [.86, 1.1, 'out'], [1.04, -2], [1.2, -2], [1.24, 1.4, 'out'], [1.4, .4], [1.9, 1.4], [at, 1.6, 'in']], 'eye.sy': [[0, 1], [.4, .15, 'in'], [1.9, .15], [at + .1, 1.25, 'out'], [5.2, 1]],
    flare: [[0, 0], [at - .03, 0], [at, 1, 'in'], [at + .07, 1], [at + .22, 0, 'out']],
  }, roar, {
    // 最後一踏，把話說完
    'body.x': [[3.62, 30], [3.82, -26, 'in']], 'body.y': [[3.62, -34], [3.82, 48, 'in3'], [4, 24, 'out']], 'body.r': [[3.62, 9], [3.82, -2.8, 'in3'], [4, -1, 'out']], 'body.sy': [[3.62, 1.02], [3.83, .95, 'in'], [4, .985]], 'body.sx': [[3.83, 1.02, 'in'], [4, 1]], puff: [[3.62, 1.8], [3.82, -1, 'in']], turn: [[3.82, -.7, 'in']], nod: [[3.62, -1], [3.82, 1.2, 'in']],
    'head.r': [[3.66, 16], [3.86, -10, 'in3'], [4.06, -3, 'out']], 'head.x': [[3.82, -10, 'in']], 'head.y': [[3.82, 0]], 'jaw.r': [[3.64, -4], [3.84, 11, 'in3'], [4.04, 6, 'out']], 'near-ear.r': [[3.66, 18], [3.88, -7, 'in']], 'far-ear.r': [[3.66, 16], [3.88, -7, 'in']], glow: [[3.82, 1.4, 'in'], [4.2, 0.9]],
  }, home(4.8, roar, { 'body.x': -.1, 'body.r': -.08, 'head.r': .16, 'jaw.r': .1, glow: .24 }), tails([[0, 0, 0], [.24, -8, 4], [.6, 14, -9, 'in'], [.88, 8, -5, 'out'], [1.08, 14, -9], [1.26, 5, -3, 'out'], [1.6, 13, -13], [at, 14, -15], [at + .24, -22, 21, 'out3'], [2.8, -16, 18], [3.3, -19, 19], [3.66, -26, 17], [3.88, 15, -2, 'in'], [4.2, -7, 9], [4.6, 3, 2], [5.2, 0, 0]]), walk('near-front', [[at + .01, at + .34, 0, 100], [3.5, 3.82, 0, 160, 3.68]], 5.2), walk('far-front', [[at + .01, at + .32, 0, 100], [3.48, 3.81, 0, 166, 3.68]], 5.2)),
  blink: [4.5],
  moments: [[at, 'launch'], [3.82, 'land'], [4.1, 'recover']],
  holds: [[at + .02, .14, .04], [3.825, .06, .1]],
  morph: [at + .02, .34],
  effects: [
    ...beats.flatMap((from, i) => [ripple(from, 640, .7 + i * .25), flare(from, [0, 0], 1.3 + i * .5, { on: 'core', layer: 'back' })]),
    dust(.5, 220, -1, 1.1, 908), dust(.5, 1140, 1, 1.1, 908), mist(.6, [560, 420], .8, { seconds: 1.1 }), mist(.8, [860, 420], .7, { seconds: 1.1, extra: true }), crack(1.26, 640, 2.6, 1.6, 914), freeze(1.3, 640, 2.2, 2.6),
    ...cage.map(([from, x, art, size, tilt, flip], i) => spike(art, from, x, size, { tilt, seconds: at + .06 - from + .3, layer: i > 3 ? 'front' : 'back', y: i > 3 ? 944 : 926, ...flip ? { flip } : {} })), ...cage.map(([from, x]) => dust(from, x, x < 680 ? -1 : 1, .7, 910)),
    // 冰炸開，雪花滿天
    ...burst(at, 1.4), ...boom(at, [680, 480], 2.4, { layer: 'back' }), ...chunks(at, [680, 560], 9, { speed: 1900, size: .7, spread: 82, seed: 69, seconds: 1.25, wide: 520 }), ...flakes(at, [660, 520], 20, { wide: 760, high: 300, wind: -300, rise: -380, seconds: 1.7, size: .4, seed: 70, gap: .04 }), ripple(at + .2, 660, 1.2, { extra: true }),
    spike('spire', at + .08, -190, 2, { tilt: -9, seconds: 1.7 }), spike('spire', at + .1, 1560, 2.1, { tilt: 9, seconds: 1.7, flip: true }), spike('burst', at + .16, 60, 1.2, { tilt: -10, seconds: 1.9 }), spike('burst', at + .18, 1320, 1.2, { tilt: 10, flip: true, seconds: 1.9, extra: true }), mist(at + .3, [680, 220], 2, { seconds: 1.6 }),
    // 天上的冰鏡把極光折下來，再一面一面碎掉
    ...([[2.62, 60, 60, 1, -12], [2.74, 1180, 0, 1.05, 11], [2.86, 620, -170, 1.2, 0]] as const).flatMap(([from, x, y, size, tilt], i) => [flare(from, [x, y], 1.2), glass(from, [x, y], size, 3.84 - from + i * .06, { tilt }), ...chips(3.86 + i * .06, [x, y], 4, { layer: 'back', speed: 700, size: .5, spread: 84, seed: 74 + i, seconds: .9 })]),
    gust(2.7, [1400, 300], [-1300, 80], 1.7, { seconds: 1, layer: 'back' }), gust(3.05, [1300, 640], [-1200, 20], 1.4, { seconds: .95, extra: true }),
    // 最後一踏
    ...impact(3.82, [320, 870], 1.3, { layer: 'back', flat: .3, star: false }), ripple(3.82, 320, .8), crack(3.82, 260, 1.3, 1.3, 916), ...chunks(3.82, [310, 870], 6, { speed: 1200, size: .45, spread: 80, seed: 77, seconds: .85, wide: 260 }), ...chips(3.82, [310, 870], 6, { speed: 1300, size: .42, spread: 78, seed: 78, seconds: .85, wide: 260 }), spike('burst', 3.83, 90, .9, { seconds: .95, tilt: -8 }), dust(3.82, 180, -1, 1.2, 910), dust(3.82, 520, 1, 1, 910),
  ],
} satisfies BossAction;
