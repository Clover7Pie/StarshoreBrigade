import type { BossAction } from '../../types';
import { arm, boom, chain, crack, dust, gust, home, puff, ripple, roar, shards, spout, still, tail, vortex } from '../sand';

const land = .92, call = roar(2.1, 2.95);
const body = {
  'body.y': [[land - .02, -8], [land + .12, 84, 'out'], [land + .28, 88], [1.6, -6], [1.84, 22], [2.08, 40]], 'body.x': [[1.7, 0], [2.08, 26]], 'body.r': [[.5, -4], [land, 2], [land + .14, -1, 'out'], [1.6, 1.4], [2.08, -1.8]],
  'body.sx': [[land - .02, .985], [land + .1, 1.025, 'out'], [1.5, 1], [2.08, 1.01]], 'body.sy': [[land - .02, 1.03], [land + .1, .94, 'out'], [1.5, 1.01], [2.08, .97]],
  puff: [[land + .08, -1], [1.6, .9], [2.08, -1]], turn: [[land + .1, -.3], [2.08, .5]], nod: [[land + .1, 1], [1.6, -.3], [2.08, .9]],
  'head.r': [[land, 6], [land + .2, -6, 'out'], [1.6, 4], [2.08, -6]], 'head.x': [[2.08, 5]], 'fang-a.r': [[land, 12], [1.3, -4], [2.08, -6]], 'fang-b.r': [[land, -12], [1.3, 4], [2.08, 6]],
  glow: [[.8, 1.3, 'in'], [1.4, .1], [2.08, .8]],
} as const;
// 登場：地上旋開一個流沙漩渦，沙柱沖天，帝蠍從沙裡翻上來，八隻腳先後砸在石磚上；沉一下，再舉起雙螯、豎起尾巴示威。
export default {
  name: '登場', seconds: 3.7, next: 'idle', settle: 0,
  keys: chain({ lift: [[0, 1300], [.36, 1220], [land, 0, 'fall']] }, still(body, call), body, arm('near', [[land - .1, 14, 12, 18, -10], [land + .12, 12.1, -8, -6, 4, 'out'], [1.6, 3, 2, 4, -4], [2.08, 7.4, -6, -8, 8]]), arm('far', [[land - .1, 10, 10, 12, -10], [land + .13, -8, -6, -6, 4, 'out'], [1.6, 2, 2, 4, -4], [2.08, -5, -4, -6, 8]]), call, home(3.36, call, { 'body.x': -.14, 'body.r': -.1, 'head.r': .1, 'fang-a.r': .08, 'fang-b.r': .08, glow: .1 }),
    tail([[0, 'low'], [.5, 'back'], [land, 'high'], [land + .24, 'flop', 'out'], [1.6, 'low'], [2.06, 'cock'], [2.36, 'sky', 'out3'], [2.9, 'high'], [3.7, 'low']]),
    ...['near-1', 'far-1', 'near-2', 'far-2', 'near-3', 'far-3', 'near-4', 'far-4'].map((limb, i) => ({ [`${limb}.y`]: [[0, -70 - i % 3 * 16], [land - .1, -52 - i % 3 * 10], [land + (i >> 1) * .012, 0, 'in'], ...i < 2 ? [[2.1, 0], [2.24, -84 - i * 10, 'out'], [2.94, -90 - i * 10], [3.08, 0, 'in']] as const : [], [3.7, 0]] as const }))),
  moments: [[land, 'land'], [2.24, 'launch'], [2.95, 'recover']],
  holds: [[land + .06, .06, .08]],
  effects: [
    vortex(0, 900, 3.6, 1.5, { turns: 1.5 }), spout(.16, 900, 1.5, { seconds: .9 }), spout(.24, 520, 1.1, { seconds: .8, tilt: -7 }), spout(.28, 1300, 1.15, { seconds: .8, tilt: 7, flip: true }), ...shards(.2, [900, 860], 7, { layer: 'back', speed: 1700, seed: 80, seconds: 1.1, wide: 380 }), puff(.2, [620, 800], 1, { drift: -80 }), puff(.26, [1200, 800], 1, { drift: 90 }),
    ripple(land, 940, 1.05), crack(land, 900, 2.2, 1.6, 916), ...shards(land, [900, 870], 9, { layer: 'back', speed: 1400, size: .62, spread: 80, seed: 84, seconds: 1.05, wide: 640 }), ...boom(land, [900, 900], 1.6, { layer: 'back' }),
    spout(land + .02, 220, .95, { tilt: -10 }), spout(land + .05, 1620, 1, { tilt: 10, flip: true }), dust(land, 300, -1, 1.4, 908), dust(land, 1540, 1, 1.4, 908), puff(land + .04, [240, 880], .9, { layer: 'front', drift: -120 }), puff(land + .06, [1520, 880], .9, { drift: 120 }),
    gust(2.26, [420, 420], [-620, -60], .9, { seconds: .7 }), gust(2.36, [1300, 500], [520, -80], .8, { seconds: .7, layer: 'back', flip: true }), ...shards(2.26, [200, 640], 4, { speed: 800, size: .4, toward: -30, spread: 50, seed: 15 }),
  ],
} satisfies BossAction;
