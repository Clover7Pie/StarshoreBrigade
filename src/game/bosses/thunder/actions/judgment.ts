import { air, blast, chain, crack, cry, crackle, downwash, feathers, flare, gather, gust, legs, pillar, ring, slash, still, tail, target, thunderbolt, wings } from '../thunder';

const call = 1.1, top = 1.86, dive = 2.12, hit = 2.34, shout = cry(call, 1.7, 1.25);
// 天罰神雷：展開整對翅膀停在半空，背後亮起一圈雷輪，四面八方的電全部吸進去；收翅俯衝、雙爪往前一抓，一道最粗的雷跟著劈下來。
export default air({
  name: '天罰神雷', seconds: 4.2, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.3, 14], [.9, 40], [1.7, 50], [top, 96, 'out'], [dive, -170, 'in3'], [hit, -250, 'out'], [2.7, -220], [3.2, -60], [4.2, 0]], 'body.y': [[0, 0], [.26, 60, 'out'], [.8, -110, 'out'], [1.02, -96], [call + .12, -136, 'out'], [1.7, -140], [top, -170, 'out'], [dive, 40, 'in3'], [hit, 26, 'out'], [2.7, 30], [3.1, -50, 'out'], [3.7, 8], [4.2, 0]], 'body.r': [[0, 0], [.26, -5], [.8, 8, 'out'], [call + .12, 12, 'out'], [1.7, 12], [top, 16], [dive, -6, 'in3'], [hit, 6, 'out'], [2.7, 4], [3.2, -2], [4.2, 0]],
    turn: [[0, 0], [.8, .6], [1.7, 1], [dive, -1.2, 'in3'], [3, .2], [4.2, 0]], 'eye.sy': [[0, 1], [.8, .35], [call, .35], [call + .1, 1.3, 'out'], [4.2, 1]], 'head.x': [[0, 0], [1.6, 16], [dive, -26, 'in3'], [3.2, 0], [4.2, 0]],
  }, still(shout), { 'head.r': [[.26, 5], [1, -9]], 'jaw.r': [[1, 14]], 'crest.r': [[1, 8]], glow: [[.5, 1], [.8, 1.3], [1.04, .6]], puff: [[.26, -1], [1, 1.2]] }, shout, { 'head.r': [[dive, 9, 'in3'], [2.7, 4], [3.3, -1], [4.2, 0]], 'jaw.r': [[dive, -18, 'in'], [2.8, -8], [4.2, 4]], 'crest.r': [[dive, 16, 'in'], [2.8, 4], [4.2, 0]], glow: [[top, 2.4], [dive, 2.8, 'in'], [2.9, .5], [4.2, 0]], puff: [[top, 1.8], [dive, -1.4, 'in'], [3.2, .4], [4.2, 0]] },
  wings([[0, .5], [.26, 1.3, -.3], [.5, -1.1, 1.2, 'out3'], [.8, .8, 0], [.98, -.4, .6], [call + .12, 1.3, 1.5, 'out'], [1.7, 1.25, 1.5], [top, 1.5, .4], [dive, 1, -1.2, 'in3'], [hit + .05, 1.35, 1.2, 'out3'], [2.7, .9, .8], [2.96, -1.1, 1, 'io'], [3.3, .7, -.3], [3.66, -.8, .6, 'io'], [4.2, .4, -.2]]), legs([[0, 0], [.26, .4], [.8, -.9, -.5], [1.7, -.8, .9], [dive, 1.7, 1.6, 'in3'], [hit + .05, 1.5, -1, 'out3'], [2.7, 1.2, -.6], [3.2, .2, .3], [4.2, 0]]), tail([[0, 0], [.6, .9, -.4], [1.7, -.6, 1.6], [dive, .6, -.8, 'in3'], [hit + .06, -1.2, 1.4, 'out3'], [3, .5, .2], [4.2, 0]])),
  moments: [[call, 'launch'], [hit, 'hit'], [3.1, 'recover']],
  holds: [[hit + .004, .13, .05]],
  effects: [
    ...downwash(.44, 1.6), ring(.46, 720, 1.3), ...gather(.56, 'back', 14, 620),
    // 背後的雷輪：立起來的一整圈，轉到俯衝前碎開
    { art: 'ring', layer: 'back', on: 'back', at: [30, -10], from: .7, seconds: 1.22, light: true, keys: { s: [[0, .2], [.34, 1.9, 'out3'], [.46, 1.75], [1.22, 2.1]], r: [[0, -80], [1.22, 60, 'lin']], white: [[0, 1], [.2, 0], [1.08, 0], [1.22, 1]], cut: [[0, 0], [1.1, 0], [1.22, .9, 'lin']] } },
    crackle(.9, 'wrist', [0, 20], .44), crackle(1.2, 'tip', [-120, 20], .4, 30), crackle(1.5, 'wrist', [60, 40], .44, -20), flare(call + .1, [190, 420], 1.6), ring(call + .1, 720, 1.6), pillar(call + .14, 1480, 1.3, { flip: true }), pillar(1.42, -10, 1.05, { extra: true }),
    gust(dive - .06, [900, 340], [-900, 420], 1.1, { seconds: .5, tilt: -22 }), slash(hit - .03, [target + 230, 800], 1.7), slash(hit + .05, [target + 40, 860], 1.4, { tilt: -14, extra: true }),
    ...thunderbolt(hit, target + 70, 1.9), blast(hit, [target + 70, 860], 1.7), ...thunderbolt(hit + .06, target - 290, 1.3, { flip: true }), ...thunderbolt(hit + .11, target + 480, 1.2, { extra: true }), ring(hit + .02, target + 70, 1.9), ring(hit + .14, target + 70, 1.4, { extra: true }), crack(hit, target + 70, 1.8, 2, 1000), flare(hit, [target + 70, 820], 2.6), ...feathers(hit, [target + 260, 700], 7, { speed: 1000, toward: 30, spread: 70, seed: 41 }),
  ],
});
