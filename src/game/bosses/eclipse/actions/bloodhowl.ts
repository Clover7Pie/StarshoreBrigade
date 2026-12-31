import { blast, brace, crack, cry, embers, eyes, flame, flare, floor, gather, gust, howl, mane, mist, ring, rubble, tail, target, walk, wave, wolf } from '../wolf';

const call = .78, go = 1.24, hit = 1.46, hush = 2.1;
// 血月狼嚎：四腳扎穩、低頭吸一口氣，把地上的影子全吸進胸口；仰頭一嚎，聲波一圈圈推開，三道黑焰貼著地往隊伍捲過去，在腳下炸成一整排。
export default wolf({
  name: '血月狼嚎', seconds: 3.1, next: 'idle',
  parts: [howl(call, hush, { power: 1.2, dip: .5 }), brace(call, hush, 1.25), {
    turn: [[0, 0], [.6, .5], [call + .15, -.4], [hush, -.2], [2.6, 0]], nod: [[0, 0], [.6, 1], [call + .15, -1, 'out'], [hush, -.6], [2.6, 0]], 'collar.r': [[0, 0]],
  }, eyes([[0, 1], [.4, .5], [.7, .4], [hush, .6], [2.4, 1]]), tail([[0, 0, 0], [.6, -.6, -.3], [call + .2, 1.4, 1.2, 'out3'], [go, 1.2, .9], [go + .1, 1.6, 1.5, 'out'], [hush, 1.1, .8], [2.6, -.2, -.2], [3.1, 0, 0]]), mane([[0, 0], [.6, -.6], [call - .02, .3], [hush + .06, 1.4], [2.5, -.2], [3.1, 0]]), walk('near-front', [[.2, .5, 40, 46], [call - .02, call + .16, -30, 60], [2.3, 2.54, 0, 34]], 3.1), walk('far-front', [[call, call + .18, -16, 50], [2.4, 2.64, 0, 30]], 3.1), walk('near-hind', [[.34, .6, 50, 34], [2.5, 2.74, 0, 26]], 3.1)],
  moments: [[go, 'launch'], [hit, 'hit'], [hush, 'recover']],
  holds: [[hit + .004, .1, .05]],
  effects: [
    ...gather(.08, 'core', 13, 560, .44, .04), ...cry(call, hush + .1, 1.35), ring(call + .08, 640, 1.5), ring(call + .3, 640, 1.2, { extra: true }), flame(call + .1, 640, 1.5, { seconds: 1 }), flame(call + .14, 1240, 1.1, { seconds: .9 }), gust(call + .16, [980, 260], [560, -140], .8, { flip: true, tilt: -8 }), gust(call + .2, [240, 300], [-560, -100], .8, { tilt: 8 }), crack(call + .06, 640, 2, 1.4, floor + 6),
    wave(go - .06, 180, -420, 1.1, { seconds: .7 }), wave(go, 60, -400, 1.35, { seconds: .8, layer: 'front' }), wave(go + .08, 240, -560, 1, { seconds: .8, extra: true }),
    ...[-300, 0, 280].flatMap((off, i) => [flame(hit + i * .05, target + off, 1.35 - .1 * i, { layer: i % 2 ? 'back' : 'front', seconds: .75 }), blast(hit + i * .05, [target + off, 860], .95, i ? { extra: true } : {})]), flare(hit, [target, 800], 1.7), ring(hit, target, 1.2), crack(hit + .02, target, 1.5, 1.5, floor + 6),
    ...rubble(hit, [target, 940], 7, { speed: 1250, size: .5, spread: 70, seed: 31, wide: 300 }), ...embers(hit + .02, [target, 820], 12, { wide: 420, high: 120, wind: -120, rise: -640, seconds: .95, size: .5, seed: 32, gap: .02 }), mist(hit + .1, [target + 120, 950], 1, { drift: -120 }),
  ],
});
