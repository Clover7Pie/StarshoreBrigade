import type { BossAction } from '../../types';
import { bite, chain, coil, crack, crawl, drift, dust, flare, home, impact, look, pose, puff, ripple, slash, splat, spout, still, strand, target } from '../silk';

const near = .86, hit = 1.98, end = 3.8;
const body = { 'body.x': [[0, 0]], 'body.y': [[0, 0]], 'body.r': [[0, 0]], 'body.sy': [[0, 1]], puff: [[0, 0]], turn: [[0, 0]], nod: [[0, 0]], glow: [[0, 0]] } as const;
// 命運纏繞：魔眼鎖定隊伍，八隻腳快步爬上前；身體一左一右地搖，一圈接一圈的絲從隊伍腳邊捲上來，最後整隻往後一扯，三圈絲同時收緊。
export default {
  name: '命運纏繞', seconds: end, next: 'idle',
  keys: chain(still(body), {
    'body.x': [[.2, 16], [.5, -90], [near, -172, 'out'], [1.16, -196], [1.44, -150], [1.7, -196], [1.86, -204], [hit + .04, -140, 'in3'], [2.4, -146], [2.76, -118], [3.24, 0, 'out']], 'body.y': [[.2, 22], [.36, 4], [.5, 14], [.68, 2], [near, 16], [1.16, 28], [1.44, 14], [1.7, 34], [1.86, 40], [hit, -10, 'in'], [hit + .14, 30, 'out'], [2.5, 18], [2.76, 16], [3.2, 14], [3.5, 0]],
    'body.r': [[.2, -1], [near, .6], [1.16, -2.6], [1.44, 2.4], [1.7, -2.6], [1.86, -3.2], [hit + .06, 5, 'in3'], [2.4, 2.4], [3, 0]], 'body.sy': [[near, .985], [1.86, .955], [hit + .04, 1.03, 'in'], [hit + .16, .98, 'out'], [3, 1]],
    puff: [[near, .4], [1.86, 1.6], [hit + .02, -1.2, 'in'], [2.6, .2]], turn: [[near, -.4], [1.16, .9], [1.44, -.9], [1.7, .9], [1.86, 1], [hit + .04, -1, 'in'], [2.7, 0]], nod: [[near, .6], [1.86, 1.2], [hit + .04, -1, 'in'], [2.7, 0]], glow: [[.3, 1.1, 'out'], [near, .5], [1.86, 1.8, 'in'], [hit, 2], [2.5, .4]],
  }, home(end, body), pose([[0, 0, 0, 0], [.2, 3, 4, 2], [.6, -2, -2, 4], [near, -2, -3, 2], [1.16, -5, -7, 8], [1.44, 3, 5, 2], [1.7, -5, -7, 9], [1.86, -7, -8, 11], [hit + .06, 8, 9, -5, 'in3'], [2.4, 4, 5, 1], [3, 0, 0, 0], [end, 0, 0, 0]]),
  bite([[0, 0], [near, 6], [1.16, -6], [1.44, 10], [1.86, -8], [hit + .02, 20, 'out'], [2.6, 4], [end, 0]]), look([[0, 0], [.16, -90, 'out3'], [2.5, -86], [3, 0, 'io'], [end, 0]]), crawl([[.22, .58, -110, 62], [.56, .92, -172, 58], [2.62, 2.96, -80, 56], [2.92, 3.26, 0, 54]], end), drift(end)),
  blink: [.06],
  moments: [[near + .1, 'launch'], [hit, 'hit'], [2.6, 'recover']],
  holds: [[hit + .003, .14, .05]],
  effects: [
    flare(.18, [0, 0], 1, { on: 'core' }), dust(.6, 60, -1, .7, 988), dust(.9, -60, -1, .8, 988),
    // 腳邊、腰、頭頂，一圈一圈往上捲
    ...coil(near + .1, [target, 900], 1.6, hit, { rise: -30 }), ...coil(near + .42, [target, 700], 1.4, hit, { rise: 10, turn: -1 }), ...coil(near + .72, [target, 520], 1.22, hit, { rise: 40 }),
    strand(near + .12, [-60, 760], [target + 60, 900], .7, { seconds: hit - near - .1 }), strand(near + .44, [-40, 640], [target + 80, 700], .6, { seconds: hit - near - .42 }), strand(near + .74, [-30, 560], [target + 90, 520], .6, { seconds: hit - near - .72, extra: true }),
    slash(hit, [target, 700], 1.7, { tilt: -6 }), slash(hit + .06, [target, 640], 1.5, { tilt: 8, flip: true }), splat(hit + .02, [target, 690], 1.7, { layer: 'back' }), ...impact(hit, [target, 690], 1.6), ripple(hit, target, 1.15), crack(hit, target, 1.4, 1.4, 996),
    spout(hit + .05, target - 260, 1, { tilt: -10 }), spout(hit + .09, target + 260, .95, { tilt: 10, flip: true }), splat(hit + .16, [target - 260, 520], .7, { turn: 40, extra: true }), splat(hit + .22, [target + 230, 480], .65, { turn: -20, extra: true }),
    puff(hit + .1, [target - 140, 860], 1.1, { drift: -140, layer: 'front' }), puff(hit + .16, [target + 180, 880], 1, { drift: 130 }), dust(hit, target - 160, -1, 1.3, 992), dust(hit + .02, target + 200, 1, 1.2, 992),
  ],
} satisfies BossAction;
