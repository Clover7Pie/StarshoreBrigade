import type { BossAction, EffectSpec } from '../../types';
import { chain, chips, crack, dust, flakes, flare, freeze, gust, impact, leap, mist, ripple, spike, tails, target } from '../ice';

const hit = 1.12;
/** 爪痕：從右上往左下劃過去，先白後青。 */
const slash = (from: number, x: number, y: number, size: number, turn: number, more: Partial<EffectSpec> = {}): EffectSpec => ({ art: 'claw', layer: 'front', at: [x, y], from, seconds: .4, light: true, keys: { s: [[0, size * .7], [.06, size * 1.1, 'out3'], [.4, size * 1.16]], sx: [[0, .2], [.07, 1, 'out3']], r: [[0, turn - 14], [.08, turn, 'out3'], [.4, turn + 3]], x: [[0, 90], [.07, 0, 'out3']], y: [[0, -70], [.07, 0, 'out3']], white: [[0, 1], [.12, .2], [.2, 0]], cut: [[0, 0], [.18, 0], [.4, 1, 'lin']] }, ...more });
// 霜牙：壓低身子、尾巴收成一束，腳邊的霧往後捲；猛然撲到隊伍面前，張口一咬、前爪撕開寒霧，再輕巧地往後跳回原位。
export default {
  name: '霜牙', seconds: 2.9, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.34, 34], [.7, 52], [.8, 54], [1.1, -330], [1.2, -346, 'out'], [1.3, -330], [1.65, 0], [2.9, 0]], 'body.y': [[0, 0], [.36, 34], [.7, 54], [.8, 56], [.95, -76, 'out'], [1.11, 34, 'in'], [1.22, 24, 'out'], [1.3, 38], [1.46, -46, 'out'], [1.66, 28, 'in'], [1.9, -5], [2.3, 4], [2.9, 0]],
    'body.r': [[0, 0], [.4, -1.8], [.8, -2.6], [.95, 7, 'out'], [1.11, -5, 'in'], [1.24, -3], [1.33, -1], [1.48, 4], [1.67, -1.2], [2.9, 0]], 'body.sx': [[0, 1], [.74, .98], [.95, 1.04, 'out'], [1.12, 1.01], [1.4, 1], [2.9, 1]], 'body.sy': [[0, 1], [.74, .95], [.95, 1.02, 'out'], [1.12, .95, 'in'], [1.3, .99], [1.53, 1.015], [1.72, .965], [2.9, 1]],
    puff: [[0, 0], [.7, 1.2], [.94, -1], [1.2, .6], [2.9, 0]], turn: [[0, 0], [.7, .7], [1.1, -.9], [1.44, -.4], [2.9, 0]], nod: [[0, 0], [.7, 1.1], [.95, -1], [1.11, 1.3, 'in'], [1.6, -.4], [2.9, 0]],
    'head.r': [[0, 0], [.4, -4], [.78, -8], [.96, 12, 'out'], [1.1, -9, 'in3'], [1.2, -3, 'out'], [1.4, -6], [1.64, 6], [1.84, -3], [2.9, 0]], 'head.x': [[0, 0], [.76, 14], [1.1, -20, 'in'], [1.6, 0], [2.9, 0]], 'jaw.r': [[0, 0], [.7, 10], [.96, -16, 'out'], [1.1, 12, 'in3'], [1.36, 8], [1.6, 4], [2.9, 0]],
    'near-ear.r': [[0, 0], [.7, 14], [.96, 22], [1.2, 10], [1.8, -6], [2.9, 0]], 'far-ear.r': [[0, 0], [.7, 12], [.96, 20], [1.2, 9], [1.8, -6], [2.9, 0]],
    'eye.sy': [[0, 1], [.5, .7], [.78, .6], [.96, 1.15, 'out'], [1.5, 1], [2.9, 1]], glow: [[0, 0], [.4, .5], [.78, 1.4, 'in'], [1.12, 1.6], [1.5, .3], [2.9, 0]],
  }, tails([[0, 0, 0], [.42, 9, -9], [.76, 12, -13], [.96, -10, -10, 'out'], [1.14, 16, 6, 'out'], [1.34, -8, 7], [1.58, 8, -6], [1.86, -6, 4], [2.9, 0, 0]]), leap([[.8, 1.1, -330, 92], [1.31, 1.65, 0, 84]], 2.9)),
  moments: [[.8, 'launch'], [hit, 'hit'], [1.36, 'recover']],
  holds: [[hit + .003, .09, .05]],
  effects: [
    mist(.3, [420, 880], .7, { seconds: .8, drift: 120 }), mist(.42, [900, 880], .8, { seconds: .8, drift: 160 }), ...flakes(.3, [560, 800], 6, { layer: 'back', wide: 420, high: 60, wind: 240, rise: -60, seconds: .7, size: .22, seed: 4, gap: .05 }), flare(.68, [0, -90], .6, { on: 'face' }),
    dust(.82, 960, 1, 1.1, 908), dust(.84, 520, 1, .9, 908), gust(.84, [760, 620], [-560, 60], 1.25, { seconds: .5, layer: 'back' }), gust(.9, [520, 800], [-520, 0], .9, { seconds: .45, extra: true }),
    slash(1.06, target - 60, 640, 1.35, -14), slash(1.16, target + 50, 720, 1.15, 16, { flip: true }), ...impact(hit, [target - 40, 700], 1.15), ...chips(hit, [target - 40, 720], 8, { speed: 1300, size: .42, toward: -20, spread: 74, seed: 17, seconds: .85, wide: 110 }), flare(hit, [target - 40, 680], 1.2),
    ripple(hit, target, .7), freeze(hit, target + 40, 1.2, 1.1), crack(hit, target, 1.1, 1, 916), spike('burst', hit + .01, target - 190, .66, { seconds: .8, tilt: -10 }), spike('burst', hit + .05, target + 190, .55, { seconds: .75, tilt: 8, flip: true, extra: true }), mist(hit + .04, [target - 60, 800], .8, { seconds: .75, drift: -120, layer: 'front' }), dust(hit, target - 150, -1, 1, 910),
    dust(1.67, 260, -1, .8, 908), dust(1.67, 1040, 1, .8, 908),
  ],
} satisfies BossAction;
