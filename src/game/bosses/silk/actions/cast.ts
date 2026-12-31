import type { BossAction } from '../../types';
import { bite, chain, crack, curtain, drift, dust, flare, home, impact, look, net, pose, puff, rear, ripple, splat, still, stomp, target, weave, wheel } from '../silk';

const toss = 1, hit = 1.62;
const body = { 'body.x': [[0, 0]], 'body.y': [[0, 0]], 'body.r': [[0, 0]], 'body.sy': [[0, 1]], puff: [[0, 0]], turn: [[0, 0]], nod: [[0, 0]], glow: [[0, 0]] } as const;
// 捕獵蛛網：頭壓到地上、大肚子整個翹到頭頂上，絲在尾端捲成一團；用力往前一甩，網飛過半個洞窟在隊伍頭上張開，罩下來壓個正著。
export default {
  name: '捕獵蛛網', seconds: 3.2, next: 'idle',
  keys: chain(still(body), {
    'body.x': [[.4, -14], [.9, -20], [toss + .06, -66, 'in'], [1.4, -58], [hit, -52], [2, 0]], 'body.y': [[.4, 30], [.9, 40], [toss + .02, 4, 'in'], [toss + .16, 46, 'out'], [hit - .1, 24], [hit + .02, 48, 'in'], [2, -4], [2.4, 4]], 'body.r': [[.4, -2.4], [.9, -4.6], [toss + .04, 3, 'in3'], [toss + .2, 1.6, 'out'], [hit, -1.6], [2.1, 0]],
    'body.sy': [[.9, .965], [toss + .04, 1.02, 'in'], [toss + .18, .965, 'out'], [hit, .98], [2.2, 1]], puff: [[.8, 1.8], [toss + .06, -1, 'in'], [1.7, .4]], turn: [[.9, .4], [toss + .06, -.8, 'in']], nod: [[.9, 1.3], [toss + .06, -.5, 'in'], [hit, .8]], glow: [[.4, .4], [.92, 1.6, 'in'], [hit, 1.2], [2, .2]],
  }, home(3.2, body), pose([[0, 0, 0, 0], [.4, -5, -4, 12], [.88, -9, -7, 25], [toss + .06, 6, 8, -6, 'in3'], [toss + .26, 3, 5, 3, 'out'], [hit, -5, -6, 0], [2.2, 1, 1, 0], [3.2, 0, 0, 0]]),
  bite([[0, 0], [.8, 8], [toss + .06, -6, 'in'], [hit, 16, 'out'], [2.2, 0], [3.2, 0]]), look([[0, 0], [.3, 40, 'io'], [.9, 40], [toss + .1, -86, 'io'], [2, -80], [2.5, 0, 'io'], [3.2, 0]]), stomp([[toss - .16, toss + .1, 90], [hit - .22, hit + .02, 100]], 3.2, ['near-1', 'far-1']), rear([[.24, .6, 60]], 3.2, ['near-4', 'far-4']), drift(3.2)),
  moments: [[toss, 'launch'], [hit, 'hit'], [2.1, 'recover']],
  holds: [[hit + .003, .12, .05]],
  effects: [
    { art: 'ball', layer: 'front', on: 'tail', at: [30, -40], from: .34, seconds: toss - .32, keys: { s: [[0, .1], [toss - .4, .72], [toss - .32, .8]], r: [[0, 0], [toss - .32, -540]], white: [[0, .4], [.3, 0], [toss - .34, .8]] } }, wheel(.4, [0, 0], .8, .62, { on: 'tail', turn: 90, extra: true }), flare(.9, [30, -40], .7, { on: 'tail' }),
    net(toss + .02, [1020, 60], [target, 640], hit, 2.05, .95, { high: 180 }), net(toss + .08, [1020, 60], [target - 330, 760], hit + .1, 1.1, .7, { high: 120, spin: -160 }), net(toss + .1, [1020, 60], [target + 330, 780], hit + .14, 1, .7, { high: 100, layer: 'back' }),
    dust(toss + .08, 60, -1, 1, 988), puff(toss + .06, [1300, 960], .7, { drift: 90 }),
    splat(hit, [target, 860], 1.1, { layer: 'back' }), ...impact(hit, [target, 700], 1.25), weave(hit, target, 2.2, 1.1), ripple(hit, target, 1), crack(hit, target, 1.3, 1.2, 996), ...curtain(hit - .16, target - 380, 320, .8, { seconds: .8 }), ...curtain(hit - .1, target + 380, 360, .8, { seconds: .8, flip: true, extra: true }),
    puff(hit + .06, [target - 200, 900], 1, { drift: -130, layer: 'front' }), puff(hit + .1, [target + 200, 900], .9, { drift: 120 }), dust(hit, target - 180, -1, 1.2, 990), dust(hit + .02, target + 200, 1, 1.1, 990),
  ],
} satisfies BossAction;
