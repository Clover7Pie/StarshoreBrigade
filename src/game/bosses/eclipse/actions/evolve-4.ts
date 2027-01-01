import type { EffectSpec } from '../../types';
import { brace, cry, embers, erupt, eyes, flame, flare, gather, gust, howl, mane, ring, tail, walk, wave, wolf } from '../wolf';

const at = 1.72, hush = 3.24;
/** 日輪和月輪在背後繞著彼此轉，越轉越近。 */
const wheel = (art: 'sun' | 'moon', side: 1 | -1): EffectSpec => ({ art, layer: 'back', at: [860, 210], from: .3, seconds: at - .3 + .03, light: true, keys: { x: [[0, 760 * side], [.5, 330 * side, 'out'], [.9, -300 * side], [1.2, 170 * side], [at - .3, 0, 'in']], y: [[0, 260], [.5, -40, 'out'], [.9, 30], [1.2, -20], [at - .3, 0]], s: [[0, .6], [.5, 1.6, 'out'], [.9, 1.9], [at - .3, 2.4, 'in']], spin: [[0, 0], [at - .3, 560 * side, 'in']], a: [[0, 0], [.2, 1]], white: [[0, 0], [at - .5, 0], [at - .3, 1]] } });
// 第三次換階「日蝕」：日輪和月輪從兩邊升起來，繞著彼此越轉越快，在背後撞在一起；黑日的火從地底整圈燒開。最後這一聲嚎得最久，聲音推開了整片天。全遊戲演出的最高點。
export default wolf({
  name: '換階日蝕', seconds: 4.3, next: 'idle',
  parts: [{
    'body.x': [[0, 0], [.5, 30], [1.2, 40]], 'body.y': [[0, 0], [.5, 54], [1.2, 74]], 'body.r': [[0, 0], [.5, -3.6], [1.2, -4.6]], 'body.sy': [[0, 1], [.5, .96], [1.2, .94]], puff: [[0, 0], [.5, 1.2], [1.2, 2]], glow: [[0, 0], [.5, .6], [1.2, 1.5]], 'head.r': [[0, 0], [.5, -6], [1.2, -8]], 'jaw.r': [[0, 0], [.5, -8], [1.2, -11]],
    turn: [[0, 0], [.5, -.5], ...Array.from({ length: 12 }, (_, i): readonly [number, number, 'lin'] => [.6 + i * .08, (i % 2 ? .3 : -.5) * (1 + i * .1), 'lin']), [at, 0]], nod: [[0, 0], [.5, 1.2], [at - .1, 1.5], [at + .16, -1.1, 'out'], [hush, -.5], [3.9, 0]],
    flare: [[0, 0], [at - .02, 0], [at, 1, 'in'], [at + .18, 1], [at + .22, 0, 'lin']],
  }, howl(at, hush, { power: 1.5, dip: .32 }), brace(at, hush, 1.6), eyes([[0, 1], [.5, .4], [1.5, .3], [hush, .7], [3.7, 1]]), tail([[0, 0, 0], [.5, -.7, -.5], [.9, -.3, .3], [1.3, -1, -.7], [at + .2, 1.9, 1.7, 'out3'], [2.5, 1.5, 1.2], [hush, 1.7, 1.4], [3.8, -.2, -.2], [4.3, 0, 0]]), mane([[0, 0], [.5, 1.2], [.9, .9], [1.5, 2], [hush + .1, 1.7], [3.8, -.2], [4.3, 0]]), walk('near-front', [[.12, .4, 40, 40], [at - .06, at + .14, 0, 90]], 4.3), walk('near-hind', [[.2, .5, 50, 30], [3.5, 3.78, 0, 26]], 4.3)],
  moments: [[at, 'launch'], [hush, 'recover']],
  holds: [[at + .02, .14, .06]],
  morph: [at + .01, .34],
  effects: [
    wheel('sun', -1), wheel('moon', 1), ...gather(.2, 'back', 26, 760, .46, .045), ring(.3, 660, .9), ring(.7, 660, 1.1), ring(1.1, 660, 1.3), flame(.4, 200, .8), flame(.6, 1180, .85), flame(.86, 420, 1.1), flame(1.06, 980, 1.1), flame(1.3, 660, 1.5),
    ...erupt(at, 1.6), flare(at + .02, [860, 210], 3, { layer: 'back' }), ...(['sun', 'moon'] as const).map((art, i): EffectSpec => ({ art, layer: 'back', at: [860, 210], from: at + i * .08, seconds: .6, light: true, keys: { s: [[0, 1.6], [.6, 5.6, 'out3']], spin: [[0, 0], [.6, i ? -80 : 80]], a: [[0, .9], [.6, 0]], white: [[0, 1], [.24, .3]] } })),
    ...cry(at, hush, 1.7), ring(at + .4, 660, 1.9), ring(at + .8, 660, 1.7), ring(at + 1.2, 660, 1.5, { extra: true }), wave(at + .5, 100, -620, 1.2, { seconds: .9 }), wave(at + .5, 1240, 620, 1.2, { seconds: .9, flip: true }), gust(at + .1, [980, 220], [760, -160], 1.1, { flip: true, tilt: -8 }), gust(at + .14, [280, 240], [-720, -140], 1.1, { tilt: 8 }), gust(at + .7, [1000, 420], [700, -60], .9, { flip: true, extra: true }), gust(at + .74, [240, 440], [-660, -60], .9, { extra: true }),
    ...embers(at + .1, [660, 820], 26, { layer: 'back', wide: 760, high: 160, rise: -860, seconds: 1.2, size: .6, seed: 84, gap: .05 }),
  ],
});
