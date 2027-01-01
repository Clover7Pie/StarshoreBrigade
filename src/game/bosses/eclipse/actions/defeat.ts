import type { EffectSpec } from '../../types';
import { blast, crack, embers, eyes, flare, halves, impact, mane, mist, ring, rubble, settle, tail, walk, wolf } from '../wolf';

const split = 1.02, last = 1.72, sob = 2.42, down = 3.2, wash = 4.66, end = 8.4, live = end - 1 - split;
/** 核心從項圈裡彈出來，停在頭上，最後往隊伍那邊飛去。飛過去的那一段（最後 1.6～1 秒）戰鬥裡會跳過，由外面接手。 */
const core = {
  x: [[0, 0], [.5, 60, 'out3'], [2, 40], [3.6, 20], [live - .6, 60], [live, -560, 'in']],
  y: [[0, 0], [.5, -420, 'out3'], [1.2, -392], [2.1, -424], [3, -396], [3.6, -430], [4.6, -400], [live - .6, -440], [live, 0, 'in']],
} satisfies EffectSpec['keys'];
/** 斷掉的項圈彈起來、轉著掉到地上，彈一下才躺平。最後的位置和平靜時的一樣。 */
const chunk = ([art, x, y, turn]: typeof halves[number], i: number): EffectSpec => {
  const fall = .78 + i * .1, from = i ? 420 : 330, high = 610;
  return { art, layer: 'front', at: [x, y], from: split, seconds: end - split, keys: { x: [[0, from - x], [fall, i ? 16 : 26, 'lin'], [fall + .3, 0, 'out']], y: [[0, high - y], [.2, high - y - 130, 'out'], [fall, 0, 'fall'], [fall + .14, -46, 'out'], [fall + .3, 0, 'in']], r: [[0, i ? -40 : 30], [fall, i ? 300 : -330, 'lin'], [fall + .3, i ? 360 + turn : -360 + turn, 'out']], s: [[0, .74]], white: [[0, 1], [.2, 0]] } };
};
// 被打倒：項圈一道一道裂開，黑日的核心衝出來，兩半項圈掉在地上，身上的光同時熄掉。牠站不穩，還想再嚎一聲，聲音卻斷在喉嚨裡；四腳一軟，慢慢趴下去。
// 光洗過之後，牠把頭枕在前腳上，耳朵放軟，閉著眼睛喘了一口氣，才慢慢抬起眼睛望向隊伍。
export default wolf({
  name: '被打倒', seconds: end, next: 'calm', settle: 60,
  parts: [{
    'body.x': [[0, 0], [.1, 54, 'out3'], [.34, 60, 'out'], [.42, 48], [.5, 62, 'out'], [.76, 44], [.84, 60, 'out'], [split, 40], [split + .14, 78, 'out3'], [1.5, 30], [1.74, 44], [2.1, 14], [2.5, 40], [2.8, 10], [down, 24, 'in'], [3.9, 20], [4.6, 20], [4.72, 0]], 'body.y': [[0, 0], [.09, -8, 'out3'], [.4, 20], [.5, 4, 'out'], [.78, 34], [.86, 14, 'out'], [split - .02, 44], [split + .14, -14, 'out3'], [1.44, 54, 'in'], [1.6, 40], [1.9, 10], [2.3, 16], [2.56, 62, 'in'], [2.74, 50], [down, 126, 'in'], [down + .13, 110, 'out'], [down + .34, 122], [4, 116], [4.6, 116], [4.72, 60], [5.4, -4], [6.2, 8], [7.2, -2], [end, 0]],
    'body.r': [[0, 0], [.12, 4, 'out3'], [.5, 2], [.8, -1], [split, -3], [split + .15, 8, 'out3'], [1.46, -4, 'in'], [1.9, 2.4], [2.3, 1.6], [2.6, -5, 'in'], [2.8, -3.4], [down, -6.5, 'in'], [down + .3, -5.4], [4.6, -5.4], [4.72, 0]], 'body.sy': [[0, 1], [.1, 1.02, 'out'], [split, .96], [split + .14, 1.03, 'out3'], [down, .94, 'in'], [down + .16, .985, 'out'], [3.7, .955], [4.1, .98], [4.6, .98], [4.72, 1]], 'body.sx': [[0, 1], [split, 1.01], [split + .14, .985, 'out3'], [down, 1.02, 'in'], [4.6, 1.02], [4.72, 1]],
    turn: [[0, 0], [.12, 1.2, 'out3'], [.42, -.4], [.5, .9, 'out'], [.76, -.5], [.84, .7, 'out'], [split + .14, -.9, 'out3'], [1.5, .6], [1.9, -.3], [2.5, .7], [down, -.3], [4.6, -.3], [4.72, 0]], nod: [[0, 0], [.12, -1.3, 'out3'], [.7, .8], [split, 1.3], [split + .14, -1.4, 'out3'], [1.5, 1], [2.1, -.6], [2.6, 1.2], [down, 1.4], [4.6, 1.4], [4.72, 0]], puff: [[0, 0], [.12, -1.2], [.42, 1.4, 'out'], [.7, -.4], [.8, 1.8, 'out'], [split, -1.2], [split + .14, 2, 'out3'], [1.5, -1], [3.5, -1.2], [3.8, .4], [4.1, -.8], [4.6, -.8], [4.72, 0]],
    // 裂開的項圈越抖越厲害，核心衝出去的那一刻整個不見
    'collar.r': [[0, 0], [.42, 0], [.46, 4, 'lin'], [.52, -4, 'lin'], [.6, 2, 'lin'], [.8, 0], [.84, 6, 'lin'], [.9, -6, 'lin'], [.96, 6, 'lin'], [split, -4, 'lin']], 'collar.s': [[0, 1], [split - .01, 1.06, 'in'], [split, 0, 'lin']],
    'neck.r': [[0, 0], [.2, 6, 'out'], [.7, -4], [split, -6], [split + .16, 10, 'out3'], [1.3, -4], [last - .06, -8], [last + .22, 9, 'out'], [2.12, 8], [sob - .1, 2, 'in'], [2.62, -7]], 'head.r': [[0, 0], [.05, -5], [.18, 16, 'out'], [.44, 2], [.52, 9, 'out'], [.76, -5], [.86, 8, 'out'], [split, -8], [split + .18, 20, 'out3'], [1.32, -4], [last - .06, -12], [last + .24, 17, 'out'], [2.02, 13], [2.1, 16], [sob - .1, 4, 'in'], [2.62, -8]], 'jaw.r': [[0, 0], [.12, -14, 'out'], [.4, -3], [.52, -12, 'out'], [split, 6], [split + .16, -16, 'out3'], [1.32, 2], [last, 3], [last + .2, -19, 'out'], [2.02, -14], [2.1, -18], [2.26, 4, 'in']], 'chest.r': [[0, 0], [.18, 7, 'out'], [.6, -3], [split + .16, 9, 'out3'], [1.4, -4], [1.7, 0], [last + .24, 9, 'out'], [2.12, 8], [sob, 0]],
    glow: [[0, 0], [.05, 1.4, 'out'], [.3, .2], [.42, 1.6, 'in'], [.62, .4], [.84, 2, 'in'], [split - .02, 2.6, 'in'], [split + .12, -.4, 'out'], [1.4, -.75], [1.56, -.3], [1.7, -.85], [2.2, -1], [end, -1]],
    'orbit-sun.s': [[0, 1], [split, 1.02], [2.1, 0, 'in']], 'orbit-moon.s': [[0, 1], [split + .1, 1.02], [2.3, 0, 'in']], 'orbit-sun.r': [[0, 0], [2.1, 40, 'in']], 'orbit-moon.r': [[0, 0], [2.3, -40, 'in']],
    tide: [[0, 1], [split, 1], [2.6, 0]], shed: [[0, 0], [split, 0], [4, 5, 'lin'], [end, 9, 'lin']],
    flare: [[0, .8], [.04, .8], [.13, 0, 'out'], [split - .04, 0], [split, .9, 'in'], [split + .05, .9], [split + .18, 0, 'out'], [wash - .2, 0], [wash - .05, 1, 'in'], [wash + .1, 1], [wash + .5, 0, 'io']], calm: [[0, 0], [wash - .03, 0], [wash + .06, 1, 'lin'], [end, 1]],
  }, {
    'head.r': [[2.92, -6], [down, -13, 'in'], [down + .16, -7, 'out'], [3.7, -11], [4.6, -11], [4.72, 0]], 'neck.r': [[2.92, -6], [down, -12, 'in'], [3.9, -11], [4.6, -11], [4.72, 0]], 'jaw.r': [[down, 6], [3.6, -3], [4, 4], [4.6, 4], [4.72, 0]], 'chest.r': [[down, -8, 'in'], [4.6, -8], [4.72, 0]],
    'head.y': [[0, 0], [wash + .3, 10], [5.6, 14], [6.35, -12], [7.4, -14], [end, 0]], 'head.x': [[0, 0], [wash + .3, 4], [5.6, 4], [6.35, -9], [end, 0]],
  },
  // 閉著眼睛趴下去，過了好一會才睜開
  eyes([[0, 1], [.9, .6], [split, 1.2], [1.4, .4], [last - .1, .5], [2.6, .5], [down, .15], [wash + .3, .02], [5.3, .02], [5.74, .62, 'out'], [6.05, .55], [6.4, 1, 'out'], [end, 1]]),
  tail([[0, 0, 0], [.16, 1, 1, 'out'], [.48, -.4, -.4], [.6, .6, .6, 'out'], [split, -.8, -.6], [split + .18, 1.6, 1.4, 'out3'], [1.5, -.6, -.6], [2, .3, .2], [2.6, -.9, -.6], [down + .1, -1.9, -.8, 'in'], [4, -1.8, -.7], [4.5, 0, 0]], .06), mane([[0, 0], [.14, 1.6, 'out'], [.5, -.3], [.86, 1.2, 'out'], [split + .16, 2.4, 'out3'], [1.5, -.6], [2.6, -.8], [down, -1.3, 'in'], [4.6, -1.3], [4.72, 0]]),
  walk('near-front', [[.02, .4, -10, 80], [split, 1.44, 50, 130], [1.94, 2.12, 20, 36], [2.72, down - .02, -30, 60]], end), walk('far-front', [[.02, .38, 20, 84], [split + .02, 1.42, 60, 120], [2.5, 2.7, 30, 40], [2.76, down, -20, 56]], end), walk('near-hind', [[split + .06, 1.4, 50, 34], [2.52, 2.74, 20, 34]], end), walk('far-hind', [[split + .08, 1.38, 40, 34]], end)],
  blink: [7.6],
  moments: [[split, 'launch'], [down + .02, 'land'], [5.01, 'recover']],
  holds: [[.02, .1, .05], [split + .01, .14, .05], [down + .03, .07, .08]],
  effects: [
    ...([[.42, .75], [.84, 1.05]] as const).flatMap(([from, size], i): EffectSpec[] => [{ art: 'rays', layer: 'front', on: 'core', at: [0, 0], from, seconds: .34, light: true, flash: true, keys: { s: [[0, .3 * size], [.08, 1.1 * size, 'out3'], [.34, 1.3 * size]], r: [[0, i * 40], [.34, i * 40 + 14]], a: [[0, 1], [.14, .9], [.34, 0]] } }, ...rubble(from, [340, 620], 3 + i * 2, { speed: 800, size: .3, toward: i ? 20 : -20, spread: 60, seed: 101 + i, seconds: .7 })]),
    flare(split, [360, 610], 2.6, { layer: 'back', seconds: .6 }), ...impact(split, [360, 600], 1.3, { layer: 'back' }), blast(split + .01, [380, 580], 1.7, { layer: 'back', seconds: .7 }), ring(split + .02, 640, 1.4), ...rubble(split + .01, [360, 600], 7, { speed: 1400, size: .36, spread: 74, seed: 121, seconds: 1, wide: 90 }), ...embers(split + .02, [640, 500], 16, { layer: 'back', wide: 560, high: 200, rise: -560, seconds: 1.2, size: .55, seed: 122, gap: .03 }),
    ...halves.map(chunk),
    // 嚎到一半就斷掉的聲音：只有一圈小小的，還沒推開就散了
    { art: 'shock', layer: 'front', on: 'mouth', at: [-40, -30], from: last + .16, seconds: .5, light: true, keys: { s: [[0, .2], [.5, .9, 'out']], cut: [[0, 0], [.1, .1], [.5, 1, 'lin']], a: [[0, .8]] } },
    ring(down, 640, .9), crack(down, 620, 1.6, 1.2, 1000), ...settle(down + .01, 1.2), mist(down + .02, [320, 960], 1, { seconds: 1.1, drift: -90, layer: 'front' }), mist(down + .05, [1100, 950], 1, { seconds: 1.1, drift: 90 }), ...rubble(down + .01, [640, 960], 4, { layer: 'back', speed: 800, size: .36, spread: 76, seed: 131, seconds: .7, wide: 500 }),
    // 黑焰從身上一點一點飄走
    ...embers(down + .3, [700, 760], 12, { layer: 'back', wide: 480, high: 100, wind: 60, rise: -260, seconds: 1.5, size: .36, seed: 135, gap: .1 }),
    // 核心，停在頭上時光芒慢慢轉
    { art: 'rays', layer: 'front', at: [340, 600], from: split + .01, seconds: live, light: true, keys: { ...core, s: [[0, .2], [.3, 1, 'out'], [3.4, .85], [3.64, 1.6, 'out'], [4.2, 1], [live - .6, .9], [live, .3, 'in']], r: [[0, 0], [live, 240, 'lin']], a: [[0, .5], [.3, .75], [live - .3, .65], [live, 0]] } },
    { art: 'core', id: 'core', layer: 'front', at: [340, 600], from: split + .01, seconds: live, light: true, keys: { ...core, s: [[0, .2], [.18, .74, 'out3'], [.5, .56], [3.4, .56], [3.62, .7, 'out'], [4.2, .56], [live - .6, .56], [live, .16, 'in']], r: [[0, -50], [.55, 10, 'out'], [1.6, -5], [3, 5], [4.4, -4], [live - .6, 4], [live, -40, 'in']], white: [[0, 1], [.16, 0], [3.4, 0], [3.62, .8], [4.1, 0], [live - .5, 0], [live, 1]] } },
    // 核心放出柔光，把失控的力量洗掉
    { art: 'shock', layer: 'front', at: [370, 180], from: wash - .3, seconds: .9, light: true, keys: { s: [[0, .4], [.9, 6, 'out']], spin: [[0, 0], [.9, 40]], cut: [[0, 0], [.3, 0], [.9, 1, 'lin']] } }, ring(wash - .06, 660, 1.1, { seconds: .8, extra: true }), ...embers(wash + .1, [660, 700], 12, { wide: 640, high: 200, wind: -20, rise: -120, seconds: 2, size: .26, seed: 141, gap: .08 }),
  ],
});
