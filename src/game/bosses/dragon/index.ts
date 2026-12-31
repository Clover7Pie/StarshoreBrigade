import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/**
 * 月冠白龍。座標是定稿圖（1536×1024）的像素，頭在左邊。四隻腳踩地，近側翅膀分兩節翅臂和四片翼膜，收放由 `moon.ts` 的 `wings` 一起算。
 * 白身體和月光的顏色太近，只有標成光源的月冠、眼睛、月輪和裂紋會亮；第四階整套換成蝕光。
 */
export default {
  id: 'dragon', name: '月冠白龍', height: 4.15, actions,
  shine: { tint: '#ffe7ae', lamp: true, tints: ['#ffe7ae', '#eef0dc', '#ffdf98', '#ff3a48'] },
  rig: {
    // 中線放在前半身，整隻就站得靠右一點，月亮才露得出來
    ground: 988, middle: 640, tall: 922,
    room: { side: 1540, up: 1980, down: 210 },
    body: { part: 'body', center: [700, 590], radius: [330, 170], shift: [16, 8] },
    // 正數靠近鏡頭。遠側的腳、翅膀和尾巴在身體後面，轉身時往反方向移
    depth: { 'near-front-upper': .9, 'near-hind-upper': .85, 'far-front-upper': -.45, 'far-hind-upper': -.5, neck: .3, 'arm-a': .75, 'far-arm': -.6, 'tail-1': -.25, halo: -.35, 'float-a': 0, 'float-b': 0, 'float-c': 0 },
    stout: .8,
    limbs: {
      'near-front': { upper: 'near-front-upper', lower: 'near-front-lower', tip: [490, 988], shade: 1.8 }, 'near-hind': { upper: 'near-hind-upper', lower: 'near-hind-lower', tip: [992, 988], shade: 1.8 },
      'far-front': { upper: 'far-front-upper', lower: 'far-front-lower', tip: [262, 920], shade: 1.4 }, 'far-hind': { upper: 'far-hind-upper', lower: 'far-hind-lower', tip: [738, 912], shade: 1.4 },
    },
    lags: {
      'tail-1': { mass: [1150, 700], hz: 1.7, damp: .24, gain: .2, most: 7 }, 'tail-2': { mass: [1400, 760], hz: 1.9, damp: .2, gain: .34, most: 10 },
      jaw: { mass: [100, 660], hz: 3.6, damp: .3, gain: .25, most: 4 }, head: { mass: [130, 520], hz: 2.9, damp: .3, gain: .1, most: 3 }, neck: { mass: [330, 510], hz: 2.4, damp: .34, gain: .08, most: 3 },
      'fan-a': { mass: [1330, 270], hz: 2.2, damp: .32, gain: .26, most: 8 }, 'fan-b': { mass: [1230, 370], hz: 2.4, damp: .32, gain: .22, most: 7 }, 'fan-c': { mass: [1100, 400], hz: 2.7, damp: .32, gain: .16, most: 5 }, 'far-fan': { mass: [880, 280], hz: 2.3, damp: .32, gain: .24, most: 8 },
      halo: { mass: [660, 40], hz: 1.1, damp: .24, gain: .12, most: 4 }, 'float-a': { mass: [30, 800], hz: .9, damp: .16, gain: .5, most: 14 }, 'float-b': { mass: [1560, 560], hz: .8, damp: .16, gain: .5, most: 14 }, 'float-c': { mass: [620, 260], hz: 1, damp: .16, gain: .5, most: 14 },
    },
    casts: [
      { parts: ['near-front-upper', 'near-front-lower', 'near-hind-upper', 'near-hind-lower'], by: [10, 10], power: .24 },
      { parts: ['head', 'jaw'], by: [14, 16], power: .28 },
      { parts: ['arm-a'], by: [8, 14], power: .22 },
    ],
    eyes: ['eye'],
    // 平靜圖上會動的：頭和脖子、身體、近側翅膀的外半。腳不動
    calm: [{ on: 'head', at: [170, 500], radius: [320, 260] }, { on: 'body', at: [700, 560], radius: [420, 230] }, { on: 'fan-a', at: [1300, 280], radius: [420, 280] }],
    marks: {
      clash: { on: 'head', at: [40, 600] }, face: { on: 'head', at: [150, 550] }, core: { on: 'crown', at: [130, 470] }, crown: { on: 'crown', at: [130, 420] }, back: { on: 'body', at: [700, 520] }, mouth: { on: 'head', at: [70, 620] },
      wrist: { on: 'arm-b', at: [930, 130] }, tip: { on: 'fan-a', at: [1480, 290] }, blade: { on: 'tail-3', at: [1480, 690] },
    },
  },
} satisfies BossDef;
