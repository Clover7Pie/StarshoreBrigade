import type { BossAction, EffectSpec } from '../../types';
import { boom, chain, crack, dust, gather, impact, puff, ripple, shards, spout, target, walk, waves, wings, within } from '../moon';

const open = 1.5, hit = 1.96, end = 3.7;
/** 蝕火：貼著地往隊伍燒過去。 */
const flame = (from: number, x: number, y: number, size: number, slide: number, extra?: true): EffectSpec => ({ art: 'flame', layer: 'back', at: [x, y], from, seconds: .75, flip: true, ...extra ? { extra } : {}, keys: { x: [[0, 0], [.75, slide, 'out']], s: [[0, .3 * size], [.14, size, 'out3'], [.75, 1.15 * size]], sy: [[0, .6], [.2, 1.1, 'out'], [.4, .9], [.75, 1.05]], cut: [[0, 0], [.4, 0], [.75, 1, 'lin']] } });
const quake = (from: number, to: number, value: number, by: number) => Array.from({ length: Math.floor((to - from) / .07) }, (_, i) => [from + i * .07, value + (i % 2 ? by : -by), 'lin'] as const);
// 月蝕咆哮：翅膀合起來把自己包住，身上的光一點一點滅掉，黑色的蝕火往月冠裡收；全黑停了一下，翅膀猛然炸開，黑紅的光環跟著咆哮一路炸到隊伍那邊。
export default {
  name: '月蝕咆哮', seconds: end, next: 'idle',
  keys: chain({
    ...wings([[0, 0, .06], [.5, -.2, .8], [1.1, -.45, 1.05], [open - .04, -.5, 1.1], [open + .1, 1.35, 0, 'out3'], [1.8, 1.1, 0], [2.4, .9, 0], [3, .3, .12], [end, 0, .06]]),
    'body.x': [[0, 0], [.5, 26], [1.1, 40], ...quake(1.14, open - .06, 42, 4), [open, 46], [open + .12, -44, 'out3'], [hit, -34], [2.5, -26], [3, 6], [end, 0]], 'body.y': [[0, 0], [.5, 36], [1.1, 62], [open, 70], [open + .12, -6, 'out3'], [hit, 14], [2.5, 16], [3, -3], [end, 0]], 'body.r': [[0, 0], [.6, -2], [open, -3], [open + .12, 6.5, 'out3'], [hit, 3], [2.5, 2.4], [3, .4], [end, 0]],
    'body.sy': [[0, 1], [1.1, .955], [open, .94], [open + .12, 1.03, 'out3'], [2, 1], [end, 1]], 'body.sx': [[0, 1], [1.1, 1.01], [open, 1.018], [open + .12, .988, 'out3'], [2, 1], [end, 1]], puff: [[0, 0], [1.1, -1.4], [open, -1.6], [open + .12, 2.6, 'out3'], [2.5, 1], [end, 0]], turn: [[0, 0], [1.1, .9], [open, 1], [open + .12, -1.1, 'out3'], [2.5, -.4], [end, 0]], nod: [[0, 0], [1.1, 1.4], [open, 1.6], [open + .12, -1.4, 'out3'], [2.5, -.6], [end, 0]],
    'neck.r': [[0, 0], [.6, -9], [1.1, -14], [open, -15], [open + .13, 13, 'out3'], [hit, 6], ...quake(2.02, 2.5, 5, 1), [3, 2], [end, 0]], 'head.r': [[0, 0], [.6, -8], [1.1, -13], [open, -14], [open + .14, 8, 'out3'], ...quake(open + .22, 2.5, 3, 1.8), [3, -3], [end, 0]],
    'jaw.r': [[0, 2], [.6, 8], [open, 9], [open + .1, -22, 'out3'], ...quake(open + .18, 2.5, -19, 2.4), [2.8, 4], [end, 2]], 'tail-1.r': [[0, 0], [1.1, 12], [open, 13], [open + .16, -12, 'out3'], [2.4, -5], [3, 3], [end, 0]], 'tail-2.r': [[0, 0], [1.1, 17], [open, 18], [open + .22, -18, 'out3'], [2.4, -8], [3.1, 5], [end, 0]],
    'halo.s': [[0, 1], [1.1, .82], [open, .78], [open + .14, 1.22, 'out3'], [2.4, 1.1], [end, 1]], 'halo.r': [[0, 0], [open, -50], [open + .3, 30, 'out'], [2.6, 10], [end, 0]], 'halo.y': [[0, 0], [open, 40], [open + .14, -30, 'out3'], [end, 0]], 'float-b.r': [[0, 0], [open, 16], [open + .2, -18, 'out3'], [end, 0]],
    'eye.sy': [[0, 1], [.8, .3], [open - .1, .16], [open + .08, 1.25, 'out3'], [2.5, 1], [end, 1]], glow: [[0, 0], [.7, -.8], [1.3, -1.6], [open - .02, -1.8], [open + .06, 2.8, 'out3'], [hit, 2.2], [2.5, 1.2], [3, 0], [end, 0]],
  }, walk('near-front', [[open - .02, open + .24, -70, 90], [2.86, 3.12, 0, 34]], end), walk('far-front', [[open, open + .24, -40, 80], [2.96, 3.2, 0, 30]], end)),
  moments: [[open, 'launch'], [hit, 'hit'], [2.8, 'recover']],
  holds: [[open - .02, .1, .12], [hit + .003, .13, .05]],
  effects: within(end, [
    ...gather(.3, 'crown', 8, { far: 520, gap: .11, seconds: .5, size: .32, art: 'flame' }), ...gather(.5, 'crown', 8, { far: 420, gap: .08, seconds: .42, size: .28, art: 'chunk-dark' }),
    { art: 'ring-red', layer: 'back', on: 'crown', at: [120, 60], from: .7, seconds: .8, light: true, keys: { s: [[0, 3], [.8, .4, 'in']], spin: [[0, 0], [.8, -120]], a: [[0, 0], [.2, .8], [.8, 1]] } },
    { art: 'rays-red', layer: 'back', at: [520, 520], from: open + .02, seconds: .75, light: true, flash: true, keys: { s: [[0, 1.6], [.12, 4.2, 'out3'], [.75, 4.8]], r: [[0, 0], [.75, 20]], a: [[0, 1], [.4, .85], [.75, 0]] } },
    ripple(open + .03, 640, 1.3), crack(open + .04, 560, 1.9, 1.5, 998), ...shards(open + .03, [620, 760], 9, { layer: 'back', speed: 1550, size: .46, spread: 80, seed: 51, seconds: 1.1, wide: 460, dark: true }), dust(open + .04, 300, -1, 1.5, 990), dust(open + .04, 1100, 1, 1.4, 990), ...waves(open + .08, 6, { gap: .11, size: 1.35, red: true }),
    flame(open + .1, 330, 990, 1.1, -420), flame(open + .22, 60, 1000, 1.3, -420), flame(open + .34, -120, 990, 1.2, -380, true),
    spout('spire-red', open + .16, 260, .8, { tilt: -10 }), spout('burst-red', open + .24, 70, .95, { seconds: 1.1 }), spout('spire-red', open + .34, -90, 1.25, { tilt: -12, seconds: 1.3 }), spout('burst-red', hit, target + 20, 1.45, { seconds: 1.3 }), spout('spire-red', hit + .05, target - 210, 1.35, { tilt: 10, seconds: 1.25 }), spout('burst-red', hit + .12, target - 30, .95, { layer: 'front', y: 1016, seconds: 1.05, extra: true }),
    { art: 'rays-red', layer: 'front', at: [target, 790], from: hit, seconds: .34, light: true, flash: true, keys: { s: [[0, 1], [.07, 3, 'out3'], [.34, 3.4]], r: [[0, 0], [.34, 14]], a: [[0, 1], [.14, .9], [.34, 0]] } },
    boom(hit, [target, 800], 1.7, { red: true }), boom(hit + .16, [target - 230, 880], 1.15, { red: true }), boom(hit + .26, [target + 210, 880], 1.1, { red: true, extra: true }), ...impact(hit, [target, 820], 1.4, { star: false }), ripple(hit, target, 1.2), crack(hit, target, 1.5, 1.4, 998), ...shards(hit, [target, 900], 9, { speed: 1500, size: .42, spread: 82, seed: 55, seconds: 1, wide: 280, dark: true }), dust(hit, target - 120, -1, 1.5, 990), puff(hit + .4, [target - 100, 860], 1.1, { extra: true, drift: -80 }),
  ]),
} satisfies BossAction;
