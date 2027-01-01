import type { BossAction, EffectSpec } from '../../types';
import { boom, chain, crack, dust, flare, gather, puff, ripple, shards, sparks, spout, target, walk, wings, within } from '../moon';

const blow = 1.12, hit = 1.36, stop = 2.02, end = 3;
/** 從嘴裡噴出去的星霜：猛然伸長，一直抖動，收的時候從根部斷開往前飛走。 */
const stream = (from: number, seconds: number, size: number, late: number, extra?: true): EffectSpec => ({
  art: 'breath', on: 'mouth', layer: 'front', at: [-10, late * 26 - 10], from, seconds, light: true, ...extra ? { extra } : {},
  keys: {
    s: [[0, size * .5], [.12, size, 'out3'], [seconds, size * 1.05]], sx: [[0, .15], [.18, 1, 'out3'], ...Array.from({ length: Math.floor((seconds - .5) / .1) }, (_, i) => [.28 + i * .1, i % 2 ? 1.05 : .95, 'lin'] as const), [seconds, 1.1]],
    sy: [[0, .5], [.14, 1.1, 'out'], ...Array.from({ length: Math.floor((seconds - .5) / .08) }, (_, i) => [.22 + i * .08, i % 2 ? 1.14 : .86, 'lin'] as const), [seconds, .3, 'in']],
    r: [[0, -13], [.3, -17], [seconds * .6, -11], [seconds, -15]], x: [[0, 0], [seconds - .16, 0], [seconds, -190, 'in']], white: [[0, .8], [.12, 0]], a: [[0, 1], [seconds - .16, 1], [seconds, 0, 'lin']],
  },
});
// 星霜吐息：胸口鼓起、脖子往後收，星屑一點一點被吸進嘴裡，月冠越來越亮；前腳扣住地面，一道星霜直噴隊伍，地上結成一片冰晶。
export default {
  name: '星霜吐息', seconds: end, next: 'idle',
  keys: chain({
    ...wings([[0, 0, .06], [.36, .2, .3], [.96, 1, .1], [1.04, 1.05, .06], [blow + .06, -.5, 0, 'in'], [1.5, -.2, 0], [stop, -.35, .04], [2.5, .3, .1], [end, 0, .06]]),
    'body.x': [[0, 0], [.3, -8], [.94, 52], [1.02, 56], [blow, -34, 'heave'], [1.28, -14, 'out'], [1.5, -20], [1.74, -10], [stop, -16], [2.5, 4], [end, 0]], 'body.y': [[0, 0], [.3, 16], [.94, -8], [1.02, -10], [blow, 32, 'in3'], [1.36, 24], [stop, 26], [2.44, 8], [2.72, -3], [end, 0]], 'body.r': [[0, 0], [.3, -1], [.94, 5], [1.02, 5.4], [blow, -1.8, 'heave'], [stop, -1], [2.5, .7], [end, 0]],
    'body.sy': [[0, 1], [.96, 1.03], [blow, .97, 'in'], [stop, .978], [2.5, 1.008], [end, 1]], puff: [[0, 0], [.3, -.6], [.96, 2.4], [1.04, 2.6], [blow + .04, 1, 'in'], [stop, -1.3], [2.5, .4], [end, 0]], turn: [[0, 0], [.94, .8], [blow, -.8, 'heave'], [1.6, -.3], [1.86, -.7], [2.5, 0], [end, 0]], nod: [[0, 0], [.94, -1.2], [blow, 1, 'in'], [stop, .7], [end, 0]],
    'neck.r': [[0, 0], [.3, -4], [.94, 15], [1.03, 17], [blow, -9, 'heave'], [1.3, -5, 'out'], [1.54, -8], [1.78, -4], [stop, -7], [2.4, 3], [end, 0]], 'head.r': [[0, 0], [.3, -2], [.94, -7], [1.03, -9], [blow, 6, 'heave'], [1.5, 2], [1.74, 6], [1.94, 2], [2.1, 6], [2.5, -2], [end, 0]],
    'jaw.r': [[0, 2], [.3, 6], [.66, -5], [1, -8], [blow, -21, 'in'], ...Array.from({ length: 10 }, (_, i) => [blow + .08 + i * .08, i % 2 ? -18 : -22, 'lin'] as const), [2.18, -3], [2.5, 6], [end, 2]],
    'tail-1.r': [[0, 0], [.94, -9], [blow + .08, 8, 'in'], [1.6, 3], [2, 7], [2.5, -3], [end, 0]], 'tail-2.r': [[0, 0], [.98, -14], [blow + .14, 13, 'in'], [1.64, 5], [2.06, 10], [2.6, -5], [end, 0]],
    'eye.sy': [[0, 1], [.5, .8], [.96, 1.12], [blow, .55, 'in'], [stop, .6], [2.4, 1], [end, 1]], glow: [[0, 0], [.4, .7], [1.02, 1.7], [blow, 1.5, 'in'], [1.6, 1.3], [stop, 1], [2.5, -.1], [end, 0]],
  }, walk('near-front', [[.5, blow, -46, 84, .98], [2.28, 2.54, 0, 34]], end), walk('far-front', [[.48, blow - .01, -28, 80, .98], [2.4, 2.64, 0, 30]], end)),
  moments: [[1.02, 'launch'], [hit, 'hit'], [stop + .1, 'recover']],
  holds: [[hit + .003, .09, .08]],
  effects: within(end, [
    ...gather(.34, 'mouth', 11, { gap: .05 }), flare(.94, [0, 0], .7, { on: 'mouth' }), flare(.98, [0, 0], .9, { on: 'crown' }), flare(blow, [-30, 0], 1.3, { on: 'mouth' }), crack(blow, 460, 1.3, .7, 996), dust(blow, 620, 1, .9, 990), dust(blow, 1080, 1, .7, 990),
    stream(blow, stop - blow, 1, 0), stream(blow + .1, stop - blow - .04, .74, 1, true),
    boom(hit, [target - 20, 800], 1.25), boom(1.56, [target - 210, 860], .9, { extra: true }), boom(1.76, [target + 120, 870], .9, { extra: true }), flare(hit, [target - 20, 800], 1.4), ripple(hit, target, .8),
    { art: 'frozen', layer: 'back', at: [target - 20, 992], from: hit, seconds: 1.5, light: true, keys: { s: [[0, .3], [.2, 1.5, 'out3'], [1.5, 1.6]], sy: [[0, .8]], white: [[0, .7], [.14, 0]], cut: [[0, 0], [1, 0], [1.5, 1, 'lin']] } },
    spout('wave', hit + .02, target + 170, .8, { slide: -240, seconds: .9 }), spout('burst', hit + .08, target - 190, .85, { seconds: 1.15 }), spout('spire', hit + .16, target + 130, .8, { tilt: 6, seconds: 1.1 }), spout('burst', hit + .26, target - 10, .7, { layer: 'front', y: 1012, seconds: 1, extra: true }),
    ...shards(hit, [target, 900], 6, { speed: 1200, size: .32, spread: 80, seed: 33, seconds: .85, wide: 220 }), ...sparks(hit + .04, [target, 820], 12, { wide: 360, high: 180, seed: 35, gap: .05 }), dust(hit, target - 120, -1, 1.2, 990), puff(stop - .06, [target - 60, 860], .9, { seconds: .9, extra: true }),
  ]),
} satisfies BossAction;
