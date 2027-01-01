import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/**
 * 蝕日魔狼。座標是定稿圖（1536×1024）的像素，頭在左邊。同一份骨架有兩套頭頸：平常的，和 `howl-` 開頭、仰頭狼嚎的；
 * 平常把狼嚎那套縮成 0，嚎叫時反過來，互換藏在快速甩頭裡（看 `wolf.ts` 的 `howl`）。
 * 日紋、月紋、日輪、月輪和兩隻眼睛跟著天象明暗（`boss.sky()`）；日月輪掛在 `orbit-sun`、`orbit-moon` 上。
 */
export default {
  id: 'eclipse', name: '蝕日魔狼', height: 3.7, actions,
  shine: { tint: '#e8ecff' },
  signs: { sun: '#ffb02e', moon: '#8fc4ff', core: '#ffe2a0' },
  sizes: [1, 1.05, 1.15, 1.24],
  rig: {
    ground: 990, middle: 700, tall: 850,
    room: { side: 1500, up: 1570, down: 240 },
    body: { part: 'body', center: [790, 520], radius: [360, 190], shift: [18, 9] },
    // 正數靠近鏡頭。遠側的腳和尾巴在身體後面，轉身時往反方向移
    depth: { 'near-front-upper': .85, 'near-hind-upper': .8, 'far-front-upper': -.5, 'far-hind-upper': -.5, 'tail-a': -.3, neck: .5, chest: .5, 'howl-chest': .5, 'orbit-sun': -.9, 'orbit-moon': -.8 },
    // 蹲低時整隻腳一起縮短；小於 1 會讓膝蓋碰地，腳掌被壓成一條線
    stout: 1,
    limbs: {
      'near-front': { upper: 'near-front-upper', lower: 'near-front-lower', tip: [500, 990], shade: 1.7 }, 'near-hind': { upper: 'near-hind-upper', lower: 'near-hind-lower', tip: [1040, 986], shade: 1.7 },
      'far-front': { upper: 'far-front-upper', lower: 'far-front-lower', tip: [146, 950], shade: 1.4 }, 'far-hind': { upper: 'far-hind-upper', lower: 'far-hind-lower', tip: [716, 912], shade: 1.2 },
    },
    lags: {
      'tail-a': { mass: [1140, 420], hz: 1.9, damp: .24, gain: .2, most: 7 }, 'tail-b': { mass: [1330, 330], hz: 1.7, damp: .2, gain: .34, most: 10 },
      'mane-a': { mass: [700, 210], hz: 2.3, damp: .24, gain: .3, most: 8 }, 'mane-b': { mass: [760, 290], hz: 2.1, damp: .24, gain: .3, most: 8 }, 'howl-mane': { mass: [720, 240], hz: 2.2, damp: .24, gain: .3, most: 8 },
      head: { mass: [220, 420], hz: 2.8, damp: .3, gain: .1, most: 3 }, jaw: { mass: [210, 570], hz: 3.6, damp: .3, gain: .25, most: 4 }, collar: { mass: [340, 620], hz: 3.1, damp: .24, gain: .16, most: 4 }, chest: { mass: [330, 720], hz: 3, damp: .26, gain: .16, most: 4 },
    },
    casts: [
      { parts: ['near-front-upper', 'near-front-lower', 'near-hind-upper', 'near-hind-lower'], by: [10, 10], power: .26 },
      { parts: ['head', 'jaw'], by: [14, 18], power: .32 },
      { parts: ['howl-head', 'howl-jaw'], by: [10, 16], power: .28 },
    ],
    eyes: ['eye-far', 'eye-near'],
    // 平靜圖上會動的：頭、身體、尾巴。腳不動
    calm: [{ on: 'head', at: [320, 740], radius: [250, 210] }, { on: 'body', at: [800, 740], radius: [420, 190] }, { on: 'tail-b', at: [1290, 880], radius: [270, 130] }],
    marks: {
      clash: { on: 'near-front-lower', at: [470, 950] }, face: { on: 'head', at: [220, 450] }, core: { on: 'collar', at: [340, 620] }, back: { on: 'body', at: [760, 400] }, mouth: { on: 'head', at: [190, 545] }, claw: { on: 'near-front-lower', at: [440, 930] },
      howl: { on: 'howl-head', at: [160, 120] }, sun: { on: 'orbit-sun', at: [740, 240] }, moon: { on: 'orbit-moon', at: [1020, 245] }, shoulder: { on: 'body', at: [600, 420] }, tail: { on: 'tail-b', at: [1330, 330] },
    },
  },
} satisfies BossDef;
