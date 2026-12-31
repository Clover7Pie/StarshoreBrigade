import { air, blast, chain, dart, feathers, flap, flare, gust, legs, pick, splash, tail, target, wings } from '../thunder';

const load = .56, fling = .8, hit = 1;
/** 五支羽箭：從翅膀的哪裡射出、釘在隊伍的哪裡。 */
const shots = [[1180, 230, target - 210, 940], [1010, 330, target + 40, 900], [1280, 420, target + 220, 960], [900, 460, target - 80, 860], [1120, 560, target + 330, 930]] as const;
// 雷羽：兩隻翅膀舉到最高、羽尖一支支亮起來，猛然往前一拍，五支帶電的羽箭射進隊伍。
export default air({
  name: '雷羽', seconds: 2.2, next: 'idle',
  keys: chain({
    'body.x': [[0, 0], [load, 58, 'out'], [fling, -76, 'in3'], [hit, -88, 'out'], [1.5, -30], [2.2, 0]], 'body.y': [[0, 0], [load, -44, 'out'], [fling, 24, 'in3'], [hit, 14, 'out'], [1.5, -18], [2.2, 0]], 'body.r': [[0, 0], [load, 9, 'out'], [fling, -9, 'in3'], [hit, -7, 'out'], [1.6, 1], [2.2, 0]],
    turn: [[0, 0], [load, .8], [fling, -1, 'in3'], [1.6, 0], [2.2, 0]], puff: [[0, 0], [load, 1.6], [fling, -.8, 'in'], [2.2, 0]], 'head.r': [[0, 0], [load, -7], [fling, 6, 'in3'], [1.5, -2], [2.2, 0]], 'head.x': [[0, 0], [load, 10], [fling, -22, 'in3'], [2.2, 0]], 'jaw.r': [[0, 4], [load, 14], [fling, -14, 'in'], [1.3, -8], [2.2, 4]], 'crest.r': [[0, 0], [load, 8], [fling, -14, 'in'], [2.2, 0]],
    glow: [[0, 0], [load, 1.7, 'in'], [fling + .04, 2], [1.3, .3], [2.2, 0]], 'eye.sy': [[0, 1], [load, .6], [fling, 1.2], [1.4, 1], [2.2, 1]],
  }, wings([[0, .4], [load, 1.35, 1, 'out'], [fling - .1, 1.2, 1], [fling + .06, -1.05, 1.1, 'in3'], [1.24, -.7, .4], [1.5, .6, -.4], ...flap(1.5, 2.2, 1, .9)]), legs([[0, 0], [load, -.7, -.4], [fling, .7, .8, 'in3'], [1.4, .2], [2.2, 0]]), tail([[0, 0], [load, -.7, .8], [fling, .9, -.4, 'in3'], [1.5, -.1, .2], [2.2, 0]])),
  moments: [[fling, 'launch'], [hit, 'hit'], [1.5, 'recover']],
  holds: [[hit + .004, .07, .08]],
  effects: [
    ...[[90, 0, .5], [-60, 90, .5], [120, 150, .55], [-120, 200, .45], [20, 260, .5]].map(([x, y, s], i) => blast(.2 + i * .07, [1240 + x!, 170 + y!], s!, { layer: 'front', ...i % 2 ? { extra: true as const } : {} })),
    flare(fling - .02, [1160, 380], 1.3), gust(fling, [420, 560], [-620, 160], .85, { tilt: -10 }), ...feathers(fling, [860, 480], 5, { speed: 820, toward: -50, spread: 50, seed: 17, size: .5 }),
    ...shots.map(([x, y, tx, ty], i) => dart(fling - .02 + i * .025, [x, y], [tx, ty], .8 + pick(i, 0, .16), { seconds: hit - fling + .02 })),
    ...shots.flatMap(([, , x, y], i) => [splash(hit + i * .025, x, .5 + pick(i + 9, 0, .16), { y: y + 24, ...i > 2 ? { extra: true as const } : {} }), blast(hit + i * .025, [x, y - 40], .42 + pick(i + 5, 0, .12), i > 2 ? { extra: true } : {})]), flare(hit, [target + 60, 880], 1.2),
  ],
});
