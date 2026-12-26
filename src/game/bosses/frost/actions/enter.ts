import type { BossAction } from '../../types';
import { chain, chips, chunks, crack, dust, flakes, freeze, gust, home, howl, mist, ripple, spike, tails } from '../ice';

const roar = howl(1.86, 2.7);
// 登場：兩道雪風在地上捲起一座雪柱，九尾狐從雪裡躍出來，尾巴全拖在上面；落地把冰從腳下震出來，再仰頭長嚎，九條尾巴一口氣張開。
export default {
  name: '登場', seconds: 3.4, next: 'idle', settle: 0,
  keys: chain({
    lift: [[0, 1250], [.2, 1180], [.68, 0, 'fall']],
    'near-front.y': [[0, -90], [.58, -60], [.68, 0, 'in']], 'far-front.y': [[0, -110], [.58, -70], [.68, 0, 'in']], 'near-hind.y': [[0, -40], [.6, -26], [.68, 0, 'in']], 'far-hind.y': [[0, -44], [.6, -30], [.68, 0, 'in']],
    'body.y': [[0, -6], [.66, -4], [.8, 66, 'out'], [.95, 70], [1.3, -6], [1.5, 10], [1.86, 36]], 'body.x': [[0, 0], [1.5, 0], [1.86, -20]], 'body.r': [[0, -6], [.68, -2], [.82, -1, 'out'], [1.3, 1.6], [1.86, -2.4]],
    'body.sx': [[0, .985], [.66, .98], [.79, 1.03, 'out'], [1.25, 1], [1.86, 1.01]], 'body.sy': [[0, 1.02], [.66, 1.03], [.79, .93, 'out'], [.95, .95], [1.3, 1.02], [1.86, .97]],
    puff: [[0, .6], [.76, -1], [1.3, .9], [1.86, -1]], turn: [[0, .4], [.8, -.3], [1.86, .5]], nod: [[0, .4], [.8, 1.1], [1.3, -.3], [1.86, 1]],
    'head.r': [[0, 6], [.68, 8], [.9, -7, 'out'], [1.12, -3], [1.46, 4], [1.86, -8]], 'head.x': [[0, 0], [1.86, 6]], 'head.y': [[0, 0], [1.86, 4]], 'jaw.r': [[0, 4], [.68, 0], [.88, 8, 'out'], [1.86, 11]], 'near-ear.r': [[0, 20], [.68, 22], [.86, -8, 'out'], [1.2, 2], [1.86, 10]], 'far-ear.r': [[0, 18], [.68, 20], [.86, -8, 'out'], [1.2, 2], [1.86, 9]],
    glow: [[0, .8], [.7, 1.5, 'in'], [1.2, .2], [1.86, .9]], 'eye.sy': [[0, 1], [1.5, .7], [1.96, 1.12, 'out'], [2.8, 1]],
  }, roar, home(3.14, roar, { 'body.x': -.14, 'body.r': -.1, 'head.r': .1, 'jaw.r': .08, glow: .1 }), tails([[0, -46, -6], [.6, -52, -8], [.92, 12, -4, 'out'], [1.3, -6, 3], [1.82, 9, -10], [2.12, -13, 13, 'out3'], [2.66, -11, 12], [3.4, 0, 0]]), { 'near-front.y': [[1.86, 0], [2.02, -40, 'out'], [2.2, 0, 'in']] }),
  moments: [[.68, 'land'], [1.94, 'launch'], [2.7, 'recover']],
  holds: [[.685, .06, .08]],
  effects: [
    gust(0, [1200, 820], [-560, -60], 1.3, { seconds: .55, layer: 'back' }), gust(.08, [240, 760], [560, -130], 1.2, { seconds: .55, layer: 'back', flip: true }), gust(.18, [1140, 560], [-520, -80], 1.2, { seconds: .55, layer: 'back' }), gust(.26, [300, 400], [500, -100], 1.05, { seconds: .5, layer: 'back', flip: true }), ...flakes(.02, [700, 700], 9, { layer: 'back', wide: 480, high: 240, wind: 60, rise: -620, seconds: .8, size: .34, seed: 80, gap: .03 }),
    mist(.3, [560, 840], 1.1, { seconds: .8 }), mist(.36, [900, 840], 1.1, { seconds: .8, drift: 60 }), ripple(.69, 640, 1.05), freeze(.68, 620, 2.2, 1.9), crack(.68, 640, 2.2, 1.5, 912),
    spike('wave', .7, 300, .8, { seconds: .7, slide: -280 }), spike('wave', .7, 1120, .8, { seconds: .7, slide: 280, flip: true }), spike('burst', .7, 60, .75, { seconds: .95, tilt: -8 }), spike('burst', .74, 1300, .8, { seconds: .95, tilt: 8, flip: true }),
    ...chunks(.69, [660, 860], 8, { layer: 'back', speed: 1450, size: .5, spread: 80, seed: 84, seconds: 1.05, wide: 560 }), ...chips(.7, [660, 860], 6, { speed: 1300, size: .4, spread: 82, seed: 83, seconds: .95, wide: 520 }),
    dust(.7, 200, -1, 1.4, 908), dust(.7, 1160, 1, 1.4, 908), mist(1.98, [60, 480], .5, { seconds: .7, drift: -160, layer: 'front' }), ...flakes(1.98, [120, 460], 8, { wide: 120, high: 80, wind: -560, rise: -260, seconds: .8, seed: 15, gap: .06 }),
  ],
} satisfies BossAction;
