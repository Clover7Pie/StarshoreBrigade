import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));
/** 尾巴比身體晚一點才跟上：上面的長、甩得慢，下面的短、停得快。 */
const tails = Object.fromEntries(([[1, 1130, 330, 1.7], [2, 1300, 440, 1.6], [3, 1360, 520, 1.55], [4, 1330, 620, 1.65], [5, 1220, 720, 1.8], [6, 1240, 380, 1.5], [7, 1370, 470, 1.45], [8, 1380, 590, 1.5], [9, 1320, 690, 1.6]] as const).map(([n, x, y, hz]) => [`tail-${n}`, { mass: [x, y], hz, damp: .2, gain: .34, most: 8 }] as const));

/** 霜鏡九尾狐。座標是定稿圖（1536×1024）的像素。頭在左邊，九條尾巴分五條亮的、四條暗的；肩上和腿上的冰、眼睛會發光。 */
export default {
  id: 'frost', name: '霜鏡九尾狐', height: 3.35, actions,
  shine: { tint: '#5fe4ff', ice: true },
  rig: {
    ground: 904, middle: 740, tall: 658,
    room: { side: 1400, up: 1250, down: 200 },
    body: { part: 'body', center: [690, 540], radius: [400, 190], shift: [18, 9] },
    // 正數靠近鏡頭。遠側的腳和尾巴在身體後面，轉身時往反方向移
    depth: { 'near-front-upper': .9, 'near-hind-upper': .85, 'far-front-upper': -.45, 'far-hind-upper': -.5, head: .35, plate: .95, 'tail-1': -.3, 'tail-2': -.3, 'tail-3': -.3, 'tail-4': -.3, 'tail-5': -.3, 'tail-6': -.45, 'tail-7': -.45, 'tail-8': -.45, 'tail-9': -.45, 'float-a': 0, 'float-b': 0, 'gust-a': 0, 'gust-b': 0 },
    stout: .74,
    limbs: {
      'near-front': { upper: 'near-front-upper', lower: 'near-front-lower', tip: [440, 904], shade: 1.6 }, 'near-hind': { upper: 'near-hind-upper', lower: 'near-hind-lower', tip: [994, 904], shade: 1.6 },
      'far-front': { upper: 'far-front-upper', lower: 'far-front-lower', tip: [182, 894], shade: 1.4 }, 'far-hind': { upper: 'far-hind-upper', lower: 'far-hind-lower', tip: [664, 880], shade: 1.2 },
    },
    lags: {
      ...tails, jaw: { mass: [170, 690], hz: 3.4, damp: .3, gain: .25, most: 4 }, head: { mass: [170, 600], hz: 2.8, damp: .3, gain: .12, most: 3 },
      'near-ear': { mass: [380, 310], hz: 4, damp: .2, gain: .5, most: 9 }, 'far-ear': { mass: [240, 320], hz: 4.3, damp: .2, gain: .5, most: 9 },
    },
    casts: [
      { parts: ['near-front-upper', 'near-front-lower', 'near-hind-upper', 'near-hind-lower'], by: [10, 10], power: .26 },
      { parts: ['head', 'jaw'], by: [14, 16], power: .3 },
    ],
    eyes: ['eye'],
    // 平靜圖上會動的：身體、頭、整把尾巴。腳不動
    calm: [{ on: 'body', at: [690, 500], radius: [420, 260] }, { on: 'head', at: [220, 520], radius: [270, 290] }, { on: 'tail-3', at: [1310, 510], radius: [340, 330] }],
    marks: {
      clash: { on: 'head', at: [60, 620] }, face: { on: 'head', at: [200, 570] }, core: { on: 'plate', at: [522, 500] }, back: { on: 'body', at: [700, 420] }, mouth: { on: 'head', at: [126, 660] }, tail: { on: 'body', at: [1180, 500] },
    },
  },
} satisfies BossDef;
