import type { BossAction } from '../../types';
import { chain, crack, dust, flare, impact, ripple, rise, rubble, target, walk } from '../rock';

const hit = 2.76, call = 2.04;
/** 蓄力時浮起來的石頭：[第幾秒, 橫向, 圖, 大小]。 */
const float = [[.7, 250, 'rock-b', .8], [.85, 1480, 'rock-a', .9], [1, 60, 'rock-c', 1], [1.12, 1250, 'rock-d', .8], [1.25, 420, 'rock-a', .7], [1.38, 1600, 'rock-b', 1]] as const;
// 萬嶽崩落：全場最重的一招。縮頭伏低，把地上的石頭都吸得浮起來，背上的山跟著長高；
// 猛然仰頭一吼，一整塊浮空的山從天上砸在隊伍面前。
export default {
  name: '萬嶽崩落', seconds: 4.6, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.6, 26], [1.4, 34], [1.5, 28, 'lin'], [1.58, 40, 'lin'], [1.66, 27, 'lin'], [1.74, 41, 'lin'], [1.82, 26, 'lin'], [1.9, 40, 'lin'], [call - .04, 34], [call + .12, -34, 'out3'], [2.6, -30], [hit, -10, 'in'], [3.1, 8], [4.6, 0]],
    'body.y': [[0, 0], [.6, 60], [1.4, 84], [call - .04, 94], [call + .12, -10, 'out3'], [2.6, -8], [hit, 34, 'in'], [2.9, 12, 'out'], [3.1, 24], [3.8, 4], [4.6, 0]], 'body.r': [[0, 0], [.7, -2], [call - .04, -3], [call + .12, 2.8, 'out3'], [2.6, 2.4], [hit, -1.6, 'in'], [3.2, .8], [4.6, 0]],
    'body.sy': [[0, 1], [.7, .97], [call - .04, .945], [call + .12, 1.035, 'out3'], [2.6, 1.02], [hit, .97, 'in'], [3.2, 1], [4.6, 1]], 'body.sx': [[0, 1], [call - .04, 1.025], [call + .12, .985, 'out3'], [2.6, 1], [4.6, 1]],
    puff: [[0, 0], [.7, -.8], [1.4, -1.4], [call - .04, -1.8], [call + .12, 2.4, 'out3'], [2.6, 1.8], [hit, -.6, 'in'], [3.6, .4], [4.6, 0]], turn: [[0, 0], [.8, .4], [call - .04, .7], [call + .14, -.7, 'out3'], [2.6, -.5], [3.6, 0], [4.6, 0]], nod: [[0, 0], [.7, 1.2], [call - .04, 1.6], [call + .12, -1.5, 'out3'], [2.6, -1.3], [hit, .7, 'in'], [3.6, 0], [4.6, 0]],
    // 頭縮進殼裡，再整支伸出來
    'neck.x': [[0, 0], [.6, 110], [1.3, 168], [call - .04, 176], [call + .14, -52, 'out3'], [2.6, -44], [hit, -20, 'in'], [3.6, 0], [4.6, 0]], 'neck.y': [[0, 0], [.6, 20], [1.4, 26], [call - .04, 28], [call + .14, -16, 'out3'], [2.6, -12], [3.4, 0], [4.6, 0]], 'neck.r': [[0, 0], [.7, -8], [call - .04, -11], [call + .14, 14, 'out3'], [2.6, 12.6], [hit, -4, 'in'], [3.4, 2], [4.6, 0]],
    'head.r': [[0, 0], [.7, -7], [call - .04, -9], [call + .18, 18, 'out3'], [2.3, 14], [2.38, 18, 'lin'], [2.46, 14, 'lin'], [2.6, 16], [hit + .02, -7, 'in'], [3.1, 4], [4.6, 0]], 'jaw.r': [[0, 0], [.6, 13], [call - .04, 15], [call + .14, -17, 'out3'], [2.3, -13], [2.38, -18, 'lin'], [2.46, -13, 'lin'], [2.62, -15], [hit, 14, 'in'], [3.2, 6], [4.6, 0]], 'tail.r': [[0, 0], [1.2, 12], [call - .04, 15], [call + .2, -18, 'out3'], [2.6, -10], [hit + .04, 12, 'in'], [3.4, -4], [4.6, 0]],
    'eye.sy': [[0, 1], [.8, .5], [call - .06, .4], [call + .08, 1.3, 'out'], [2.8, 1], [4.6, 1]], glow: [[0, 0], [.6, .3], [1.1, 1.6], [1.25, .7], [1.6, 2.4], [1.72, 1.2], [call - .02, 3.6, 'in'], [2.6, 2.4], [hit, 3], [3.4, .3], [4.6, 0]],
    // 背上的山跟著長高
    'peak-a.s': [[0, 1], [.8, 1.02], [call - .02, 1.16], [call + .1, 1.26, 'out3'], [2.8, 1.2], [3.7, 1], [4.6, 1]], 'peak-b.s': [[0, 1], [.7, 1.02], [call - .02, 1.18], [call + .1, 1.3, 'out3'], [2.8, 1.22], [3.8, 1], [4.6, 1]], 'peak-c.s': [[0, 1], [.9, 1.02], [call - .02, 1.16], [call + .1, 1.26, 'out3'], [2.8, 1.2], [3.75, 1], [4.6, 1]],
    'slab-1.y': [[0, 0], [hit, 0], [hit + .1, -22, 'out'], [hit + .26, 0, 'in']], 'slab-2.y': [[0, 0], [hit, 0], [hit + .12, -26, 'out'], [hit + .3, 0, 'in']], 'slab-3.y': [[0, 0], [hit + .02, 0], [hit + .15, -26, 'out'], [hit + .33, 0, 'in']], 'slab-4.y': [[0, 0], [hit + .02, 0], [hit + .16, -20, 'out'], [hit + .34, 0, 'in']],
  }, walk('near-front', [[call, call + .3, -30, 90]], 4.6), walk('far-front', [[call, call + .28, -20, 80]], 4.6)),
  moments: [[call, 'launch'], [hit, 'hit'], [3.7, 'recover']],
  holds: [[hit + .003, .26, .04]],
  effects: [
    // 地上的石頭浮起來，吼的那一刻全部被吸上天
    ...float.map(([from, x, art, size], i) => ({ art, layer: i % 2 ? 'back' as const : 'front' as const, at: [x, 940] as const, from, seconds: call + .3 - from, ...i > 2 ? { extra: true as const } : {}, keys: { s: [[0, size * .4], [.2, size, 'out']] as const, y: [[0, 30], [call - from, -240 - i * 34, 'out'], [call + .3 - from, -1400, 'in']] as const, r: [[0, 0], [call + .3 - from, 120 - i * 50, 'lin']] as const, a: [[0, 0], [.1, 1]] as const } })),
    ...[1.1, 1.6, 1.94].map((from, i) => flare(from, [0, 0], .9 + i * .5, { on: 'core', layer: 'back' })), crack(.9, 780, 1.8, 1.5, 988), crack(1.3, 200, 1.6, 1.1, 988),
    ...impact(call, [905, 320], 1.6, { layer: 'back' }), ripple(call, 860, 1),
    ...rubble(call, [860, 940], 6, { layer: 'back', speed: 1200, size: .6, spread: 70, seed: 41, seconds: .9, wide: 560 }),
    // 從浮空島上掰下來的一整塊山，尖的那頭朝下，越掉越快
    { art: 'mount', layer: 'back', at: [target + 40, -760], from: call + .2, seconds: 2, keys: { s: [[0, 2.5]], r: [[0, 9], [hit - call - .2, -3, 'in'], [.7, 0, 'out']], y: [[0, 0], [hit - call - .2, 1764, 'fall'], [2, 1776]], white: [[0, 0], [hit - call - .22, 0], [hit - call - .2, .8, 'in'], [.68, 0]], cut: [[0, 0], [1.2, 0], [2, 1, 'lin']] } },
    { art: 'twin', layer: 'back', at: [target - 420, -1500], from: call + .34, seconds: 1.8, extra: true, keys: { s: [[0, 1.9]], r: [[0, 196], [.5, 190, 'in']], y: [[0, 0], [.5, 1960, 'fall'], [1.8, 1980]], cut: [[0, 0], [.9, 0], [1.8, 1, 'lin']] } },
    { art: 'spire', layer: 'back', at: [target + 380, -1500], from: call + .4, seconds: 1.7, extra: true, keys: { s: [[0, 1.6]], r: [[0, 170], [.5, 174, 'in']], y: [[0, 0], [.5, 2040, 'fall'], [1.7, 2060]], cut: [[0, 0], [.9, 0], [1.7, 1, 'lin']] } },
    // 砸到地上
    ...impact(hit, [target, 780], 2.1, { layer: 'back' }), ripple(hit, target, 1.3), ripple(hit + .14, target, 1, { extra: true }), crack(hit, target, 1.8, 2, 990), crack(hit + .04, 280, 1.7, 1.4, 990),
    rise('fangs', hit + .03, target - 330, 1.5, { tilt: -24, seconds: 1.3 }), rise('fangs', hit + .03, target + 330, 1.5, { tilt: 22, seconds: 1.3, flip: true }), rise('tooth', hit + .06, target + 480, 1.1, { tilt: 26, seconds: 1.1, flip: true, extra: true }),
    ...rubble(hit, [target, 880], 13, { layer: 'back', speed: 2100, size: 1.1, spread: 70, seed: 46, seconds: 1.5, wide: 320 }), ...rubble(hit + .06, [target, 940], 6, { speed: 1300, size: .7, spread: 84, seed: 49, seconds: 1, wide: 420 }),
    dust(hit, target - 160, -1, 1.7, 986), dust(hit, target + 200, 1, 1.7, 986), dust(hit + .07, target - 320, -1, 1.2, 990), dust(hit + .07, target + 380, 1, 1.2, 990),
  ],
} satisfies BossAction;
