import type { BossAction, BossDef } from '../types';
import { grounded } from './grounded';

const files = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));

/**
 * 雷鳴天鵬。座標是定稿圖（1536×1024）的像素，頭在左邊。同一份骨架有兩套零件：飛行的，和 `low-` 開頭、趴在地上的；
 * 平常把趴著的縮成 0，墜落時反過來，互換藏在白光裡（看 `thunder.ts` 的 `swap`）。
 * 腳懸在空中，用一般的關節轉，不用踩地的腳。只有眼睛、雷紋和雷電零件會發光。
 */
export default {
  id: 'thunder', name: '雷鳴天鵬', height: 4.2, actions: { ...files, ...grounded },
  shine: { tint: '#5fdcff', ice: true },
  rig: {
    ground: 984, middle: 760, tall: 939,
    room: { side: 1180, up: 1960, down: 215 },
    body: { part: 'body', center: [560, 560], radius: [210, 210], shift: [18, 10] },
    // 正數靠近鏡頭。遠側的翅膀和腳在身體後面，轉身時往反方向移
    depth: { head: .7, 'wing-arm': .8, 'near-thigh': .8, 'far-c': -.6, 'far-shank': -.4, 'tail-a': -.2, 'tail-b': -.15, 'float-cloud': 0, 'float-bolt': 0, 'float-ball': 0 },
    limbs: {},
    lags: {
      'wing-a': { mass: [1330, 270], hz: 2.1, damp: .34, gain: .34, most: 11 }, 'wing-b': { mass: [1180, 470], hz: 2.3, damp: .34, gain: .3, most: 9 }, 'wing-c': { mass: [880, 560], hz: 2.7, damp: .34, gain: .24, most: 7 },
      'far-a': { mass: [420, 130], hz: 2.2, damp: .34, gain: .3, most: 9 }, 'far-b': { mass: [590, 210], hz: 2.4, damp: .34, gain: .28, most: 8 },
      'tail-a': { mass: [980, 760], hz: 2, damp: .3, gain: .24, most: 8 }, 'tail-b': { mass: [840, 850], hz: 1.9, damp: .3, gain: .26, most: 9 },
      crest: { mass: [470, 330], hz: 3.1, damp: .26, gain: .34, most: 9 }, jaw: { mass: [200, 550], hz: 4.6, damp: .3, gain: .3, most: 6 },
      'near-foot': { mass: [510, 900], hz: 2.7, damp: .3, gain: .3, most: 9 }, 'far-foot': { mass: [250, 800], hz: 2.9, damp: .3, gain: .3, most: 9 },
      'low-wing': { mass: [1080, 760], hz: 2.6, damp: .4, gain: .06, most: 2 },
    },
    casts: [
      { parts: ['head', 'jaw'], by: [14, 14], power: .32 },
      { parts: ['wing-arm'], by: [8, 18], power: .3 },
      { parts: ['near-thigh'], by: [10, 8], power: .26 },
      { parts: ['low-head'], by: [12, 10], power: .3 },
    ],
    eyes: ['eye', 'low-eye'],
    // 平靜圖上會動的：頭和胸、身體、近側翅膀的尖。腳不動
    calm: [{ on: 'head', at: [330, 590], radius: [230, 250] }, { on: 'body', at: [640, 640], radius: [330, 190] }, { on: 'wing-a', at: [1080, 620], radius: [430, 260] }],
    marks: {
      clash: { on: 'near-foot', at: [440, 940] }, face: { on: 'head', at: [250, 480] }, core: { on: 'body', at: [560, 470] }, back: { on: 'body', at: [600, 420] }, mouth: { on: 'head', at: [170, 520] },
      claw: { on: 'far-foot', at: [210, 860] }, wrist: { on: 'wing-arm', at: [1010, 200] }, tip: { on: 'wing-a', at: [1400, 290] }, tail: { on: 'tail-b', at: [900, 880] },
      'low-chest': { on: 'low-body', at: [560, 760] }, 'low-wrist': { on: 'low-wing', at: [1000, 520] }, 'low-face': { on: 'low-head', at: [240, 860] },
    },
  },
} satisfies BossDef;
