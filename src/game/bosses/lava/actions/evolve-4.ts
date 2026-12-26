import type { BossAction } from '../../types';
import { boom, burst, chain, crack, drops, dust, embers, flare, home, howl, impact, pool, ripple, rocks, shot, smoke, spout, walk } from '../fire';

const at = 2.16, roar = howl(at, 3.5, 1.24), beats = [.86, 1.24] as const;
/** 從四面圍上來、把牠裹住的火柱和黑岩：[第幾秒, 橫向, 圖, 大小, 斜度, 翻面]。 */
const cage = [[1.42, 60, 'blade', 1.2, 8, true], [1.52, 1560, 'blade', 1.2, -8, false], [1.62, 300, 'geyser', 1.5, 6, true], [1.72, 1330, 'geyser', 1.5, -6, false], [1.82, 560, 'geyser', 1.9, 4, true], [1.9, 1080, 'geyser', 1.9, -4, false]] as const;
// 最後一次換階「煉獄大爆發」：先像冷掉一樣趴下去、光全熄；心跳兩下，火柱從四面圍起來把牠吞沒，
// 整團一起炸開，背上燒起整片烈焰；最長的一聲咆哮之後，前爪重重砸下，天色跟著暗下來。
export default {
  name: '換階煉獄大爆發', seconds: 5.2, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 18], [1.3, 16], [1.8, 20], [at, 18]], 'body.y': [[0, 0], [.2, -6], [.5, 84, 'in'], [.62, 72, 'out'], [.8, 84], [.88, 64, 'out'], [1.08, 84], [1.26, 56, 'out'], [1.5, 82], [at, 86]], 'body.r': [[0, 0], [.2, 1], [.5, -2, 'in'], [1.3, -1.8], [at, -2.4]], 'body.sy': [[0, 1], [.5, .94, 'in'], [.88, 1, 'out'], [1.06, .95], [1.26, 1.02, 'out'], [1.5, .95], [at, .935]], 'body.sx': [[0, 1], [.5, 1.02, 'in'], [at, 1.03]],
    puff: [[0, 0], [.5, -1.4, 'in'], [.86, .8, 'out'], [1.06, -1.2], [1.24, 1.5, 'out'], [1.5, -1.3], [at, 2]], turn: [[0, 0], [.5, .4], [at, .3]], nod: [[0, 0], [.2, -.6], [.5, 1.4, 'in'], [at, 1.5]],
    'head.r': [[0, 0], [.22, 7], [.58, -8, 'in'], [.74, -3, 'out'], [1.4, -7], [at, -8]], 'head.x': [[0, 0], [.54, -4, 'in'], [at, 14]], 'head.y': [[0, 0], [at, 0]], 'jaw.r': [[0, 0], [.2, -8], [.56, 8, 'in'], [.8, 5], [1.8, 8], [at, 9]], 'tail.r': [[0, 0], [.24, -10], [.6, 14, 'in'], [1.4, 12], [at, 15]],
    glow: [[0, 0], [.12, .8], [.42, -2.6, 'in'], [.82, -2.6], [.86, 1.1, 'out'], [1.04, -2], [1.2, -2], [1.24, 1.4, 'out'], [1.4, .4], [1.9, 1.4], [at, 1.6, 'in']], 'eye.sy': [[0, 1], [.4, .15, 'in'], [1.9, .15], [at + .1, 1.3, 'out'], [5.2, 1]],
    flare: [[0, 0], [at - .03, 0], [at, 1, 'in'], [at + .07, 1], [at + .22, 0, 'out']],
  }, roar, {
    // 最後一砸，把話說完
    'body.x': [[3.62, 34], [3.82, -26, 'in']], 'body.y': [[3.62, -30], [3.82, 54, 'in3'], [4, 28, 'out']], 'body.r': [[3.62, 11], [3.82, -2.4, 'in3'], [4, -1, 'out']], 'body.sy': [[3.62, 1.02], [3.83, .94, 'in'], [4, .985]], 'body.sx': [[3.83, 1.025, 'in'], [4, 1]], puff: [[3.62, 1.8], [3.82, -1, 'in']], turn: [[3.82, -.7, 'in']], nod: [[3.62, -1], [3.82, 1.2, 'in']],
    'head.r': [[3.66, 14], [3.86, -8, 'in3'], [4.06, -2, 'out']], 'head.x': [[3.82, -10, 'in']], 'head.y': [[3.82, 0]], 'jaw.r': [[3.64, -16], [3.84, 8, 'in3'], [4.04, 3, 'out']], 'tail.r': [[3.66, 14], [3.88, -17, 'in']], glow: [[3.82, 1.4, 'in'], [4.2, 0.9]],
  }, home(4.8, roar, { 'body.x': -.1, 'body.r': -.08, 'head.r': .16, 'jaw.r': .1, 'tail.r': .22, glow: .24 }), walk('near-front', [[at + .01, at + .34, 0, 110], [3.5, 3.82, 0, 170, 3.68]], 5.2), walk('far-front', [[at + .01, at + .32, 0, 110], [3.48, 3.81, 0, 180, 3.68]], 5.2)),
  blink: [4.5],
  moments: [[at, 'launch'], [3.82, 'land'], [4.1, 'recover']],
  holds: [[at + .02, .14, .04], [3.825, .06, .1]],
  morph: [at + .02, .34],
  effects: [
    ...beats.flatMap((from, i) => [ripple(from, 820, .7 + i * .25), flare(from, [0, 0], 1.3 + i * .5, { on: 'back', layer: 'back' })]),
    dust(.5, 400, -1, 1.1, 908), dust(.5, 1300, 1, 1.1, 908), smoke(.6, [740, 360], .8, { seconds: 1.1 }), smoke(.8, [980, 360], .7, { seconds: 1.1, extra: true }), crack(1.26, 800, 2.6, 1.6, 914), pool(1.3, 800, 2, 2.6),
    ...cage.map(([from, x, art, size, tilt, flip], i) => spout(art, from, x, size, { tilt, seconds: at + .06 - from + .3, layer: i > 3 ? 'front' : 'back', y: i > 3 ? 944 : 926, ...flip ? { flip } : {} })), ...cage.map(([from, x]) => dust(from, x, x < 840 ? -1 : 1, .7, 910)),
    // 火柱炸開，火星滿天
    ...burst(at, 1.4), ...boom(at, [840, 460], 2.4, { layer: 'back' }), ...embers(at, [800, 620], 20, { wide: 760, high: 260, wind: -200, rise: -640, seconds: 1.7, size: .34, seed: 70, gap: .04 }), ripple(at + .2, 820, 1.2, { extra: true }),
    spout('geyser', at + .08, -80, 1.9, { tilt: -8, seconds: 1.5 }), spout('geyser', at + .1, 1680, 2, { tilt: 8, seconds: 1.5, flip: true }), spout('blade', at + .16, 180, 1.1, { tilt: -8, seconds: 2 }), spout('blade', at + .18, 1430, 1.1, { tilt: 8, flip: true, seconds: 2, extra: true }), smoke(at + .3, [840, 160], 2, { seconds: 1.8 }),
    // 噴上天的熔岩彈掉在兩旁
    shot(2.9, .4, [520, -260], [40, 860], .8, { gravity: 700, layer: 'back' }), ...boom(3.3, [40, 830], .8, { layer: 'back' }), shot(3.1, .4, [2000, -260], [1620, 860], .9, { gravity: 700, layer: 'back' }), ...boom(3.5, [1620, 830], .9, { layer: 'back' }),
    // 最後一砸
    ...impact(3.82, [470, 870], 1.3, { layer: 'back', flat: .3, star: false }), ripple(3.82, 470, .8), crack(3.82, 370, 1.3, 1.3, 916), ...rocks(3.82, [450, 870], 6, { speed: 1200, size: .5, spread: 80, seed: 77, seconds: .85, wide: 260 }), ...drops(3.82, [450, 870], 6, { speed: 1300, size: .45, spread: 78, seed: 78, seconds: .85, wide: 260 }), spout('splash', 3.83, 240, .9, { seconds: .9, tilt: -4 }), dust(3.82, 320, -1, 1.2, 910), dust(3.82, 650, 1, 1, 910),
  ],
} satisfies BossAction;
