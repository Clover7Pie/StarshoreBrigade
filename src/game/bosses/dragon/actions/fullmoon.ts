import type { BossAction, EffectSpec } from '../../types';
import { boom, chain, crack, dust, flare, gather, impact, puff, ripple, shards, sparks, spout, target, walk, waves, wings, within } from '../moon';

const cry = 1, crash = 1.86, hit = 2.02, end = 3.4;
/** 從天上落下來的月光碎塊：斜斜砸在隊伍那邊。 */
const meteor = (at: number, x: number, size: number, extra?: true): EffectSpec[] => { const fly = .3, from = at - fly; return [
  { art: 'chunk', layer: 'front', at: [x + 420, -240], from, seconds: fly, light: true, fly: [-420 / fly, 1150 / fly, 0, 520], ...extra ? { extra } : {}, keys: { s: [[0, size * .7], [fly, size, 'in']] } },
  boom(at, [x, 900], size * .95, extra ? { extra } : {}), ripple(at, x, size * .5, { extra: true }), ...shards(at, [x, 930], extra ? 2 : 4, { speed: 1050, size: size * .3, spread: 76, seed: Math.round(at * 50), seconds: .75, wide: 90 }),
]; };
// 滿月咆哮：前半身整個撐起來、翅膀張到最開，月冠對著滿月長嘯，月光一圈一圈往外盪；接著前腳重重落下，月晶從牠腳邊一路竄到隊伍面前，天上的碎塊跟著砸下來。
export default {
  name: '滿月咆哮', seconds: end, next: 'idle',
  keys: chain({
    ...wings([[0, 0, .06], [.34, -.4, .5], [cry, 1.15, 0, 'over'], [1.5, 1.05, 0], [1.7, 1.45, 0], [crash, -.7, 0, 'in3'], [2.2, -.4, 0], [2.8, .3, .1], [end, 0, .06]]),
    'body.x': [[0, 0], [.34, -14], [.78, 40], [cry, 52], [1.68, 66], [crash, -30, 'in3'], [2.2, -20], [2.8, 6], [end, 0]], 'body.y': [[0, 0], [.34, 40], [.8, -40], [cry, -52], [1.68, -72], [crash, 60, 'in3'], [2.02, 46], [2.2, 40], [2.8, -5], [end, 0]], 'body.r': [[0, 0], [.34, -2], [.8, 11], [cry, 13], [1.68, 16], [crash, -3, 'in3'], [2.2, -1.8], [2.8, .8], [end, 0]],
    'body.sy': [[0, 1], [.34, .965], [cry, 1.03], [1.68, 1.035], [crash, .93, 'in3'], [2.02, .98, 'out'], [end, 1]], 'body.sx': [[0, 1], [.34, 1.012], [cry, .99], [crash, 1.03, 'in3'], [2.1, 1.006], [end, 1]], puff: [[0, 0], [.34, -.8], [cry, 2.6], [1.68, 1.4], [crash, -1.4, 'in'], [2.6, .6], [end, 0]], turn: [[0, 0], [.34, .6], [cry, -.4], [1.68, .4], [crash, -.8, 'in'], [2.6, .2], [end, 0]], nod: [[0, 0], [.34, 1], [cry, -1.6], [1.68, -1.8], [crash, 1.4, 'in'], [2.8, 0], [end, 0]],
    'neck.r': [[0, 0], [.34, -8], [cry - .04, 20, 'out'], [1.6, 22], [1.7, 18], [crash, -9, 'in3'], [2.2, -5], [2.8, 3], [end, 0]], 'head.r': [[0, 0], [.34, -6], [cry, 24, 'out'], ...Array.from({ length: 7 }, (_, i) => [cry + .09 + i * .085, i % 2 ? 25 : 22, 'lin'] as const), [1.72, 6], [crash + .02, -6, 'in'], [2.2, 1], [2.7, -3], [end, 0]],
    'jaw.r': [[0, 2], [.34, 9], [cry - .02, -20, 'out'], ...Array.from({ length: 7 }, (_, i) => [cry + .07 + i * .085, i % 2 ? -17 : -21, 'lin'] as const), [1.72, -8], [crash, -16, 'in'], [2.3, -4], [2.7, 5], [end, 2]],
    'tail-1.r': [[0, 0], [.36, 8], [cry, -9], [1.7, -11], [crash + .08, 11, 'in'], [2.5, 3], [end, 0]], 'tail-2.r': [[0, 0], [.4, 12], [cry + .06, -14], [1.74, -16], [crash + .14, 17, 'in'], [2.6, 4], [end, 0]], 'halo.r': [[0, 0], [cry, 24], [crash, 40], [2.6, 8], [end, 0]], 'halo.s': [[0, 1], [.4, .94], [cry, 1.1, 'out'], [1.7, 1.12], [crash, 1, 'in'], [end, 1]], 'halo.y': [[0, 0], [cry, -20], [crash, 10], [end, 0]],
    'float-a.r': [[0, 0], [cry, -14], [crash, 16], [end, 0]], 'float-b.r': [[0, 0], [cry, -16], [crash, 14], [end, 0]], 'float-c.r': [[0, 0], [cry, -12], [crash, 18], [end, 0]],
    'eye.sy': [[0, 1], [.34, .5], [cry, 1.15, 'out'], [1.7, .8], [crash, 1.2], [end, 1]], glow: [[0, 0], [.34, -.3], [cry, 2, 'in'], [1.6, 1.6], [crash, 2.2, 'in'], [2.4, .6], [end, 0]],
  }, walk('near-front', [[.46, crash, -40, 190, 1.68], [2.6, 2.86, 0, 34]], end), walk('far-front', [[.44, crash - .01, -30, 180, 1.68], [2.7, 2.94, 0, 30]], end)),
  moments: [[cry, 'launch'], [hit, 'hit'], [2.6, 'recover']],
  holds: [[crash + .003, .07, .08], [hit + .003, .1, .06]],
  effects: within(end, [
    ...gather(.3, 'crown', 12, { far: 460, gap: .045, seconds: .42 }), flare(cry - .04, [0, 0], 1.7, { on: 'crown' }), ...waves(cry, 5, { on: 'crown', gap: .13, size: 1.2 }),
    { art: 'rays', layer: 'back', on: 'crown', at: [0, 0], from: cry, seconds: .8, light: true, flash: true, keys: { s: [[0, 1], [.14, 2.8, 'out3'], [.8, 3.2]], r: [[0, 0], [.8, 26]], a: [[0, 1], [.4, .8], [.8, 0]] } }, ...sparks(cry, [200, 200], 12, { layer: 'back', wide: 560, high: 200, rise: 120, seed: 41, gap: .05 }),
    ...impact(crash, [470, 965], 1.2, { layer: 'back', flat: .3, star: false }), ripple(crash, 480, 1), crack(crash, 420, 1.5, 1.3, 998), ...shards(crash, [470, 940], 6, { layer: 'back', speed: 1200, size: .4, spread: 74, seed: 43, seconds: .9, wide: 260 }), dust(crash, 300, -1, 1.2, 990), dust(crash, 720, 1, 1.1, 990),
    // 月晶一路竄到隊伍面前
    spout('spire', crash + .02, 240, .7, { tilt: -8 }), spout('burst', crash + .07, 60, .8, { seconds: 1.1 }), spout('spire', crash + .11, -110, 1, { tilt: -10, seconds: 1.2 }), spout('burst', hit, target + 30, 1.2, { seconds: 1.2 }), spout('spire', hit + .04, target - 190, 1.05, { tilt: 8, seconds: 1.1 }), spout('burst', hit + .1, target - 40, .8, { layer: 'front', y: 1014, seconds: 1, extra: true }),
    flare(hit, [target, 800], 1.8), ...impact(hit, [target, 820], 1.3), ripple(hit, target, 1), ...meteor(hit + .02, target + 20, 1.2), ...meteor(hit + .16, target - 240, .9), ...meteor(hit + .26, target + 230, .85, true),
    ...sparks(hit + .06, [target, 800], 14, { wide: 420, high: 260, seed: 47, gap: .045 }), puff(hit + .3, [target - 120, 880], 1, { extra: true, drift: -90 }),
  ]),
} satisfies BossAction;
