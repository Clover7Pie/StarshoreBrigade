import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/** 潮甲巨蟹。座標是定稿圖（1536×1024）的像素。加動作就在 `actions/` 新增檔案，檔名是代號。 */
export default {
  id: 'crab', name: '潮甲巨蟹', height: 6.48, actions,
  rig: {
    ground: 944, middle: 800, tall: 876,
    room: { side: 1110, up: 1350, down: 184 },
    body: { part: 'body', center: [905, 470], radius: [450, 230], shift: [34, 22] },
    // 正數靠近鏡頭。遠側的腳和小鉗在身體後面，轉身時往反方向移
    depth: {
      shoulder: 1.05, 'near-1-upper': .95, 'near-2-upper': .85, 'near-3-upper': .72, 'near-4-upper': .55,
      'far-1-upper': -.35, 'far-2-upper': -.4, 'far-3-upper': -.45, 'far-4-upper': -.5, 'small-shoulder': -.7,
      'spire-a': -.35, 'spire-b': .1, 'spire-c': -.3, 'coral-a': -.45, 'coral-b': -.4, 'barnacle-a': .42, 'barnacle-b': .6,
    },
    limbs: {
      'near-1': { upper: 'near-1-upper', lower: 'near-1-lower', tip: [939, 942], shade: 1.05 }, 'near-2': { upper: 'near-2-upper', lower: 'near-2-lower', tip: [1156, 941], shade: 1.05 },
      'near-3': { upper: 'near-3-upper', lower: 'near-3-lower', tip: [1313, 926], shade: 1 }, 'near-4': { upper: 'near-4-upper', lower: 'near-4-lower', tip: [1427, 909], shade: .95 },
      'far-1': { upper: 'far-1-upper', lower: 'far-1-lower', tip: [536, 896], shade: .75 }, 'far-2': { upper: 'far-2-upper', lower: 'far-2-lower', tip: [670, 900], shade: .75 },
      'far-3': { upper: 'far-3-upper', lower: 'far-3-lower', tip: [797, 906], shade: .75 }, 'far-4': { upper: 'far-4-upper', lower: 'far-4-lower', tip: [898, 895], shade: .75 },
    },
    lags: {
      'spire-a': { mass: [650, 270], hz: 3.4, damp: .22, gain: .32, most: 4 }, 'spire-b': { mass: [890, 200], hz: 2.8, damp: .2, gain: .3, most: 3 }, 'spire-c': { mass: [1130, 190], hz: 2.3, damp: .18, gain: .3, most: 3 },
      'coral-a': { mass: [757, 170], hz: 3.1, damp: .12, gain: .75, most: 13 }, 'coral-b': { mass: [1290, 310], hz: 3.4, damp: .12, gain: .75, most: 13 },
      'big-lower': { mass: [280, 690], hz: 3.6, damp: .3, gain: .4, most: 6 }, 'small-upper': { mass: [250, 225], hz: 4.2, damp: .25, gain: .3, most: 6 }, 'small-lower': { mass: [260, 325], hz: 4, damp: .25, gain: .35, most: 7 },
    },
    casts: [
      { parts: ['near-1-upper', 'near-1-lower', 'near-2-upper', 'near-2-lower', 'near-3-upper', 'near-3-lower', 'near-4-upper', 'near-4-lower'], by: [-10, 12], power: .34 },
      { parts: ['shoulder', 'big-upper-arm', 'big-fore', 'big-lower', 'big-claw'], by: [14, 20], power: .42 },
    ],
    eyes: ['eye-far', 'eye-near'],
    // 平靜圖上會動的三塊：殼、小鉗、大鉗。範圍到腳的上半截為止，腳尖不動
    calm: [
      { on: 'body', at: [900, 330], radius: [760, 520] }, { on: 'small-palm', at: [290, 495], radius: [240, 200] }, { on: 'big-claw', at: [330, 740], radius: [380, 250] },
    ],
    marks: {
      clash: { on: 'big-claw', at: [150, 520] }, face: { on: 'body', at: [640, 500] }, core: { on: 'body', at: [905, 345] }, back: { on: 'body', at: [920, 250] },
      'big-claw': { on: 'big-claw', at: [330, 520] }, 'small-claw': { on: 'small-palm', at: [250, 280] },
    },
  },
} satisfies BossDef;
