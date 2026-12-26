import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/** 熔獄炎蜥。座標是定稿圖（1536×1024）的像素。貼著地爬的長身體，四隻腳往外張；喉嚨、背晶和腳上的裂縫是熔岩的光。 */
export default {
  id: 'lava', name: '熔獄炎蜥', height: 3.05, actions,
  shine: { tint: '#ff8a1e', warm: true },
  rig: {
    ground: 904, middle: 760, tall: 592,
    room: { side: 1250, up: 1150, down: 130 },
    body: { part: 'body', center: [830, 560], radius: [430, 170], shift: [16, 8] },
    // 正數靠近鏡頭。遠側的腳和尾巴在身體後面，轉身時往反方向移
    depth: { 'near-front-upper': .9, 'near-hind-upper': .85, 'far-front-upper': -.45, 'far-hind-upper': -.5, head: .3, tail: -.3 },
    stout: .8,
    limbs: {
      'near-front': { upper: 'near-front-upper', lower: 'near-front-lower', tip: [565, 904], shade: 1.7 }, 'near-hind': { upper: 'near-hind-upper', lower: 'near-hind-lower', tip: [1155, 904], shade: 1.7 },
      'far-front': { upper: 'far-front-upper', lower: 'far-front-lower', tip: [290, 850], shade: 1.2 }, 'far-hind': { upper: 'far-hind-upper', lower: 'far-hind-lower', tip: [800, 843], shade: 1.2 },
    },
    lags: {
      tail: { mass: [1400, 500], hz: 1.9, damp: .16, gain: .6, most: 10 }, jaw: { mass: [200, 720], hz: 3.4, damp: .3, gain: .3, most: 4 }, head: { mass: [230, 600], hz: 2.6, damp: .3, gain: .14, most: 4 },
    },
    casts: [
      { parts: ['near-front-upper', 'near-front-lower', 'near-hind-upper', 'near-hind-lower'], by: [10, 10], power: .3 },
      { parts: ['head', 'jaw'], by: [14, 16], power: .34 },
    ],
    eyes: ['eye'],
    // 平靜圖上會動的兩塊：身體、頭。腳不動
    calm: [{ on: 'body', at: [840, 520], radius: [620, 280] }, { on: 'head', at: [230, 590], radius: [300, 220] }],
    marks: {
      clash: { on: 'head', at: [90, 610] }, face: { on: 'head', at: [230, 600] }, core: { on: 'body', at: [830, 470] }, back: { on: 'body', at: [860, 380] }, mouth: { on: 'head', at: [165, 660] },
    },
  },
} satisfies BossDef;
