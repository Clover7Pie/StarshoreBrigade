import { brace, crack, cry, embers, eyes, flame, gust, howl, mane, mist, ring, rubble, settle, tail, walk, wave, wolf } from '../wolf';

const land = .7, call = 1.72, hush = 3;
// 登場：黑焰從地上燒開一圈，魔狼從天上落在火裡，火往兩邊炸開；牠甩掉身上的火抬起頭，吸一口氣，對著天空長嚎。這是第一次狼嚎：又長又穩，宣告這裡是牠的地盤。
export default wolf({
  name: '登場', seconds: 3.8, next: 'idle', settle: 0,
  parts: [{
    lift: [[0, 1560], [.26, 1420], [land, 0, 'fall']],
    'near-front.y': [[0, -100], [.6, -70], [land, 0, 'in']], 'far-front.y': [[0, -120], [.6, -80], [land, 0, 'in']], 'near-hind.y': [[0, -40], [.62, -26], [land, 0, 'in']], 'far-hind.y': [[0, -44], [.62, -30], [land, 0, 'in']],
    'body.y': [[0, -6], [.68, -4], [.82, 78, 'out'], [.98, 82], [1.24, 8]], 'body.x': [[0, 0], [1.24, 0]], 'body.r': [[0, -7], [land, -2], [.84, -1, 'out'], [1.24, 1.2]], 'body.sx': [[0, .985], [.68, .98], [.81, 1.03, 'out'], [1.3, 1]], 'body.sy': [[0, 1.02], [.68, 1.03], [.81, .93, 'out'], [.98, .95], [1.24, 1.01]],
    puff: [[0, .6], [.78, -1], [1.24, .8]], turn: [[0, .4], [.82, -.4], [1.1, .7], [1.24, -.5], [1.38, .2], [2, 0]], nod: [[0, .4], [.82, 1.1], [1.3, -.2], [2, 0]],
    'head.r': [[0, 8], [land, 9], [.92, -12, 'out'], [1.06, -4], [1.16, 5], [1.26, -5], [1.36, 2]], 'neck.r': [[0, 4], [.92, -6, 'out'], [1.3, 1]], 'jaw.r': [[0, 4], [.9, 7, 'out'], [1.3, 2]], 'chest.r': [[0, 6], [.86, -5, 'out'], [1.1, 4], [1.4, 0]],
    glow: [[0, .7], [.72, 1.4, 'in'], [1.2, .1]],
  }, eyes([[0, 1], [.9, .4], [1.2, 1], [3.3, .8], [3.8, 1]]), howl(call, hush, { power: 1.05, dip: .36 }), brace(call, hush, 1.05), tail([[0, 1.5, .6], [.62, 1.7, 1], [.94, -.7, -.6, 'out'], [1.3, .2, .2], [1.64, -.3, .1], [1.92, 1.35, 1.2, 'out3'], [2.9, 1.15, 1], [3.8, 0, 0]]), mane([[0, 2.2], [.62, 2.6], [.88, -.6, 'out'], [1.1, 1.1], [1.64, .2], [3.1, .9], [3.8, 0]]), walk('near-front', [[call - .02, call + .2, 0, 46]], 3.8)],
  moments: [[land, 'land'], [call + .04, 'launch'], [hush, 'recover']],
  holds: [[land + .005, .06, .08]],
  effects: [
    ring(.02, 660, .8, { seconds: .7 }), flame(.1, 660, 1.5, { seconds: .72 }), flame(.2, 300, 1, { seconds: .6 }), flame(.24, 1040, 1.05, { seconds: .6 }), ...embers(.05, [660, 900], 10, { wide: 520, high: 40, rise: -760, size: .5, seed: 60, gap: .045, layer: 'back' }),
    ring(land + .01, 660, 1.35), ring(land + .14, 660, 1, { extra: true }), crack(land, 660, 2.4, 1.6, 996), wave(land + .02, 200, -560, 1.25, { seconds: 1 }), wave(land + .02, 1160, 560, 1.25, { seconds: 1, flip: true }), wave(land + .03, 420, -480, .8, { layer: 'front', seconds: .7, y: 1034, extra: true }), wave(land + .03, 960, 480, .8, { layer: 'front', seconds: .7, y: 1034, flip: true, extra: true }),
    flame(land + .04, 20, 1, { seconds: 1.1 }), flame(land + .08, 1360, 1.05, { seconds: 1.1 }), ...rubble(land + .01, [660, 950], 9, { layer: 'back', speed: 1500, size: .6, spread: 82, seed: 84, seconds: 1.1, wide: 560 }), ...settle(land + .02, 1.5), mist(land + .04, [340, 940], 1, { drift: -120 }), mist(land + .06, [1040, 940], 1, { drift: 120 }),
    ...cry(call, hush, 1.15), gust(call + .16, [300, 260], [-620, -160], .8, { tilt: 12 }), gust(call + .2, [900, 240], [680, -120], .85, { tilt: -8, flip: true }), gust(call + .7, [260, 420], [-600, -60], .7, { extra: true, tilt: 6 }), gust(call + .74, [980, 400], [620, -40], .7, { extra: true, flip: true }),
    ring(call + .1, 660, 1.3), ring(call + .5, 660, 1.2, { extra: true }), flame(call + .12, 60, 1.2, { seconds: 1 }), flame(call + .16, 1330, 1.25, { seconds: 1 }), ...embers(call + .1, [660, 880], 14, { layer: 'back', wide: 640, high: 100, rise: -640, seconds: 1.1, size: .5, seed: 15, gap: .06 }),
  ],
});
