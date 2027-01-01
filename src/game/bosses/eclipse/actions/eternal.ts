import type { EffectSpec } from '../../types';
import { blast, brace, crack, cry, embers, eyes, flame, flare, floor, gather, howl, impact, mane, mist, ring, rubble, slash, tail, target, walk, wave, wolf } from '../wolf';

const call = .62, loose = .98, join = 1.72, go = 1.9, hit = 2.16, sky = [-40, -160] as const;
/** 日輪和月輪從背後飛起來，轉著圈在天上撞成一顆日蝕。 */
const wheel = (art: 'sun' | 'moon', at: readonly [number, number], bend: number, size: number, spin: number): EffectSpec => ({ art, layer: 'front', at, from: loose, seconds: join - loose + .06, light: true, keys: { x: [[0, 0], [.4, bend, 'out'], [join - loose, sky[0] - at[0], 'in3']], y: [[0, 0], [.42, sky[1] - at[1] - 120, 'out'], [join - loose, sky[1] - at[1], 'in']], s: [[0, size], [.4, size * .72], [join - loose, size * .5]], spin: [[0, 0], [join - loose + .06, spin, 'in']], white: [[0, .6], [.2, 0], [join - loose - .08, 0], [join - loose, 1]] } });
// 永恆日蝕：背後的日輪、月輪越轉越快，跟著一聲長嚎飛上天，在隊伍頭上撞在一起，合成一顆金銀各半的日蝕；魔狼雙爪往地上一砸，整顆壓下來。全遊戲最重的一招。
export default wolf({
  name: '永恆日蝕', seconds: 4.3, next: 'idle',
  parts: [howl(call, join, { power: 1.3, dip: .46, back: .24 }), brace(call, join - .1, 1.3), {
    'orbit-sun.r': [[0, 0], [loose, 300, 'in'], [3.0, 300], [3.01, -120, 'lin'], [3.7, 0, 'out3']], 'orbit-moon.r': [[0, 0], [loose, -300, 'in'], [3.0, -300], [3.01, 120, 'lin'], [3.7, 0, 'out3']], 'orbit-sun.s': [[0, 1], [.5, .94], [loose - .01, 1.14, 'in'], [loose, 0, 'lin'], [3, 0], [3.4, 1, 'over']], 'orbit-moon.s': [[0, 1], [.5, .94], [loose - .01, 1.14, 'in'], [loose, 0, 'lin'], [3.06, 0], [3.46, 1, 'over']], 'orbit-sun.y': [[0, 0], [loose, -30, 'in'], [3.4, 0]], 'orbit-moon.y': [[0, 0], [loose, -30, 'in'], [3.4, 0]],
    'body.x': [[2.12, -130, 'in'], [2.6, -110], [3.3, 0]], 'body.r': [[go + .04, 6, 'out'], [hit, -7, 'in3'], [2.6, -4.5], [3.3, 0]], 'body.y': [[go + .04, -40, 'out'], [hit, 62, 'in3'], [2.6, 52], [3.2, -5], [3.7, 0]],
    'head.r': [[go + .03, 12, 'out'], [hit, -13, 'in3'], [2.6, -8], [3.3, 3], [3.8, 0]], 'neck.r': [[go + .03, 8, 'out'], [hit, -9, 'in3'], [2.6, -5], [3.4, 0]], 'jaw.r': [[go + .03, -14], [hit, -16], [2.6, -11], [3.3, 3], [3.9, 0]], glow: [[2, 1.6], [2.3, 2], [3, .2], [3.7, 0]], puff: [[2, 1.4], [hit + .04, -1.4, 'in'], [3, .6], [3.7, 0]],
    turn: [[0, 0], [.5, .6], [call + .16, .1], [go, .9], [hit, -1.2, 'in3'], [2.8, -.2], [3.4, 0]], nod: [[0, 0], [.5, 1.1], [call + .16, -1.1, 'out'], [go + .04, -1.3], [hit, 1.4, 'in3'], [3.2, 0]],
  }, eyes([[0, 1], [.5, .45], [join, .6], [go, 1.3, 'out'], [3, 1]]), tail([[0, 0, 0], [.5, -.7, -.3], [call + .2, 1.5, 1.2, 'out3'], [join, 1.7, 1.4], [hit, -1, -1, 'in3'], [2.6, .9, .9, 'out'], [3.4, -.2, -.2], [4.3, 0, 0]]), mane([[0, 0], [.5, -.6], [join + .1, 2], [hit + .04, -1, 'in'], [2.6, 1.3, 'out'], [3.5, -.1], [4.3, 0]]),
  walk('near-front', [[join + .02, hit - .01, -150, 190, go + .08], [2.8, 3.12, 0, 60]], 4.3), walk('far-front', [[join + .05, hit, -130, 110, go + .08], [2.92, 3.24, 0, 46]], 4.3)],
  moments: [[go, 'launch'], [hit, 'hit'], [2.9, 'recover']],
  holds: [[hit + .004, .2, .07]],
  effects: [
    ...gather(.06, 'back', 14, 640, .44, .035), ring(.3, 660, 1, { extra: true }), ...cry(call, join, 1.4), ring(call + .1, 660, 1.6), flame(call + .1, 60, 1.3, { seconds: 1 }), flame(call + .14, 1280, 1.3, { seconds: 1 }), flame(call + .18, 660, 1.7, { seconds: 1 }), crack(call + .06, 660, 2.2, 1.7, floor + 6), ...embers(call, [660, 820], 14, { layer: 'back', wide: 640, high: 140, rise: -700, seconds: 1.1, size: .55, seed: 50, gap: .05 }),
    wheel('sun', [740, 235], -260, 2.4, 660), wheel('moon', [1020, 240], 60, 2.3, -660),
    { art: 'twin', layer: 'front', at: sky, from: join, seconds: go - join, light: true, keys: { s: [[0, .2], [.1, 1.5, 'out3'], [go - join, 1.3]], r: [[0, -20], [go - join, 0]], white: [[0, 1], [.1, 1], [.16, 0]] } }, flare(join, sky, 2.2, { layer: 'back' }), { art: 'shock', layer: 'front', at: sky, from: join, seconds: .4, light: true, keys: { s: [[0, .5], [.4, 3.4, 'out3']], spin: [[0, 0], [.4, 40]], cut: [[0, 0], [.14, 0], [.4, 1, 'lin']] } },
    { art: 'twin', layer: 'front', at: sky, from: go, seconds: hit - go + .3, light: true, keys: { x: [[0, 0], [hit - go, target - sky[0], 'in']], y: [[0, 0], [hit - go, 760 - sky[1], 'in']], s: [[0, 1.3], [hit - go, 1.7, 'in'], [hit - go + .1, 2.2, 'out3'], [hit - go + .3, .2, 'in3']], r: [[0, 0], [hit - go + .3, -60, 'in']], white: [[0, 0], [hit - go, 0], [hit - go + .04, 1], [hit - go + .14, 1], [hit - go + .3, .9]] } },
    slash(hit - .02, [120, 780], 1.5, { tilt: -10 }), flare(hit, [target, 760], 3.2, { layer: 'back' }), ...impact(hit, [target, 780], 1.5, { layer: 'back' }), blast(hit + .1, [target, 430], 2.35, { seconds: .8 }), blast(hit + .2, [target - 340, 720], 1.3), blast(hit + .24, [target + 360, 710], 1.35), flame(hit + .06, target, 2.2, { layer: 'front', seconds: .9 }), flame(hit + .14, target - 380, 1.5, { seconds: .9 }), flame(hit + .16, target + 420, 1.5, { seconds: .9 }),
    wave(hit + .1, target - 160, -520, 1.4, { layer: 'front', seconds: .9 }), wave(hit + .1, target + 200, 480, 1.4, { flip: true, seconds: .9 }), ring(hit + .04, target, 2.2), ring(hit + .16, target, 1.7), ring(hit + .3, target, 1.3, { extra: true }), crack(hit, target, 2, 2.3, floor + 6), crack(hit + .02, 420, 1.8, 1.4, floor + 6),
    ...rubble(hit + .06, [target, 920], 12, { speed: 1700, size: .66, spread: 78, seed: 51, wide: 340, seconds: 1.1 }), ...embers(hit + .1, [target, 780], 18, { wide: 460, high: 200, wind: -40, rise: -820, seconds: 1.1, size: .6, seed: 52, gap: .02 }), mist(hit + .22, [target + 200, 930], 1.5, { drift: -80, art: 'smoke' }), mist(hit + .26, [target - 220, 920], 1.4, { drift: -150, art: 'smoke' }),
    // 日月輪轉回背後
    { art: 'rays', on: 'sun', layer: 'back', at: [0, 0], from: 3.02, seconds: .3, light: true, flash: true, keys: { s: [[0, .4], [.1, 1.6, 'out'], [.3, 1.9]], a: [[0, .8], [.3, 0]] } },
  ],
});
