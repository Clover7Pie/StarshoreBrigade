import type { BossAction } from '../../types';
import { bite, burst, chain, crack, curtain, drift, dust, home, look, puff, ripple, roar, shards, spout, still, strand, weave } from '../silk';

const land = 1.24, call = roar(2.3, 3.15);
const body = {
  'body.y': [[land - .02, -8], [land + .12, 62, 'out'], [land + .3, 66], [1.86, -4], [2.06, 20], [2.28, 34]], 'body.x': [[1.9, 0], [2.28, 22]], 'body.r': [[.4, -5], [.8, 4, 'io'], [land, 2], [land + .14, -1, 'out'], [1.8, 1.2], [2.28, -1.6]],
  'body.sx': [[land - .02, .985], [land + .1, 1.02, 'out'], [1.6, 1], [2.28, 1.008]], 'body.sy': [[land - .02, 1.03], [land + .1, .95, 'out'], [1.6, 1.01], [2.28, .975]],
  // 肚子最重，落地以後才沉下去，再彈回來
  'abdomen.r': [[.5, 7], [land, -6], [land + .2, 4.5, 'out'], [land + .44, -1.6, 'io'], [1.9, 0], [2.28, 1.5]], 'abdomen.sy': [[land, 1.03], [land + .18, .955, 'out'], [land + .42, 1.012, 'io'], [2.28, 1]],
  puff: [[land + .08, -.8], [1.8, .8], [2.28, -.8]], turn: [[land + .1, -.3], [2.28, .5]], nod: [[land + .1, 1], [1.8, -.3], [2.28, .9]],
  'waist.r': [[.5, -4], [land, 4], [land + .2, -5, 'out'], [1.8, 2], [2.28, -4]], 'head.r': [[land, 5], [land + .24, -6, 'out'], [1.8, 3], [2.28, -5]], 'head.x': [[2.28, 5]],
  glow: [[.9, 1.3, 'in'], [1.6, .1], [2.28, .8]],
} as const;
// 登場：洞頂先垂下一排絲，蛛后倒數似地順著一根絲滑下來，先慢後快；落地時八隻腳先後踩穩、大肚子沉一下，再撐起前半身示威。
export default {
  name: '登場', seconds: 3.9, next: 'idle', settle: 0,
  keys: chain({ lift: [[0, 1750], [.26, 1330, 'out'], [.72, 900, 'io'], [.86, 930, 'io'], [land, 0, 'fall']] }, still(body, call), body, bite([[land, 14], [1.6, -4], [2.28, -6]]), look([[land + .3, 0], [1.6, 60, 'io'], [2, 60], [2.28, -30]]), call, home(3.6, call, { 'body.x': -.14, 'body.r': -.1, 'head.r': .1, 'fang-a.r': .08, 'fang-b.r': .08, 'pupil.x': .1, glow: .1 }), drift(3.9),
    ...['near-1', 'far-1', 'near-2', 'far-2', 'near-3', 'far-3', 'near-4', 'far-4'].map((limb, i) => ({ [`${limb}.y`]: [[0, -60 - i % 3 * 14], [.4, -90 - i % 2 * 30], [.7, -56 - i % 3 * 16], [land - .1, -46 - i % 3 * 10], [land + (i >> 1) * .012, 0, 'in'], ...i < 2 ? [[2.3, 0], [2.44, -108 - i * 10, 'out'], [3.14, -112 - i * 10], [3.3, 0, 'in']] as const : [], [3.9, 0]] as const }))),
  moments: [[land, 'land'], [2.44, 'launch'], [3.15, 'recover']],
  holds: [[land + .06, .06, .08]],
  effects: [
    ...curtain(0, 420, 240, 1.1, { seconds: 1.3, down: .3 }), ...curtain(.08, 1240, 300, 1.2, { seconds: 1.25, down: .3, flip: true }), ...curtain(.04, 820, 120, 1, { seconds: 1.2, down: .26, extra: true }),
    // 吊著牠下來的那根絲：貼在背上，落地就斷掉往上收
    { art: 'strand', layer: 'back', on: 'back', at: [40, -640], from: 0, seconds: land + .2, keys: { r: [[0, 90]], s: [[0, 1.5]], sy: [[0, .5], [land, .5], [land + .2, .2]], cut: [[0, 0], [land, 0], [land + .2, 1, 'lin']] } },
    ripple(land, 770, 1.05), weave(land, 770, 3, 1.9), crack(land, 780, 2, 1.5, 996), ...shards(land, [770, 940], 7, { layer: 'back', speed: 1300, size: .5, spread: 80, seed: 84, seconds: 1, wide: 640 }),
    spout(land + .02, 60, .85, { tilt: -10 }), spout(land + .05, 1500, .9, { tilt: 10, flip: true }), dust(land, 160, -1, 1.4, 990), dust(land, 1440, 1, 1.4, 990), puff(land + .04, [120, 960], .8, { layer: 'front', drift: -120 }), puff(land + .06, [1430, 950], .8, { drift: 120 }),
    ...burst(2.44, .72).slice(3, 7), strand(2.46, [240, 480], [-430, 240], .6, { seconds: .6 }), strand(2.5, [200, 560], [-480, 560], .5, { seconds: .6, extra: true }),
  ],
} satisfies BossAction;
