import type { BossAction, EffectSpec } from '../../types';
import { chain, crack, dust, flare, gust, impact, puff, ripple, shards, sparks, target, walk, wings, within } from '../moon';

const go = .74, hit = .9, back = 1.42, end = 2.2;
/** 翅尖劃出來的月光弧。 */
const arc = (from: number, x: number, y: number, size: number, r: number, extra?: true): EffectSpec => ({ art: 'slash', layer: 'front', at: [x, y], from, seconds: .42, light: true, flip: true, ...extra ? { extra } : {}, keys: { x: [[0, 120], [.42, -160, 'out3']], s: [[0, .7 * size], [.08, 1.5 * size, 'out3'], [.42, 1.7 * size]], r: [[0, r], [.42, r - 14, 'out']], white: [[0, 1], [.1, .2]], cut: [[0, 0], [.16, 0], [.42, 1, 'lin']] } });
const open = wings([[0, 0, .06], [.3, .5, .1], [go - .1, 1.25, 0], [go, 1.3, 0], [hit, .4, 0, 'in'], [1.1, .2, 0], [back, .7, .1], [end, 0, .06]]);
// 翼掃：重心往後收，近側的翅膀高高舉到身後；踏前一步，整片翅膀橫著掃過前方（用左右翻過去表現，像門一樣甩開），風和月光弧一起刮過隊伍。
export default {
  name: '翼掃', seconds: end, next: 'idle',
  keys: chain({
    ...open,
    'arm-a.sx': [[0, 1], [.42, 1.06], [go, 1.02], [go + .08, .12, 'in'], [hit, -1.1, 'out'], [1.08, -1.16], [1.24, -.96], [back - .1, .1, 'in'], [back + .12, 1, 'out'], [end, 1]],
    'body.x': [[0, 0], [.42, 56], [go - .06, 64], [hit, -58, 'heave'], [1.1, -48], [back, -12], [1.8, 6], [end, 0]], 'body.y': [[0, 0], [.42, 26], [go - .06, 32], [hit, 18, 'in'], [1.1, 26], [back, 6], [1.8, -4], [end, 0]], 'body.r': [[0, 0], [.42, 2.4], [go - .06, 3], [hit, -3.4, 'heave'], [1.1, -2.6], [back, .6], [end, 0]], 'body.sx': [[0, 1], [go - .06, .985], [hit, 1.02, 'in'], [back, 1], [end, 1]],
    turn: [[0, 0], [.42, 1.1], [go - .06, 1.4], [hit, -1.4, 'heave'], [1.1, -1.1], [back, .3], [end, 0]], nod: [[0, 0], [.42, -.4], [hit, .9, 'in'], [back, 0], [end, 0]], puff: [[0, 0], [.5, 1.3], [hit, -1, 'in'], [1.5, .6], [end, 0]],
    'neck.r': [[0, 0], [.42, 7], [go - .06, 9], [hit, -8, 'heave'], [1.12, -6], [1.5, 4], [end, 0]], 'head.r': [[0, 0], [.42, -8], [go - .06, -9], [hit + .02, 7, 'in'], [1.2, 3], [1.6, -3], [end, 0]], 'jaw.r': [[0, 2], [.4, 8], [go, 6], [hit, -13, 'in'], [1.2, -8], [1.5, 5], [end, 2]],
    'tail-1.r': [[0, 0], [.46, -9], [go - .04, -11], [hit + .06, 12, 'in'], [1.3, 6], [1.7, -4], [end, 0]], 'tail-2.r': [[0, 0], [.52, -13], [go, -15], [hit + .12, 17, 'in'], [1.4, 7], [1.8, -6], [end, 0]],
    'eye.sy': [[0, 1], [.4, .62], [go, .6], [hit, 1.1], [end, 1]], glow: [[0, 0], [go - .04, .7], [hit, 1.1, 'in'], [1.2, .3], [end, 0]],
  }, walk('near-front', [[.5, hit - .02, -64, 90, .7], [1.5, 1.76, 0, 36]], end), walk('far-hind', [[.2, .42, 26, 26], [1.62, 1.86, 0, 24]], end)),
  moments: [[go, 'launch'], [hit, 'hit'], [back, 'recover']],
  holds: [[hit + .003, .07, .08]],
  effects: within(end, [
    gust(.3, [1180, 420], .8, -240, { layer: 'back', seconds: .5, tilt: -14, extra: true }), ...sparks(.34, [1200, 260], 5, { wide: 200, high: 160, rise: -120, seed: 31, gap: .05 }),
    gust(go + .04, [460, 640], 1.35, -760, { seconds: .62, tilt: 6 }), gust(go + .1, [380, 830], 1.15, -700, { seconds: .6, tilt: 2 }), gust(go + .12, [420, 460], .95, -620, { seconds: .55, tilt: 10, extra: true }),
    arc(go + .08, 60, 600, 1.2, 8), arc(hit, target + 60, 760, 1.5, -6), arc(hit + .06, target - 80, 620, 1.1, 14, true),
    flare(hit, [target, 780], 1.3), ...impact(hit, [target - 20, 800], 1.05), ripple(hit, target, .75), crack(hit, target, 1.1, .8, 996), ...shards(hit, [target, 930], 6, { speed: 1150, size: .32, toward: -18, spread: 60, seed: 33, seconds: .8, wide: 220 }), dust(hit, target + 160, -1, 1.5, 990), dust(hit + .05, target - 120, -1, 1.2, 990), puff(hit + .04, [target - 80, 900], .8, { layer: 'front', drift: -200, seconds: .8 }), ...sparks(hit, [target, 760], 9, { wide: 300, high: 200, wind: -420, rise: -160, seed: 35, gap: .025, seconds: .8 }),
  ]),
} satisfies BossAction;
