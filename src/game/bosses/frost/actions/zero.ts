import type { BossAction, EffectSpec } from '../../types';
import { boom, chain, chips, chunks, crack, dart, dust, flakes, flare, freeze, glass, gust, howl, impact, leap, mist, ripple, spike, tails, target } from '../ice';

const roar = 1.24, slam = 2, hit = 2.34, call = howl(roar - .16, 1.6, .9);
/** 頭上折出來的極光：直直一道光從鏡子落到隊伍身上。 */
const beam = (from: number, x: number, y: number, size: number, turn: number): EffectSpec => ({ art: 'rays', layer: 'back', at: [x, y], from, seconds: .5, light: true, flash: true, keys: { s: [[0, size * .5], [.1, size, 'out3'], [.5, size * 1.1]], sy: [[0, .3], [.1, 1.5, 'out']], r: [[0, turn], [.5, turn + 10]], a: [[0, 1], [.24, .9], [.5, 0]] } });
const mirrors = [[1.3, target - 460, 300, 1, -16], [1.38, target + 460, 260, 1, 16], [1.46, target - 240, 40, 1.15, -8], [1.54, target + 240, 0, 1.15, 8]] as const;
// 絕對零度：伏低把寒氣往身上收，仰頭長嚎，四面大冰鏡在天上折出極光；高高躍起、四腳重重落地，冰一路凍過去，隊伍腳下長出一整座冰山。
export default {
  name: '絕對零度', seconds: 4.4, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.4, 16], [.6, 10, 'lin'], [.7, 20, 'lin'], [.8, 10, 'lin'], [.9, 20, 'lin'], [roar - .16, 12]], 'body.y': [[0, 0], [.4, 40], [roar - .16, 58]], 'body.r': [[0, 0], [roar - .16, -2.6]], 'body.sy': [[0, 1], [roar - .16, .95]], 'body.sx': [[0, 1], [roar - .16, 1.015]],
    puff: [[0, 0], [.5, 1.2], [roar - .16, 2.2]], turn: [[0, 0], [roar - .16, .5]], nod: [[0, 0], [roar - .16, 1.4]], 'head.r': [[0, 0], [roar - .16, -10]], 'head.x': [[0, 0], [roar - .16, 16]], 'head.y': [[0, 0], [roar - .16, 4]], 'jaw.r': [[0, 0], [roar - .16, 12]], 'near-ear.r': [[0, 0], [roar - .16, 16]], 'far-ear.r': [[0, 0], [roar - .16, 14]],
    glow: [[0, 0], [.3, .7], [.44, .2], [.62, 1], [.76, .6], [roar - .16, 1.5]],
  }, call, {
    'body.x': [[1.7, 30], [1.82, 10], [slam, -70, 'in'], [2.5, -62], [3, -58], [3.4, 0], [4.4, 0]], 'body.y': [[1.7, 52], [1.84, -174, 'out'], [slam, 62, 'in3'], [2.14, 40, 'out'], [hit, 46], [hit + .1, 54], [3, 20], [3.2, -36, 'out'], [3.42, 26, 'in'], [3.7, -4], [4, 3], [4.4, 0]], 'body.r': [[1.7, -2], [1.84, 9, 'out'], [slam, -3.4, 'in3'], [2.16, -1.4, 'out'], [3, 0], [3.22, 3], [3.44, -1], [4.4, 0]],
    'body.sy': [[1.7, .95], [1.84, 1.04, 'out'], [slam, .93, 'in3'], [2.16, .985, 'out'], [3, 1], [3.44, .97], [4.4, 1]], 'body.sx': [[1.7, 1.01], [1.84, .985, 'out'], [slam, 1.03, 'in3'], [2.16, 1.005, 'out'], [4.4, 1]],
    puff: [[1.7, -.4], [1.84, 1.8], [slam, -1.5, 'in'], [3, .6], [4.4, 0]], turn: [[1.84, .6], [slam, -.8, 'in'], [3, 0], [4.4, 0]], nod: [[1.7, .5], [1.84, -1.2], [slam, 1.5, 'in'], [3, 0], [4.4, 0]],
    'head.r': [[1.7, -6], [1.84, 14, 'out'], [slam + .03, -11, 'in3'], [2.2, -3, 'out'], [hit + .1, 9, 'out'], [2.9, 6], [3.5, -2], [4.4, 0]], 'head.x': [[1.84, 4], [slam, -14, 'in'], [3, 0], [4.4, 0]], 'head.y': [[1.84, 0], [4.4, 0]], 'jaw.r': [[1.72, 8], [1.86, -8], [slam, 11, 'in3'], [2.24, 3], [hit + .08, -15, 'out'], [2.9, -8], [3.4, 6], [4.4, 0]],
    'near-ear.r': [[1.84, 20], [slam + .06, -10, 'in'], [2.4, 14], [3, 6], [4.4, 0]], 'far-ear.r': [[1.84, 18], [slam + .06, -10, 'in'], [2.4, 12], [3, 5], [4.4, 0]], glow: [[slam, 1.6], [hit, 1.7], [3, .7], [3.7, 0], [4.4, 0]],
    'eye.sy': [[0, 1], [.6, .5], [1, .4], [roar, 1.25, 'in'], [1.84, 1.1], [slam, .5, 'in'], [2.8, 1], [4.4, 1]],
  }, tails([[0, 0, 0], [.5, 12, -12], [1.04, 15, -16], [1.3, -22, 20, 'out3'], [1.62, -20, 18], [1.84, 14, -6, 'out'], [2.08, -26, 8, 'out'], [2.4, 9, 12], [2.8, -7, 6], [3.2, 7, -4], [3.6, -5, 4], [4.4, 0, 0]], { late: .06 }), leap([[1.7, slam, -60, 210], [3.04, 3.42, 0, 70]], 4.4)),
  moments: [[roar, 'launch'], [hit, 'hit'], [3.2, 'recover']],
  holds: [[slam + .002, .07, .06], [hit + .003, .18, .04]],
  effects: [
    // 寒氣往身上收
    ...Array.from({ length: 12 }, (_, i): EffectSpec => { const a = i * 2.4, far = 520 + i % 3 * 130, x = Math.cos(a) * far, y = Math.sin(a) * far * .6 - 60; return { art: 'flake', on: 'core', layer: i % 2 ? 'front' : 'back', at: [0, 0], from: .24 + i * .055, seconds: .42, light: true, ...i % 2 ? { extra: true as const } : {}, keys: { x: [[0, x], [.42, 0, 'in']], y: [[0, y], [.42, 0, 'in']], s: [[0, .1], [.12, .34, 'out'], [.42, .08, 'in']], r: [[0, 0], [.42, 200]] } }; }),
    freeze(.5, 620, 1.8, 2.4), mist(.4, [300, 890], .9, { seconds: .9, drift: 140 }), mist(.5, [1040, 890], .9, { seconds: .9, drift: -140 }), flare(.95, [0, 0], 1.3, { on: 'core' }),
    { art: 'rays', layer: 'back', on: 'back', at: [0, -40], from: roar, seconds: .5, light: true, flash: true, keys: { s: [[0, 1.2], [.1, 2.8, 'out3'], [.5, 3.2]], r: [[0, 0], [.5, 14]], a: [[0, 1], [.24, .9], [.5, 0]] } }, ripple(roar, 640, 1), ...flakes(roar, [520, 360], 10, { wide: 520, high: 200, wind: -300, rise: -340, seconds: 1, size: .32, seed: 50, gap: .03 }),
    ...mirrors.flatMap(([from, x, y, size, tilt], i) => [flare(from, [x, y], .9), glass(from, [x, y], size, hit + .04 + i * .03 - from, { tilt }), ...chips(hit + .06 + i * .03, [x, y], 3, { speed: 700, size: .5, spread: 84, seed: 70 + i, seconds: .9 })]),
    ...impact(slam, [420, 880], 1.3, { layer: 'back', flat: .3, star: false }), ripple(slam, 460, 1), crack(slam, 380, 1.9, 1.6, 916), dust(slam, 640, 1, 1.4, 908), dust(slam, 160, -1, 1.3, 908), ...chunks(slam, [420, 870], 7, { layer: 'back', speed: 1300, size: .52, spread: 74, seed: 54, seconds: 1, wide: 400 }),
    // 冰一路凍過去
    ...([[.07, 190, .62], [.14, 50, .76], [.21, -80, .9]] as const).map(([late, x, size], i) => spike('spire', slam + late, x, size, { seconds: 1.1, tilt: -7, ...i % 2 ? { flip: true as const } : {} })), freeze(slam + .08, 60, 1.6, 1.8), spike('wave', slam + .01, 260, 1.1, { seconds: .6, slide: -620, layer: 'front', y: 940, extra: true }),
    ...mirrors.map(([, x, y], i) => beam(hit - .1 + i * .02, x, y, 1.5, i * 24)), ...mirrors.map(([, x, y], i) => dart(hit - .2 + i * .015, .2, [x, y], [target + (i - 1.5) * 30, 640], 1.3)),
    ...boom(hit, [target, 600], 2.4, { layer: 'back' }), ...boom(hit + .12, [target - 340, 780], 1.3), ...boom(hit + .24, [target + 330, 790], 1.3), ...boom(hit + .46, [target - 170, 800], .95, { extra: true }), ...impact(hit, [target, 580], 2.1, { layer: 'back' }), ripple(hit, target, 1.4), freeze(hit, target, 3, 1.9), crack(hit, target, 1.8, 2, 918),
    spike('spire', hit - .02, target, 2.7, { seconds: 1.6, y: 930 }), spike('spire', hit + .06, target - 300, 1.75, { seconds: 1.45, tilt: -9 }), spike('spire', hit + .1, target + 290, 1.65, { seconds: 1.4, tilt: 9, flip: true }), spike('burst', hit + .12, target - 480, 1.3, { seconds: 1.35, tilt: -12 }), spike('burst', hit + .16, target + 470, 1.2, { seconds: 1.3, tilt: 12, flip: true }), spike('burst', hit + .04, target - 40, 1.35, { seconds: 1.5, layer: 'front', y: 946 }),
    gust(hit + .1, [target + 420, 420], [-900, -60], 1.7, { seconds: .75 }), gust(hit + .3, [target + 380, 640], [-820, 60], 1.4, { seconds: .7, extra: true }),
    ...chips(hit, [target, 700], 14, { speed: 2000, size: .6, spread: 72, seed: 58, seconds: 1.3, wide: 260 }), ...chunks(hit, [target, 800], 9, { layer: 'back', speed: 1850, size: .7, spread: 74, seed: 60, seconds: 1.3, wide: 320 }), ...flakes(hit + .2, [target, 560], 16, { wide: 560, high: 280, rise: -160, wind: -220, seconds: 1.4, size: .36, seed: 62, gap: .03 }),
    mist(hit + .4, [target, 420], 2, { seconds: 1.4 }), mist(hit + .5, [target - 330, 640], 1.3, { seconds: 1.2, extra: true }), ...chunks(hit + 1.34, [target, 560], 6, { speed: 700, size: .6, spread: 84, seed: 66, seconds: .7, wide: 260 }), dust(hit, target - 140, -1, 1.6, 914), dust(hit, target + 200, 1, 1.4, 914), dust(3.44, 240, -1, .8, 908),
  ],
} satisfies BossAction;
