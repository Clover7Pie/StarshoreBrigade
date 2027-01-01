import type { BossAction } from '../../types';
import { bite, chain, crack, curtain, drift, dust, flare, gather, impact, look, pounce, puff, ripple, roar, shards, slash, splat, spout, still, strand, target, weave, wheel } from '../silk';

const cry = 1.2, slam = 2.08, hit = 2.54, end = 4.8, call = roar(cry - .14, 1.66, .94);
const crouch = {
  'body.x': [[.4, 14], [.6, 8, 'lin'], [.7, 20, 'lin'], [.8, 8, 'lin'], [.9, 20, 'lin'], [cry - .14, 12]], 'body.y': [[.4, 34], [cry - .14, 52]], 'body.r': [[cry - .14, -2]], 'body.sy': [[cry - .14, .955]], puff: [[.5, 1.2], [cry - .14, 1.8]], turn: [[cry - .14, .5]], nod: [[cry - .14, 1.3]], 'waist.r': [[cry - .14, -5]], 'head.r': [[cry - .14, -6]], 'head.x': [[cry - .14, 6]], 'abdomen.r': [[.4, -7], [cry - .14, -13]],
  ...bite([[.5, -4], [cry - .14, -6]]), ...look([[.3, 0], [cry - .14, 0]]), glow: [[.3, .7], [.44, .2], [.62, 1], [.76, .6], [cry - .14, 1.6]],
} as const;
// 千絲萬劫：伏低，四面八方的絲往魔眼收；一聲怒嘯，身後張開一輪大網、洞頂的絲一排一排垂下來。整隻躍起重重砸下，地上的網鋪到隊伍腳下，所有的絲從上下左右同時收緊。
export default {
  name: '千絲萬劫', seconds: end, next: 'idle',
  keys: chain(still(call), crouch, call, {
    'body.x': [[1.76, 34], [1.9, 10], [slam, -84, 'in'], [2.5, -74], [hit + .1, -40, 'out3'], [3.2, -60], [3.62, 0], [end, 0]], 'body.y': [[1.76, 48], [1.92, -120, 'out'], [slam, 60, 'in3'], [2.24, 36, 'out'], [hit - .06, 46], [hit + .1, 10, 'out'], [3.2, 22], [3.42, -36, 'out'], [3.64, 26, 'in'], [3.9, -5], [4.3, 3], [end, 0]], 'body.r': [[1.76, 1.6], [1.92, 5, 'out'], [slam, -3, 'in3'], [2.26, -1.4, 'out'], [hit - .06, -2.4], [hit + .1, 4, 'out3'], [3.2, 1], [3.44, 2], [3.66, -1], [end, 0]],
    'body.sy': [[1.76, .955], [1.92, 1.035, 'out'], [slam, .945, 'in3'], [2.26, .985, 'out'], [hit + .1, 1.015, 'out'], [3.2, 1], [3.66, .975], [end, 1]], puff: [[1.8, 1.4], [slam, -1, 'in'], [2.5, 1], [3.4, 0], [end, 0]], turn: [[1.9, .4], [slam, -.6, 'in'], [hit + .1, -1, 'out'], [3.4, 0], [end, 0]], nod: [[1.9, -1], [slam, 1.2, 'in'], [hit + .1, -.8, 'out'], [3.4, 0], [end, 0]],
    'waist.r': [[1.9, 6], [slam, -6, 'in3'], [2.4, -4], [hit + .08, 7, 'out3'], [3.3, 1], [end, 0]], 'head.r': [[1.92, 10], [slam + .03, -9, 'in3'], [2.4, -6], [hit + .12, 9, 'out3'], [3.3, 2], [3.7, -3], [end, 0]], 'head.x': [[slam, -8, 'in'], [3.3, 0], [end, 0]], 'abdomen.r': [[1.94, -9], [slam + .06, 5, 'in3'], [2.3, -2, 'io'], [hit - .04, -10], [hit + .12, 3, 'out3'], [3.3, 0], [3.72, 2.4], [4, -1], [end, 0]],
    ...bite([[1.9, 18], [slam, -5, 'in'], [hit, 22, 'out'], [3.2, 4], [end, 0]]), ...look([[1.8, -40], [2.2, -86, 'io'], [3.3, -80], [3.8, 0, 'io'], [end, 0]]), glow: [[1.9, .8], [slam, 1.6, 'in'], [hit, 2.4, 'in'], [3.2, .5], [end, 0]],
  }, pounce([[1.76, slam, -74, 200], [3.24, 3.62, 0, 84]], end, [cry - .12, 1.7, 100]), drift(end)),
  moments: [[cry, 'launch'], [hit, 'hit'], [3.42, 'recover']],
  holds: [[slam + .002, .07, .06], [hit + .003, .18, .04]],
  effects: [
    ...gather(.24, 'core', 12, 620), flare(.96, [0, 0], 1.2, { on: 'core' }), wheel(cry, [860, 330], 3, 1.6, { turn: 60 }), flare(cry, [860, 330], 2.6, { layer: 'back', seconds: .5 }), ripple(cry, 770, 1.1),
    ...curtain(cry + .06, 200, 180, 1.1, { seconds: 1.2 }), ...curtain(cry + .14, 1420, 240, 1.15, { seconds: 1.2, flip: true }), ...curtain(cry + .2, target + 420, 160, 1, { seconds: 1.3 }),
    ...impact(slam, [400, 960], 1.3, { layer: 'back', flat: .3, star: false }), ripple(slam, 560, 1.1), crack(slam, 480, 1.9, 1.5, 996), dust(slam, 1080, 1, 1.4, 990), dust(slam, 60, -1, 1.3, 990), ...shards(slam, [480, 950], 8, { layer: 'back', speed: 1300, size: .55, spread: 74, seed: 54, seconds: 1, wide: 460 }),
    // 網從腳下一路鋪到隊伍那邊
    weave(slam, 420, 2.6, 1.7), weave(slam + .12, target + 60, 3.1, 1.9), ...curtain(slam + .06, target - 260, 300, 1.05, { seconds: 1 }), ...curtain(slam + .14, target + 240, 260, 1.05, { seconds: 1, flip: true }), ...curtain(slam + .2, target, 200, .95, { seconds: 1, layer: 'front', extra: true }),
    // 四面八方同時收緊
    ...([[-900, 300], [-860, 860], [-560, -240], [target, -420], [180, -160], [320, 420], [240, 860]] as const).map(([x, y], i) => strand(hit - .16 + i * .012, [x, y], [target + (x - target) * .06, 660 + (y - 660) * .06], 1, { seconds: .62, shoot: .12, layer: i % 2 ? 'front' : 'back', ...i > 4 ? { extra: true as const } : {} })),
    splat(hit, [target, 660], 2.7, { layer: 'back', seconds: .8 }), splat(hit + .04, [target, 660], 1.5, { turn: 24 }), ...impact(hit, [target, 660], 2, { layer: 'back' }), ripple(hit, target, 1.4), crack(hit, target, 1.8, 1.9, 998), slash(hit + .06, [target, 640], 2, { tilt: -10 }), slash(hit + .13, [target, 700], 1.8, { tilt: 12, flip: true, extra: true }),
    spout(hit + .02, target, 1.9, { seconds: 1.25 }), spout(hit + .08, target - 340, 1.5, { seconds: 1.1, tilt: -10 }), spout(hit + .12, target + 330, 1.45, { seconds: 1.1, tilt: 10, flip: true }), splat(hit + .22, [target - 330, 480], 1, { turn: 50 }), splat(hit + .32, [target + 300, 440], .95, { turn: -30 }), splat(hit + .44, [target - 120, 320], .8, { extra: true }),
    ...shards(hit, [target, 800], 10, { speed: 1900, size: .6, spread: 72, seed: 58, seconds: 1.2, wide: 300 }), puff(hit + .3, [target, 460], 1.7, { layer: 'front', seconds: 1.2 }), puff(hit + .5, [target - 330, 700], 1.2, { layer: 'front', seconds: 1.1, extra: true }), dust(hit, target - 160, -1, 1.7, 994), dust(hit, target + 220, 1, 1.5, 994), dust(3.64, 160, -1, .8, 990), dust(3.64, 1420, 1, .8, 990),
  ],
} satisfies BossAction;
