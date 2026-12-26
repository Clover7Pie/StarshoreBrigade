import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));
const near = (n: number, tip: readonly [number, number]) => ({ upper: `near-${n}-upper`, lower: `near-${n}-lower`, tip, shade: .85 }), far = (n: number, tip: readonly [number, number]) => ({ upper: `far-${n}-upper`, lower: `far-${n}-lower`, tip, shade: .6 });
const legs = [1, 2, 3, 4].flatMap(n => [`near-${n}-upper`, `near-${n}-lower`]);

/** 金沙帝蠍。座標是定稿圖（1536×1024）的像素。頭在左邊，尾巴從右邊拱過背、毒囊懸在左上方；只有桃紅的寶石、眼睛和刻紋會發光。 */
export default {
  id: 'sand', name: '金沙帝蠍', height: 3.72, actions,
  shine: { tint: '#ff3d92', rose: true },
  rig: {
    ground: 903, middle: 800, tall: 807,
    room: { side: 1420, up: 1560, down: 210 },
    body: { part: 'body', center: [980, 590], radius: [400, 170], shift: [24, 12] },
    // 正數靠近鏡頭。遠側的腳、遠側的螯和尾巴在身體後面，轉身時往反方向移
    depth: {
      head: .5, 'near-shoulder': 1, 'far-upper': -.6, 'tail-1': -.15, 'float-a': 0, 'gust-a': 0, 'gust-b': 0,
      'near-1-upper': .9, 'near-2-upper': .85, 'near-3-upper': .78, 'near-4-upper': .65, 'far-1-upper': -.35, 'far-2-upper': -.4, 'far-3-upper': -.45, 'far-4-upper': -.5,
    },
    limbs: {
      'near-1': near(1, [727, 903]), 'near-2': near(2, [970, 903]), 'near-3': near(3, [1261, 900]), 'near-4': near(4, [1468, 891]),
      'far-1': far(1, [663, 868]), 'far-2': far(2, [849, 868]), 'far-3': far(3, [1098, 868]), 'far-4': far(4, [1343, 868]),
    },
    lags: {
      'tail-2': { mass: [1290, 330], hz: 1.9, damp: .3, gain: .1, most: 3 }, 'tail-3': { mass: [1080, 220], hz: 2.1, damp: .28, gain: .1, most: 3 }, 'tail-4': { mass: [840, 180], hz: 2.3, damp: .26, gain: .12, most: 3 }, 'tail-5': { mass: [600, 185], hz: 2.6, damp: .25, gain: .14, most: 4 }, sting: { mass: [390, 260], hz: 3, damp: .22, gain: .22, most: 6 },
      'near-lower': { mass: [250, 820], hz: 4, damp: .28, gain: .3, most: 5 }, 'far-lower': { mass: [200, 615], hz: 4.2, damp: .28, gain: .3, most: 5 }, 'fang-a': { mass: [540, 695], hz: 5, damp: .25, gain: .35, most: 7 }, 'fang-b': { mass: [612, 700], hz: 4.8, damp: .25, gain: .35, most: 7 },
    },
    casts: [
      { parts: legs, by: [8, 10], power: .3 },
      { parts: ['head', 'fang-b'], by: [16, 12], power: .32 },
      { parts: ['near-shoulder', 'near-fore', 'near-claw', 'near-lower'], by: [10, 14], power: .34 },
    ],
    eyes: ['eye-far', 'eye-near'],
    // 平靜圖上會動的：身體和頭、整條尾巴、近側的螯。腳不動
    calm: [{ on: 'body', at: [900, 540], radius: [480, 170] }, { on: 'sting', at: [420, 230], radius: [560, 260] }, { on: 'near-claw', at: [250, 760], radius: [330, 130] }],
    marks: {
      clash: { on: 'near-claw', at: [70, 780] }, face: { on: 'head', at: [600, 640] }, core: { on: 'body', at: [850, 502] }, back: { on: 'body', at: [980, 430] }, mouth: { on: 'head', at: [575, 700] },
      sting: { on: 'needle-b', at: [257, 452] }, gem: { on: 'sting', at: [388, 212] }, 'far-claw': { on: 'far-claw', at: [70, 565] },
    },
  },
} satisfies BossDef;
