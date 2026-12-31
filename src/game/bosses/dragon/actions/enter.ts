import type { BossAction } from '../../types';
import { chain, crack, dust, flare, gust, home, howl, impact, puff, ripple, shards, sparks, waves, wings, within } from '../moon';

const land = 1.12, at = 2.02, end = 3.6, roar = howl(at, 2.86);
// 登場：從月亮那邊滑下來，拍兩下翅膀煞住，四腳落地掀起一圈月光；收起翅膀抬頭看了隊伍一眼，再張翅長嘯。
export default {
  name: '登場', seconds: end, next: 'idle', settle: 0,
  keys: chain({
    lift: [[0, 1180], [.42, 520, 'out'], [.72, 330], [land, 0, 'in']], 'body.x': [[0, 0], [.72, 14, 'out'], [land, 0], [at, 6]], 'body.y': [[0, 0], [land, 0], [land + .12, 62, 'out'], [land + .34, 20], [at, 34]], 'body.r': [[0, -9], [.5, 7], [.8, 11], [land, 5, 'in'], [land + .13, -1.4, 'out'], [at, -1]],
    'body.sy': [[0, 1.02], [land, 1.02], [land + .1, .93, 'out'], [land + .36, 1.02], [at, .985]], 'body.sx': [[0, .99], [land, .99], [land + .1, 1.03, 'out'], [land + .36, 1], [at, 1.004]], puff: [[0, .6], [land, 1], [land + .1, -1], [1.6, .8], [at, -.8]], turn: [[0, .3], [land, .4], [at, .4]], nod: [[0, -.6], [land + .1, 1], [1.6, -.4], [at, .8]],
    'neck.r': [[0, -6], [.7, 9], [land, 5], [land + .14, -8, 'out'], [1.62, 5], [at, -6]], 'head.r': [[0, -8], [.7, 4], [land + .16, -9, 'out'], [1.62, 4], [at, -7]], 'jaw.r': [[0, 4], [land + .1, -8, 'out'], [1.6, 9], [at, 10]], 'tail-1.r': [[0, -8], [.7, 10], [land, 14], [land + .16, -8, 'out'], [1.6, 3], [at, 6]], 'tail-2.r': [[0, -12], [.7, 14], [land + .2, -14, 'out'], [1.6, 6], [at, 8]],
    glow: [[0, 1], [land, 1.4], [1.6, .1], [at, .7]], 'eye.sy': [[0, 1], [1.5, .8], [at, .6], [at + .12, 1.15, 'out'], [end, 1]],
    'near-front.y': [[0, -60], [.8, -84], [land, 0, 'in']], 'far-front.y': [[0, -70], [.8, -92], [land, 0, 'in']], 'near-hind.y': [[0, -30], [.8, -10], [land, 0, 'in']], 'far-hind.y': [[0, -34], [.8, -14], [land, 0, 'in']],
  }, roar, home(3.2, roar, { 'body.x': -.14, 'neck.r': .08, 'head.r': .14, 'jaw.r': .1, 'tail-1.r': .1, 'tail-2.r': .16, glow: .1 }), wings([[0, .3, 0], [.22, 1, 0, 'out'], [.42, -.7, 0, 'in'], [.66, 1.1, 0, 'out'], [.9, -.5, 0, 'in'], [land + .12, -.8, .1, 'out'], [1.56, .1, .85], [at, -.1, .9], [at + .17, 1.1, 0, 'out3'], [2.86, 1, 0], [end, 0, .06]])),
  moments: [[land, 'land'], [at + .08, 'launch'], [2.86, 'recover']],
  holds: [[land + .005, .06, .08]],
  effects: within(end, [
    ...sparks(.02, [900, -200], 10, { layer: 'back', wide: 420, high: 260, wind: 60, rise: -60, seed: 21, seconds: 1, gap: .05 }), gust(.46, [500, 860], 1, -420, { layer: 'back', seconds: .6 }), gust(.46, [1080, 860], 1, 420, { layer: 'back', seconds: .6 }), gust(.92, [420, 930], 1.2, -520, { layer: 'back', seconds: .7 }), gust(.92, [1140, 930], 1.2, 520, { layer: 'back', seconds: .7 }),
    ripple(land, 740, 1.05), ripple(land + .1, 740, .75, { extra: true }), crack(land, 740, 1.8, 1.4, 996), ...impact(land, [740, 960], 1, { layer: 'back', flat: .3, star: false }), ...shards(land + .01, [740, 950], 8, { layer: 'back', speed: 1350, size: .44, spread: 78, seed: 84, seconds: 1, wide: 560 }), dust(land + .01, 300, -1, 1.4, 990), dust(land + .01, 1150, 1, 1.4, 990), puff(land + .05, [150, 900], .8, { drift: -160 }), puff(land + .08, [1340, 900], .9, { drift: 160, extra: true }),
    flare(at + .08, [0, 0], 1.2, { on: 'crown' }), ...waves(at + .12, 4), ...sparks(at + .2, [160, 420], 8, { wide: 240, high: 160, seed: 15, gap: .06 }),
  ]),
} satisfies BossAction;
