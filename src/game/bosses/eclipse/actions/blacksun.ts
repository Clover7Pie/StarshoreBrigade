import { blast, brace, crack, cry, embers, eyes, flame, flare, floor, gather, howl, impact, mane, mist, orb, ring, rubble, tail, target, walk, wave, wolf } from '../wolf';

const call = .5, drop = 1.44, go = 1.52, hit = 1.76, sky = [150, -110] as const;
// 黑日降臨：仰頭長嚎，嘴的上方慢慢撐開一顆黑日，四周的光都被它吸進去；頭往下一甩，黑日砸向隊伍，先縮成一點，再整片炸開。
export default wolf({
  name: '黑日降臨', seconds: 3.5, next: 'idle',
  parts: [howl(call, drop, { power: 1.1, dip: .4, back: .3 }), brace(call, drop - .1, 1.1), {
    'body.x': [[1.72, -90, 'in'], [2.1, -70], [2.7, 0]], 'body.r': [[1.76, -6, 'in'], [2.1, -4], [2.7, 0]], 'body.y': [[1.78, 60, 'in'], [2.1, 52], [2.6, -4], [3, 0]],
    'head.r': [[1.76, -14, 'in'], [2.1, -9], [2.7, 3], [3.2, 0]], 'neck.r': [[1.76, -9, 'in'], [2.1, -6], [2.7, 1], [3.2, 0]], 'jaw.r': [[1.76, -15], [2.1, -12], [2.7, 4], [3.2, 0]], glow: [[1.8, 1.5], [2.4, .2], [3.1, 0]], puff: [[1.78, -1.2], [2.5, .6], [3.1, 0]],
    turn: [[0, 0], [.4, .6], [call + .16, .2], [go, .8], [hit, -1.2, 'in3'], [2.3, -.2], [2.9, 0]], nod: [[0, 0], [.4, 1], [call + .16, -1.1, 'out'], [go, -1.2], [hit, 1.3, 'in3'], [2.6, 0]],
  }, eyes([[0, 1], [.4, .5], [drop, .6], [go, 1.25, 'out'], [2.6, 1]]), tail([[0, 0, 0], [.4, -.5, -.2], [call + .2, 1.2, 1, 'out3'], [drop, 1.6, 1.3], [hit, -.8, -.9, 'in3'], [2.1, .8, .8, 'out'], [2.8, -.2, -.2], [3.5, 0, 0]]), mane([[0, 0], [.4, -.4], [drop + .06, 1.7], [hit + .04, -.9, 'in'], [2.1, 1.1, 'out'], [2.9, -.1], [3.5, 0]]), walk('near-front', [[drop - .06, hit - .02, -110, 130], [2.3, 2.6, 0, 50]], 3.5), walk('far-front', [[drop - .02, hit, -90, 90], [2.42, 2.7, 0, 40]], 3.5)],
  moments: [[go, 'launch'], [hit, 'hit'], [2.3, 'recover']],
  holds: [[hit + .004, .15, .06]],
  effects: [
    ...cry(call, drop, 1), ring(call + .1, 640, 1.2), flame(call + .12, 640, 1.3, { seconds: .9 }),
    // 吸進黑日的光點，和黑日本身
    ...Array.from({ length: 14 }, (_, i) => gather(call + .16 + i * .05, 'howl', 1, 0, .4)[0]!).map((spec, i) => { const a = i * 2.4, far = 520 + i % 3 * 120, x = Math.cos(a) * far, y = Math.sin(a) * far * .7; return { ...spec, on: undefined, at: sky, keys: { ...spec.keys, x: [[0, x], [.4, 0, 'in']] as const, y: [[0, y], [.4, 0, 'in']] as const, r: [[0, Math.atan2(y, x) * 180 / Math.PI + 40]] as const } }; }),
    orb(call + .14, go - call - .14, sky, .95, { white: [[0, .8], [.2, 0]] }), orb(go, hit - go, sky, 1, { s: [[0, 1.03], [hit - go, .7, 'in']], x: [[0, 0], [hit - go, target - sky[0], 'in']], y: [[0, 0], [hit - go, 800 - sky[1], 'in']], r: [[0, 14], [hit - go, -30, 'lin']] }),
    orb(hit, .34, [target, 800], 1.2, { s: [[0, .7], [.1, 1.5, 'out3'], [.34, .1, 'in3']], r: [[0, -30], [.34, 60]], white: [[0, 0], [.04, 1], [.34, .9]] }), flare(hit, [target, 800], 2.5, { layer: 'back' }), blast(hit + .1, [target, 520], 2, { seconds: .7 }), blast(hit + .2, [target - 260, 780], 1.05, { extra: true }), blast(hit + .24, [target + 270, 770], 1.1, { extra: true }),
    flame(hit + .1, target, 1.9, { layer: 'front', seconds: .8 }), wave(hit + .12, target - 120, -420, 1.1, { layer: 'front' }), wave(hit + .12, target + 160, 380, 1.1, { flip: true }), ...impact(hit + .08, [target, 960], 1.2, { flat: .26, star: false }), ring(hit + .1, target, 1.7), ring(hit + .22, target, 1.3, { extra: true }), crack(hit, target, 1.7, 1.9, floor + 6),
    ...rubble(hit + .1, [target, 930], 9, { speed: 1450, size: .58, spread: 74, seed: 41, wide: 260 }), ...embers(hit + .1, [target, 800], 12, { wide: 360, high: 160, wind: -60, rise: -700, seconds: 1, size: .55, seed: 42, gap: .02 }), mist(hit + .18, [target + 160, 940], 1.3, { drift: -90, art: 'smoke' }), mist(hit + .22, [target - 160, 930], 1.2, { drift: -140, art: 'smoke' }),
  ],
});
