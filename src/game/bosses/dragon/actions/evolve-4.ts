import type { BossAction, EffectSpec } from '../../types';
import { burst, chain, crack, gather, home, howl, puff, ripple, spout, walk, waves, wings, within } from '../moon';

const at = 2.24, end = 4.6, roar = howl(at, 3.5, 1.24);
const quake = (from: number, to: number, value: number, by: number) => Array.from({ length: Math.floor((to - from) / .08) }, (_, i) => [from + i * .08, value + (i % 2 ? by : -by), 'lin'] as const);
/** 蝕火往牠身上纏。 */
const creep = (from: number, x: number, flip?: true): EffectSpec => ({ art: 'flame', layer: 'back', at: [x, 1000], from, seconds: .9, ...flip ? { flip } : {}, keys: { x: [[0, 0], [.9, flip ? -300 : 300, 'in']], y: [[0, 0], [.9, -160, 'in']], s: [[0, .2], [.2, .9, 'out'], [.9, .5]], cut: [[0, 0], [.55, 0], [.9, 1, 'lin']] } });
// 最後一次換階「月蝕」：牠抬頭望著月亮，想再擋一次；黑紅的光從腳邊爬上來，月冠的光一下一下閃、越來越弱，頭慢慢垂下去。全黑的一瞬間，牠猛然仰頭，整隻炸成黑心紅邊的樣子。
export default {
  name: '換階月蝕', seconds: end, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [.7, 14], [1.1, 22], ...quake(1.2, 2.1, 24, 5), [at, 26]], 'body.y': [[0, 0], [.6, -18], [1.1, 14], [1.6, 52], [2, 78], [at, 84]], 'body.r': [[0, 0], [.6, 4], [1.1, 1], [1.6, -1.4], [at, -3]], 'body.sy': [[0, 1], [.6, 1.02], [1.6, .97], [at, .94]], 'body.sx': [[0, 1], [at, 1.018]],
    puff: [[0, 0], [.6, 1.4], [1.1, -.4], [1.5, .8], [at, -1.6]], turn: [[0, 0], [.6, -.4], [at, .9]], nod: [[0, 0], [.6, -1.4], [1.2, .2], [at, 1.8]], 'neck.r': [[0, 0], [.6, 15], [.95, 16], [1.3, 4], [1.46, 9], [1.9, -10], [at, -17]], 'head.r': [[0, 0], [.6, 16], [.95, 17], [1.3, 2], [1.46, 8], [1.9, -10], [at, -16]], 'jaw.r': [[0, 2], [.6, 6], [1.1, -4], [1.3, -10], [1.5, 2], [at, 10]], 'tail-1.r': [[0, 0], [.6, -6], [1.5, 8], [at, 13]], 'tail-2.r': [[0, 0], [.7, -9], [1.6, 12], [at, 18]],
    // 月冠一下一下地閃，每次都更弱
    glow: [[0, 0], [.6, 1.7], [.95, 1.5], [1.06, -.8, 'in'], [1.2, 1, 'out'], [1.34, -1.2, 'in'], [1.5, .5, 'out'], [1.66, -1.6, 'in'], [1.82, -.2, 'out'], [1.98, -2, 'in'], [at - .04, -2.1], [at, 2.4, 'in']], 'eye.sy': [[0, 1], [.6, 1.1], [1.3, .7], [1.9, .16], [at - .02, .1], [at + .1, 1.3, 'out'], [end, 1]], flare: [[0, 0], [at - .03, 0], [at, 1, 'in'], [at + .06, 1], [at + .2, 0, 'out']],
    'halo.s': [[0, 1], [at, .7], [at + .3, 1.2, 'out3'], [3.5, 1.06], [end, 1]], 'halo.r': [[0, 0], [at, 70], [at + .5, -20, 'out'], [end, 0]], 'halo.y': [[0, 0], [1.2, 0], [at, 60], [at + .24, -30, 'out3'], [end, 0]], 'float-a.r': [[0, 0], [at, -20], [end, 0]], 'float-b.r': [[0, 0], [at, 22], [at + .4, -14, 'out'], [end, 0]], 'float-c.r': [[0, 0], [at, 18], [end, 0]],
  }, roar, home(4.24, roar, { 'body.x': -.2, 'body.y': -.12, 'body.r': -.1, 'head.r': .14, 'jaw.r': .1, 'tail-2.r': .18, glow: .2 }), wings([[0, 0, .06], [.6, .7, .05], [.95, .8, 0], [1.4, .1, .4], [2, -.6, .9], [at, -.7, 1.05], [at + .16, 1.45, 0, 'out3'], [3.5, 1.1, 0], [end, 0, .06]]), walk('near-front', [[1.02, 1.28, 20, 40], [at + .01, at + .36, 0, 110]], end), walk('far-front', [[1.3, 1.54, 16, 34], [at + .02, at + .34, 0, 104]], end)),
  moments: [[at, 'launch'], [3.5, 'recover']],
  holds: [[at - .06, .12, .1], [at + .03, .14, .05]],
  morph: [at + .01, .34],
  effects: within(end, [
    { art: 'rays', layer: 'back', on: 'crown', at: [0, 0], from: .5, seconds: .7, light: true, keys: { s: [[0, .3], [.3, 1.3, 'out'], [.7, .5]], r: [[0, 0], [.7, 24]], a: [[0, 0], [.2, .9], [.7, 0]] } },
    creep(1, 120), creep(1.14, 1320, true), creep(1.28, 420), creep(1.4, 1040, true), ...gather(1.5, 'crown', 9, { far: 480, gap: .06, seconds: .4, size: .28, art: 'flame' }), crack(1.2, 700, 2.4, 1, 998), puff(1.7, [300, 940], .7, { extra: true }),
    ...burst(at, 1.6, true), ...waves(at + .14, 7, { on: 'crown', gap: .13, size: 1.4, red: true }), ripple(at + .14, 760, 1.4, { extra: true }), spout('spire-red', at + .05, 20, 1.35, { tilt: -10, seconds: 1.5 }), spout('spire-red', at + .09, 1540, 1.4, { tilt: 10, flip: true, seconds: 1.5 }), spout('burst-red', at + .08, 270, 1, { tilt: -5, seconds: 1.4 }), spout('burst-red', at + .13, 1290, 1.05, { tilt: 6, flip: true, seconds: 1.4 }), spout('burst-red', at + .2, 700, .7, { layer: 'front', y: 1018, extra: true }),
  ]),
} satisfies BossAction;
