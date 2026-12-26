import type { BossAction } from '../../types';
import { chain, crack, drops, dust, embers, home, howl, pool, ripple, rocks, smoke, spout } from '../fire';

const roar = howl(1.86, 2.6);
// 登場：地面先裂開發紅，一柱熔岩衝上天，炎蜥從火柱頂上撲下來，四腳落地把熔岩濺開；張口咆哮，再伏低身子盯著隊伍。
export default {
  name: '登場', seconds: 3.3, next: 'idle', settle: 0,
  keys: chain({
    lift: [[0, 1250], [.2, 1180], [.68, 0, 'fall']],
    'near-front.y': [[0, -70], [.6, -44], [.68, 0, 'in']], 'far-front.y': [[0, -80], [.6, -50], [.68, 0, 'in']], 'near-hind.y': [[0, -30], [.6, -20], [.68, 0, 'in']], 'far-hind.y': [[0, -34], [.6, -22], [.68, 0, 'in']],
    'body.y': [[0, -6], [.66, -4], [.79, 82, 'out'], [.94, 86], [1.32, -8], [1.5, 10], [1.86, 34]], 'body.x': [[0, 0], [1.5, 0], [1.86, -22]], 'body.r': [[0, 4], [.68, 2], [.81, -2, 'out'], [1.3, 1.4], [1.86, -2.2]],
    'body.sx': [[0, .985], [.66, .98], [.78, 1.035, 'out'], [1.25, 1], [1.86, 1.01]], 'body.sy': [[0, 1.02], [.66, 1.03], [.78, .92, 'out'], [.94, .94], [1.3, 1.02], [1.86, .97]],
    puff: [[0, .6], [.74, -1], [1.32, .9], [1.86, -1]], turn: [[0, .4], [.8, -.3], [1.86, .5]], nod: [[0, -.6], [.8, 1.1], [1.32, -.3], [1.86, 1]],
    'head.r': [[0, 14], [.68, 16], [.88, -6, 'out'], [1.1, -3], [1.46, 4], [1.86, -6]], 'head.x': [[0, 0], [1.86, 6]], 'head.y': [[0, 0], [1.86, 4]], 'jaw.r': [[0, -14], [.68, -12], [.86, 7, 'out'], [1.86, 9]], 'tail.r': [[0, 14], [.68, 18], [.92, -20, 'out'], [1.34, 6], [1.86, -4]],
    glow: [[0, 1], [.7, 1.6, 'in'], [1.2, .2], [1.86, .9]], 'eye.sy': [[0, 1], [1.5, .7], [1.96, 1.15, 'out'], [2.8, 1]],
  }, roar, home(3.06, roar, { 'body.x': -.14, 'body.r': -.1, 'head.r': .1, 'jaw.r': .08, 'tail.r': .14, glow: .1 }), { 'near-front.y': [[1.86, 0], [2.02, -44, 'out'], [2.2, 0, 'in']] }),
  moments: [[.68, 'land'], [1.94, 'launch'], [2.6, 'recover']],
  holds: [[.685, .06, .08]],
  effects: [
    crack(0, 800, 2.4, 1.5, 912), spout('geyser', .06, 800, 2.5, { seconds: .86, y: 926 }), spout('geyser', .16, 420, 1.1, { seconds: .7, tilt: -6 }), spout('geyser', .2, 1220, 1.2, { seconds: .7, tilt: 6, flip: true }), ...drops(.1, [800, 780], 7, { layer: 'back', speed: 1900, size: .5, spread: 46, seed: 81, seconds: 1.2, wide: 160 }),
    ripple(.69, 800, 1.05), pool(.68, 790, 2, 2.1), spout('wave', .7, 420, .8, { seconds: .7, slide: -260, y: 918 }), spout('wave', .7, 1240, .8, { seconds: .7, slide: 260, flip: true, y: 918 }),
    ...drops(.69, [800, 860], 9, { speed: 1450, size: .5, spread: 82, seed: 83, seconds: 1, wide: 560 }), ...rocks(.7, [800, 860], 7, { layer: 'back', speed: 1500, size: .6, spread: 78, seed: 84, seconds: 1.1, wide: 600 }),
    dust(.7, 380, -1, 1.4, 908), dust(.7, 1300, 1, 1.4, 908), smoke(.74, [260, 800], .9, { drift: -120 }), smoke(.78, [1380, 800], 1, { drift: 120, extra: true }),
    ...embers(1.98, [180, 560], 8, { wide: 120, high: 80, wind: -700, rise: -320, seconds: .8, seed: 15, gap: .06 }),
  ],
} satisfies BossAction;
