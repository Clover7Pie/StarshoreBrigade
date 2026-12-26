import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/** 蒼岩玄龜。座標是定稿圖（1536×1024）的像素。四條粗腿、一條會伸縮的脖子，背上四片岩甲可以一片一片打掉。 */
export default {
  id: 'stone', name: '蒼岩玄龜', height: 4.6, actions,
  shine: { tint: '#ffb030', warm: true },
  rig: {
    ground: 972, middle: 760, tall: 957,
    room: { side: 1190, up: 1220, down: 120 },
    body: { part: 'body', center: [905, 470], radius: [490, 250], shift: [18, 12] },
    // 正數靠近鏡頭。遠側的腳、山和尾巴在身體後面，轉身時往反方向移
    depth: {
      'near-front-upper': .9, 'near-hind-upper': .8, 'far-front-upper': -.45, 'far-hind-upper': -.5, neck: .3, belly: .5, tail: -.4,
      'peak-a': -.3, 'peak-b': -.4, 'peak-c': -.35,
    },
    stout: .97,
    limbs: {
      'near-front': { upper: 'near-front-upper', lower: 'near-front-lower', tip: [585, 970], shade: 2.3 }, 'near-hind': { upper: 'near-hind-upper', lower: 'near-hind-lower', tip: [1238, 966], shade: 2.3 },
      'far-front': { upper: 'far-front-upper', lower: 'far-front-lower', tip: [300, 944], shade: 1.7 }, 'far-hind': { upper: 'far-hind-upper', lower: 'far-hind-lower', tip: [922, 938], shade: 1.6 },
    },
    lags: {
      tail: { mass: [1420, 710], hz: 1.9, damp: .16, gain: .6, most: 9 }, jaw: { mass: [170, 760], hz: 3.4, damp: .3, gain: .35, most: 6 }, head: { mass: [170, 600], hz: 2.6, damp: .3, gain: .16, most: 4 },
      'peak-a': { mass: [630, 220], hz: 3.2, damp: .3, gain: .12, most: 1.6 }, 'peak-b': { mass: [970, 150], hz: 2.8, damp: .3, gain: .12, most: 1.6 }, 'peak-c': { mass: [1190, 230], hz: 3.2, damp: .3, gain: .12, most: 1.6 },
    },
    casts: [
      { parts: ['near-front-upper', 'near-front-lower', 'near-hind-upper', 'near-hind-lower'], by: [12, 10], power: .3 },
      { parts: ['head', 'jaw'], by: [16, 18], power: .36 },
    ],
    eyes: ['eye'],
    plates: ['slab-1', 'slab-2', 'slab-3', 'slab-4'],
    // 平靜圖上會動的兩塊：殼、頭。腳不動
    calm: [{ on: 'body', at: [900, 400], radius: [760, 480] }, { on: 'head', at: [190, 620], radius: [330, 260] }],
    marks: {
      clash: { on: 'head', at: [70, 600] }, face: { on: 'head', at: [190, 600] }, core: { on: 'body', at: [905, 440] }, back: { on: 'body', at: [920, 250] }, mouth: { on: 'head', at: [130, 690] },
    },
  },
} satisfies BossDef;
