import type { BossAction, EffectSpec } from '../../types';
import { boom, chain, crack, drops, dust, embers, flare, pool, ripple, smoke, spout, target, walk } from '../fire';

const blow = 1.06, hit = 1.32, stop = 1.96;
/** 從嘴裡噴出去的火：猛然伸長，一直抖動，收的時候從根部斷開往前飛走。 */
const stream = (from: number, seconds: number, size: number, late: number, extra?: true): EffectSpec => ({
  art: 'breath', on: 'mouth', layer: 'front', at: [-14, late * 30 - 14], from, seconds, light: true, ...extra ? { extra } : {},
  keys: {
    s: [[0, size * .5], [.12, size, 'out3'], [seconds, size * 1.05]], sx: [[0, .15], [.18, 1, 'out3'], ...Array.from({ length: Math.floor((seconds - .5) / .1) }, (_, i) => [.28 + i * .1, i % 2 ? 1.05 : .95, 'lin'] as const), [seconds, 1.1]],
    sy: [[0, .5], [.14, 1.1, 'out'], ...Array.from({ length: Math.floor((seconds - .5) / .08) }, (_, i) => [.22 + i * .08, i % 2 ? 1.14 : .86, 'lin'] as const), [seconds, .3, 'in']],
    r: [[0, -9], [.3, -12], [seconds * .6, -6], [seconds, -10]], x: [[0, 0], [seconds - .16, 0], [seconds, -190, 'in']], white: [[0, .7], [.12, 0]], a: [[0, 1], [seconds - .16, 1], [seconds, 0, 'lin']],
  },
});
// 熔岩吐息：前半身撐起來大口吸氣，火星全被吸進嘴裡；腳爪扣住地面，一道火焰直噴隊伍，頭跟著左右掃，地上燒成一片。
export default {
  name: '熔岩吐息', seconds: 2.9, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, -10], [.86, 50], [.96, 54], [blow, -34, 'heave'], [1.2, -12, 'out'], [1.4, -20], [1.6, -8], [1.8, -18], [stop, -14], [2.4, 4], [2.9, 0]], 'body.y': [[0, 0], [.3, 16], [.86, -14], [.96, -16], [blow, 34, 'in3'], [1.3, 24], [stop, 26], [2.34, 10], [2.62, -3], [2.9, 0]], 'body.r': [[0, 0], [.3, -1], [.86, 5.4], [.96, 5.8], [blow, -1.6, 'heave'], [stop, -.8], [2.4, .8], [2.9, 0]],
    'body.sy': [[0, 1], [.9, 1.035], [blow, .965, 'in'], [stop, .975], [2.4, 1.01], [2.9, 1]], 'body.sx': [[0, 1], [blow, 1.018, 'in'], [stop, 1.01], [2.9, 1]],
    puff: [[0, 0], [.3, -.6], [.9, 2.6], [.98, 2.8], [blow + .04, 1.2, 'in'], [stop, -1.4], [2.4, .4], [2.9, 0]], turn: [[0, 0], [.86, .8], [blow, -.8, 'heave'], [1.5, -.3], [1.8, -.7], [2.4, 0], [2.9, 0]], nod: [[0, 0], [.86, -1.2], [blow, 1.1, 'in'], [stop, .7], [2.9, 0]],
    'head.r': [[0, 0], [.3, -4], [.86, 17], [.97, 19], [blow, -6, 'heave'], [1.24, -1, 'out'], [1.44, -5], [1.66, 1], [1.86, -4], [2.02, 4], [2.4, -2], [2.9, 0]], 'head.x': [[0, 0], [.9, 14], [blow, -18, 'heave'], [stop, -12], [2.4, 0], [2.9, 0]],
    'jaw.r': [[0, 0], [.3, 6], [.6, -8], [.94, -12], [blow, -24, 'in'], ...Array.from({ length: 10 }, (_, i) => [blow + .08 + i * .08, i % 2 ? -21 : -25, 'lin'] as const), [2.1, -4], [2.4, 6], [2.9, 0]], 'tail.r': [[0, 0], [.86, -20], [blow + .06, 14, 'in'], [1.5, 6], [1.9, 11], [2.4, -6], [2.9, 0]],
    'eye.sy': [[0, 1], [.5, .8], [.9, 1.15], [blow, .55, 'in'], [stop, .6], [2.3, 1], [2.9, 1]], glow: [[0, 0], [.4, .8], [.94, 1.5], [blow, 1.5, 'in'], [1.5, 1.4], [stop, 1.2], [2.4, -.2], [2.9, 0]],
  }, walk('near-front', [[.46, blow, -50, 96, .92], [2.2, 2.46, 0, 34]], 2.9), walk('far-front', [[.44, blow - .01, -30, 90, .92], [2.32, 2.56, 0, 30]], 2.9)),
  moments: [[.96, 'launch'], [hit, 'hit'], [2.1, 'recover']],
  holds: [[hit + .003, .1, .08]],
  effects: [
    // 吸氣：火星往嘴裡收
    ...Array.from({ length: 9 }, (_, i): EffectSpec => { const a = 2.2 + i * .33, far = 330 + i % 3 * 90, x = Math.cos(a) * far, y = Math.sin(a) * far * .7; return { art: 'drop', on: 'mouth', layer: 'front', at: [0, 0], from: .36 + i * .055, seconds: .34, light: true, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, x], [.34, 0, 'in']], y: [[0, y], [.34, 0, 'in']], s: [[0, .12], [.1, .32, 'out'], [.34, .08, 'in']], r: [[0, a * 57 + 150]] } }; }),
    flare(.86, [0, 0], .7, { on: 'mouth' }), flare(blow, [-30, 0], 1.4, { on: 'mouth' }), crack(blow, 540, 1.3, .8, 914), dust(blow, 660, 1, .9, 908), dust(blow, 1200, 1, .7, 908),
    stream(blow, stop - blow, .92, 0), stream(blow + .1, stop - blow - .04, .7, 1, true),
    ...boom(hit, [target - 40, 740], 1.35), ...boom(1.5, [target - 220, 800], .95, { extra: true }), ...boom(1.7, [target + 110, 810], .95, { extra: true }), flare(hit, [target - 40, 740], 1.5), ripple(hit, target, .8), pool(hit - .04, target - 30, 1.7, 1.5),
    spout('splash', hit, target - 190, 1, { seconds: 1.15 }), spout('splash', hit + .08, target + 160, 1.05, { seconds: 1.15 }), spout('splash', hit + .16, target - 20, .8, { seconds: 1.05, layer: 'front', y: 938 }), spout('wave', 1.62, target + 330, .8, { seconds: .8, extra: true }),
    ...drops(hit, [target, 820], 9, { speed: 1350, size: .45, spread: 80, seed: 33, seconds: .9, wide: 220 }), ...embers(hit + .1, [target, 800], 9, { wide: 340, seed: 35, gap: .06 }), smoke(1.9, [target - 60, 700], 1.1, { seconds: .95 }), smoke(2, [target + 180, 740], .8, { seconds: .85, extra: true }), dust(hit, target - 120, -1, 1.2, 910),
  ],
} satisfies BossAction;
