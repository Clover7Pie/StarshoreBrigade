import { air, chain, crack, cry, downwash, feathers, flare, gather, gust, legs, ring, still, tail, target, thunderbolt, wings } from '../thunder';

const call = .7, sweep = 1.36, hit = 1.62, shout = cry(call, 1.12, .8);
// 雷雲風暴：繞著身體用力拍兩下，把山頂的雲捲過來；長鳴一聲，雙翅合力往前一搧，捲雲帶著雷一道一道撞過去。
export default air({
  name: '雷雲風暴', seconds: 3, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, 16], [call, 40], [1.12, 54], [sweep, -60, 'in3'], [hit, -80, 'out'], [2.2, -26], [3, 0]], 'body.y': [[0, 0], [.18, 18], [.38, -50, 'out'], [.56, -30], [call + .06, -84, 'out'], [1.14, -96], [sweep, 10, 'in3'], [hit, 0, 'out'], [2.2, -22], [2.6, 8], [3, 0]], 'body.r': [[0, 0], [.4, 4], [call + .06, 10, 'out'], [1.14, 11], [sweep, -8, 'in3'], [hit, -6, 'out'], [2.2, 1], [3, 0]],
    turn: [[0, 0], [.4, .7], [1.1, 1], [sweep, -1, 'in3'], [2.2, .2], [3, 0]], 'eye.sy': [[0, 1], [.5, .5], [call, 1.2], [3, 1]], 'head.x': [[0, 0], [1.1, 12], [sweep, -24, 'in3'], [2.2, -4], [3, 0]],
  }, still(shout), { 'head.r': [[.5, -6]], 'jaw.r': [[.5, 8]], 'crest.r': [[.5, 6]], glow: [[.5, 1]], puff: [[.5, -.6]] }, shout, { 'head.r': [[sweep, 5, 'in3'], [2.2, -1], [3, 0]], 'jaw.r': [[sweep, -16, 'in'], [2, -4], [3, 4]], 'crest.r': [[sweep, -18, 'in'], [2.2, 2], [3, 0]], glow: [[sweep, 1.9, 'in'], [2.2, .2], [3, 0]], puff: [[sweep, -1, 'in'], [2.2, .3], [3, 0]] },
  wings([[0, .5], [.2, -.9, .9, 'out'], [.44, 1, -.2], [.62, -1, 1, 'out'], [.86, 1.25, .8], [1.16, 1.4, 1], [sweep, -1.1, 1.2, 'in3'], [hit + .1, -.8, .7], [2.05, .8, -.3], [2.4, -.8, .6, 'io'], [3, .4, -.2]]), legs([[0, 0], [.5, -.4], [1.14, -.8, -.4], [sweep, .8, .8, 'in3'], [2, .3], [3, 0]]), tail([[0, 0], [.5, .4, .5], [1.14, -.8, 1], [sweep, 1, -.4, 'in3'], [2.2, 0, .3], [3, 0]])),
  moments: [[call, 'launch'], [hit, 'hit'], [2.2, 'recover']],
  holds: [[hit + .004, .08, .08]],
  effects: [
    ...downwash(.16, 1), ...downwash(.56, 1.2), ring(.18, 720, .9), ring(.58, 720, 1.1), gust(.2, [1420, 640], [-900, 60], .7, { layer: 'back', seconds: .8 }), gust(.46, [-60, 330], [900, -60], .7, { layer: 'back', seconds: .8, flip: true }), gust(.7, [1500, 300], [-1000, -20], .8, { layer: 'back', seconds: .8 }), ...gather(.3, 'mouth', 8, 460), flare(call + .12, [180, 470], 1),
    gust(sweep - .04, [620, 420], [-1100, 260], 1.15, { seconds: .75, tilt: -10 }), gust(sweep + .06, [700, 700], [-1150, 100], 1.05, { seconds: .75, tilt: -4 }), gust(sweep + .14, [520, 900], [-900, 0], .85, { seconds: .7, extra: true }), ...feathers(sweep, [640, 480], 6, { speed: 1000, toward: -56, spread: 40, seed: 23, size: .5 }),
    ...thunderbolt(hit, target + 40, 1), ...thunderbolt(hit + .1, target - 260, .85, { flip: true }), ...thunderbolt(hit + .17, target + 330, .8, { extra: true }), crack(hit, target + 40, 1.2, 1.1, 1000), flare(hit, [target + 40, 860], 1.4),
  ],
});
