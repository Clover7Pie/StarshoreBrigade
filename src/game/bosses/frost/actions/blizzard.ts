import type { BossAction, EffectSpec } from '../../types';
import { boom, chain, chips, chunks, crack, dust, flakes, flare, freeze, gust, impact, mist, ripple, spike, tails, target, walk } from '../ice';

const whip = 1.3, hit = 1.66, stop = 2.3;
/** 從嘴裡噴出去的寒氣：猛然伸長，一直抖動，收的時候從根部斷開往前飛走。 */
const stream = (from: number, seconds: number, size: number, late: number, extra?: true): EffectSpec => ({
  art: 'breath', on: 'mouth', layer: 'front', at: [-10, late * 26 - 8], from, seconds, light: true, ...extra ? { extra } : {},
  keys: {
    s: [[0, size * .5], [.12, size, 'out3'], [seconds, size * 1.05]], sx: [[0, .15], [.18, 1, 'out3'], ...Array.from({ length: Math.floor((seconds - .5) / .1) }, (_, i) => [.28 + i * .1, i % 2 ? 1.05 : .95, 'lin'] as const), [seconds, 1.1]],
    sy: [[0, .5], [.14, 1.1, 'out'], ...Array.from({ length: Math.floor((seconds - .5) / .08) }, (_, i) => [.22 + i * .08, i % 2 ? 1.14 : .86, 'lin'] as const), [seconds, .3, 'in']],
    r: [[0, -7], [.3, -10], [seconds * .6, -4], [seconds, -8]], x: [[0, 0], [seconds - .16, 0], [seconds, -190, 'in']], white: [[0, .7], [.12, 0]], a: [[0, 1], [seconds - .16, 1], [seconds, 0, 'lin']],
  },
});
// 九尾吹雪：九條尾巴全部豎起來、一圈一圈把雪捲到背後；整把尾巴往前一甩，雪浪貼著地衝過去，張口噴出寒氣，暴風雪把隊伍整個吞沒。
export default {
  name: '九尾吹雪', seconds: 3.4, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.34, -10], [1, 46], [1.18, 52], [whip, -46, 'heave'], [1.46, -30, 'out'], [hit, -38], [1.9, -26], [2.1, -36], [stop, -28], [2.8, 3], [3.4, 0]], 'body.y': [[0, 0], [.34, 26], [.7, 40], [1, 46], [1.18, 50], [whip, 14, 'in3'], [1.46, 26, 'out'], [hit + .08, 34], [stop, 28], [2.8, -5], [3.1, 3], [3.4, 0]],
    'body.r': [[0, 0], [.4, -1.6], [1, -3.6], [1.18, -4], [whip, 3.4, 'heave'], [1.5, 1.6], [stop, 1], [2.8, -.6], [3.4, 0]], 'body.sy': [[0, 1], [.4, .97], [1.18, .945], [whip, 1.02, 'in3'], [1.5, .985], [stop, .985], [2.8, 1.01], [3.4, 1]], 'body.sx': [[0, 1], [1.18, 1.015], [whip, .995, 'in'], [3.4, 1]],
    puff: [[0, 0], [.4, -.4], [1.18, 2.4], [whip + .06, 1, 'in'], [stop, -1.4], [2.8, .4], [3.4, 0]], turn: [[0, 0], [.5, .5], [.8, -.3], [1.1, .8], [whip, -.9, 'heave'], [1.9, -.3], [2.1, -.7], [2.8, 0], [3.4, 0]], nod: [[0, 0], [.4, .8], [1.18, 1.3], [whip, -.8, 'in3'], [1.5, .6], [stop, .6], [3.4, 0]],
    'head.r': [[0, 0], [.4, -5], [1, -8], [1.18, -9], [whip, 9, 'in3'], [1.46, -3, 'out'], [1.7, 2], [1.94, -4], [2.16, 1], [stop, -2], [2.7, 4], [3.4, 0]], 'head.x': [[0, 0], [1.18, 18], [whip, -16, 'heave'], [stop, -10], [2.8, 0], [3.4, 0]], 'jaw.r': [[0, 0], [.5, 10], [1.18, 12], [whip + .02, -16, 'in'], ...Array.from({ length: 10 }, (_, i) => [whip + .1 + i * .09, i % 2 ? -14 : -18, 'lin'] as const), [2.5, 6], [3.4, 0]],
    'near-ear.r': [[0, 0], [1.1, 15], [whip + .04, -6, 'in'], [1.5, 16], [stop, 14], [3, -3], [3.4, 0]], 'far-ear.r': [[0, 0], [1.1, 13], [whip + .04, -6, 'in'], [1.5, 14], [stop, 12], [3, -3], [3.4, 0]],
    'eye.sy': [[0, 1], [.7, .7], [1.18, .6], [whip, 1.2, 'in'], [1.6, .7], [stop, .8], [2.8, 1], [3.4, 1]], glow: [[0, 0], [.5, .7], [1.18, 1.5, 'in'], [whip, 1.7], [stop, 1.2], [2.8, -.1], [3.4, 0]],
  }, tails([[0, 0, 0], [.3, 10, -8], [.62, -34, 10, 'out'], [.84, -24, 16], [1.04, -40, 12], [1.18, -44, 13], [1.36, 20, -4, 'out'], [1.62, -8, 10], [1.86, 9, 5], [2.1, -7, 9], [2.4, 6, 2], [2.8, -4, 3], [3.4, 0, 0]], { late: .06 }), walk('near-front', [[.5, whip, -44, 60, 1.18], [2.6, 2.86, 0, 34]], 3.4), walk('far-front', [[.48, whip - .01, -30, 54, 1.18], [2.72, 2.98, 0, 30]], 3.4)),
  moments: [[1.18, 'launch'], [hit, 'hit'], [2.4, 'recover']],
  holds: [[hit + .003, .13, .06]],
  effects: [
    // 雪在尾巴後面捲成一團
    ...([[.42, 1180, 500, 1], [.6, 1320, 300, 1.15], [.78, 1120, 200, 1.2], [.96, 1340, 420, 1.3]] as const).map(([from, x, y, size], i) => gust(from, [x, y], [i % 2 ? -260 : 240, i % 2 ? 60 : -90], size, { seconds: .55, layer: 'back', tilt: i % 2 ? 6 : -10, ...i % 2 ? {} : { flip: true as const } })),
    ...flakes(.4, [1180, 480], 14, { layer: 'back', wide: 320, high: 300, wind: 120, rise: -240, seconds: .9, size: .34, seed: 40, gap: .05 }), flare(1.08, [0, -40], 1.1, { on: 'tail', layer: 'back' }), mist(.9, [1160, 780], 1.1, { seconds: .7, drift: 60 }),
    flare(whip, [-20, 0], 1.2, { on: 'mouth' }), stream(whip, stop - whip, .9, 0), stream(whip + .1, stop - whip - .04, .68, 1, true),
    spike('wave', whip, 260, 1.05, { seconds: .62, slide: -620 }), spike('wave', whip + .06, 420, .8, { seconds: .6, slide: -640, layer: 'front', y: 940, extra: true }), gust(whip, [600, 260], [-900, 120], 1.7, { seconds: .7, layer: 'back' }), gust(whip + .1, [300, 480], [-760, 80], 1.35, { seconds: .7 }),
    ...boom(hit, [target, 660], 1.9), ...boom(hit + .18, [target - 260, 780], 1.1), ...boom(hit + .32, [target + 240, 760], 1, { extra: true }), ...impact(hit, [target, 660], 1.6, { layer: 'back' }), ripple(hit, target, 1.1), freeze(hit, target, 2.1, 1.5), crack(hit, target, 1.4, 1.6, 916),
    spike('spire', hit, target - 40, 1.45, { seconds: 1.2 }), spike('burst', hit + .06, target - 330, 1.15, { seconds: 1.1, tilt: -9 }), spike('burst', hit + .1, target + 300, 1.05, { seconds: 1.05, tilt: 8, flip: true }), spike('wave', hit + .08, target - 60, 1.25, { seconds: .95, slide: -240, layer: 'front', y: 944 }),
    // 停不下來的暴風雪
    ...([[.1, 520, 1.5], [.28, 700, 1.2], [.46, 420, 1.35], [.6, 620, 1.1]] as const).map(([late, y, size], i) => gust(hit + late, [target + 420, y], [-880, i % 2 ? 90 : -60], size, { seconds: .62, tilt: i % 2 ? 6 : -6, ...i > 1 ? { extra: true as const } : {} })),
    ...flakes(hit, [target + 260, 520], 18, { wide: 420, high: 320, wind: -760, rise: -60, seconds: 1, size: .36, seed: 44, gap: .035 }), ...chips(hit, [target, 760], 10, { speed: 1700, size: .5, spread: 72, seed: 38, seconds: 1.1, wide: 200 }), ...chunks(hit, [target, 820], 6, { layer: 'back', speed: 1500, size: .55, spread: 74, seed: 46, seconds: 1.1, wide: 240 }), mist(hit + .34, [target - 60, 620], 1.6, { seconds: 1.1, layer: 'front', extra: true }), dust(hit, target - 140, -1, 1.4, 912), dust(hit, target + 200, 1, 1.2, 912),
  ],
} satisfies BossAction;
