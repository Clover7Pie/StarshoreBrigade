import { air, chain, crack, cry, crackle, downwash, flare, gather, gust, legs, pillar, ring, still, tail, target, thunderbolt, wings } from '../thunder';

const call = 1, drop = 1.7, hit = 1.96, shout = cry(call, 1.5, 1.1);
/** 後面那一排雷：先從兩邊劈下來，往隊伍靠近。每一道只亮一下。 */
const march = [[1.16, 1500, 1.1], [1.3, 1180, .95], [1.46, 980, .85]] as const;
// 萬雷轟頂：一口氣衝上高空，全身的電從爪子聚到頭頂；長鳴召來雷雲，一道道雷從遠處走過來，最後三道一起劈在隊伍頭上。
export default air({
  name: '萬雷轟頂', seconds: 3.6, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.26, 20], [.8, 46], [1.5, 54], [drop, -20, 'in3'], [hit, -40, 'out'], [2.7, -14], [3.6, 0]], 'body.y': [[0, 0], [.24, 54, 'out'], [.72, -100, 'out'], [.96, -84], [call + .12, -122, 'out'], [1.5, -128], [drop, -10, 'in3'], [hit, 18, 'out'], [2.6, -24], [3.1, 8], [3.6, 0]], 'body.r': [[0, 0], [.24, -5], [.72, 9, 'out'], [call + .1, 13, 'out'], [1.5, 13], [drop, -9, 'in3'], [hit, -6, 'out'], [2.6, 1], [3.6, 0]],
    turn: [[0, 0], [.7, .6], [1.5, .8], [drop, -1, 'in3'], [2.6, .2], [3.6, 0]], 'eye.sy': [[0, 1], [.7, .4], [call, .4], [call + .1, 1.25, 'out'], [3.6, 1]], 'head.x': [[0, 0], [1.4, 14], [drop, -20, 'in3'], [2.6, 0], [3.6, 0]],
  }, still(shout), { 'head.r': [[.24, 5], [.9, -8]], 'jaw.r': [[.9, 12]], 'crest.r': [[.9, 8]], glow: [[.5, .9], [.8, 1.2], [.94, .7]], puff: [[.24, -1], [.9, .8]] }, shout, { 'head.r': [[drop, 8, 'in3'], [2.6, -1], [3.6, 0]], 'jaw.r': [[drop, -14, 'in'], [2.6, -2], [3.6, 4]], 'crest.r': [[drop, -18, 'in'], [2.6, 2], [3.6, 0]], glow: [[drop, 2.3, 'in'], [2.6, .3], [3.6, 0]], puff: [[drop, -1.2, 'in'], [2.6, .4], [3.6, 0]] },
  wings([[0, .5], [.24, 1.3, -.3], [.46, -1.1, 1.1, 'out3'], [.74, .7, -.2], [.9, -.6, .8], [call + .1, 1.4, 1.2, 'out'], [1.5, 1.35, 1.1], [drop, -1.15, 1.2, 'in3'], [2.1, -.7, .6], [2.5, .8, -.3], [2.9, -.9, .7, 'io'], [3.6, .4, -.2]]), legs([[0, 0], [.24, .4], [.7, -.9, -.5], [1.5, -.7, .8], [drop, .9, 1, 'in3'], [2.6, .2], [3.6, 0]]), tail([[0, 0], [.24, -.4], [.6, .9, -.6], [1.5, -.6, 1.2], [drop, 1, -.2, 'in3'], [2.6, 0, .3], [3.6, 0]])),
  moments: [[call, 'launch'], [hit, 'hit'], [2.6, 'recover']],
  holds: [[hit + .004, .1, .06]],
  effects: [
    ...downwash(.4, 1.5), ring(.42, 720, 1.2), ...gather(.5, 'back', 10, 560), crackle(.7, 'wrist', [0, 20], .4), crackle(.84, 'tip', [-120, 20], .36, 30), flare(call + .1, [190, 440], 1.3), ring(call + .1, 720, 1.4),
    ...march.flatMap(([at, x, size], i) => [pillar(at, x, size, { ...i % 2 ? { flip: true as const } : {} }), ring(at + .02, x, .5 * size, { extra: true, seconds: .4 })]), gust(1.2, [1500, 300], [-1100, 0], .9, { layer: 'back', seconds: .9, extra: true }),
    ...thunderbolt(hit, target + 30, 1.4), ...thunderbolt(hit + .05, target - 290, 1.15, { flip: true }), ...thunderbolt(hit + .1, target + 380, 1.15), ring(hit + .02, target + 30, 1.3), crack(hit, target + 30, 1.5, 1.6, 1000), flare(hit, [target + 30, 820], 2),
  ],
});
