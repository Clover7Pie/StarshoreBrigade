import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/** 巨鹿。座標是定稿圖（1536×1024）的像素。低著頭、把角對準隊伍的衝撞姿勢；角和肩上的石徽是翠玉色的光。 */
export default {
  id: 'forest', name: '巨鹿', height: 4.2, actions,
  shine: { tint: '#2fe08c' },
  rig: {
    ground: 985, middle: 760, tall: 810,
    room: { side: 1190, up: 1330, down: 130 },
    body: { part: 'body', center: [960, 580], radius: [390, 220], shift: [16, 10] },
    // 正數靠近鏡頭。遠側的腳、角和尾巴在身體後面，轉身時往反方向移
    depth: { 'near-front-upper': .9, 'near-hind-upper': .85, 'far-front-upper': -.45, 'far-hind-upper': -.5, neck: .35, tail: -.35, crest: .95 },
    // 蹄子永遠平貼地面，膝蓋彎得比玄龜多一點
    stout: .72,
    limbs: {
      'near-front': { upper: 'near-front-upper', lower: 'near-front-lower', tip: [632, 985], shade: 1.35 }, 'near-hind': { upper: 'near-hind-upper', lower: 'near-hind-lower', tip: [1330, 985], shade: 1.35 },
      'far-front': { upper: 'far-front-upper', lower: 'far-front-lower', tip: [362, 972], shade: 1.05 }, 'far-hind': { upper: 'far-hind-upper', lower: 'far-hind-lower', tip: [955, 968], shade: 1.05 },
    },
    lags: {
      tail: { mass: [1400, 560], hz: 2.6, damp: .14, gain: .7, most: 14 }, jaw: { mass: [250, 850], hz: 3.6, damp: .3, gain: .3, most: 5 }, head: { mass: [280, 720], hz: 2.8, damp: .3, gain: .14, most: 4 },
      'antler-near': { mass: [620, 360], hz: 3.4, damp: .3, gain: .1, most: 1.6 }, 'antler-far': { mass: [220, 420], hz: 3.1, damp: .3, gain: .12, most: 1.8 },
    },
    casts: [
      { parts: ['near-front-upper', 'near-front-lower', 'near-hind-upper', 'near-hind-lower'], by: [10, 10], power: .3 },
      { parts: ['head', 'jaw', 'antler-near'], by: [16, 16], power: .32 },
      { parts: ['crest'], by: [6, 8], power: .3 },
    ],
    eyes: ['eye'],
    // 平靜圖上會動的兩塊：身體、抬起來的頭和角。腳不動
    calm: [{ on: 'body', at: [960, 560], radius: [560, 330] }, { on: 'head', at: [420, 420], radius: [520, 420] }],
    marks: {
      clash: { on: 'head', at: [160, 640] }, face: { on: 'head', at: [250, 730] }, core: { on: 'crest', at: [805, 540] }, back: { on: 'body', at: [1000, 400] }, mouth: { on: 'head', at: [215, 830] },
    },
  },
} satisfies BossDef;
