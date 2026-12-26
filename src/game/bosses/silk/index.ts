import type { BossAction, BossDef } from '../types';

const actions = Object.fromEntries(Object.entries(import.meta.glob<BossAction>('./actions/*.ts', { eager: true, import: 'default' })).map(([path, action]) => [path.slice(10, -3), action]));
const near = (n: number, tip: readonly [number, number]) => ({ upper: `near-${n}-upper`, lower: `near-${n}-lower`, tip, shade: .95 }), far = (n: number, tip: readonly [number, number]) => ({ upper: `far-${n}-upper`, lower: `far-${n}-lower`, tip, shade: .62 });

/** 幽絲蛛后。座標是定稿圖（1536×1024）的像素。頭在左邊，大肚子在右邊、側面一顆魔眼；只有眼睛、寶石和絲上的露珠會發光。 */
export default {
  id: 'silk', name: '幽絲蛛后', height: 4, actions,
  shine: { tint: '#ff4fc4', berry: true },
  rig: {
    ground: 990, middle: 770, tall: 965,
    room: { side: 1290, up: 1880, down: 190 },
    // 身體是胸甲和肚子底下那一片，八隻腳都接在上面；腹部另外接在頸環後面，才能自己抬高、晃動
    body: { part: 'body', center: [800, 560], radius: [470, 220], shift: [24, 12] },
    // 正數靠近鏡頭。遠側的腳在身體後面，轉身時往反方向移
    depth: {
      waist: .45, abdomen: .25, 'float-a': 0,
      'near-1-upper': .7, 'near-2-upper': .95, 'near-3-upper': .9, 'near-4-upper': .75, 'far-1-upper': -.35, 'far-2-upper': -.4, 'far-3-upper': -.45, 'far-4-upper': -.5,
    },
    limbs: {
      'near-1': near(1, [50, 976]), 'near-2': near(2, [386, 992]), 'near-3': near(3, [799, 992]), 'near-4': near(4, [1313, 992]),
      'far-1': far(1, [264, 900]), 'far-2': far(2, [608, 895]), 'far-3': far(3, [1105, 895]), 'far-4': far(4, [1458, 893]),
    },
    // 肚子最重：身體急停時慢慢晃一下才停
    lags: { abdomen: { mass: [1060, 400], hz: 1.7, damp: .26, gain: .3, most: 3.5 } },
    casts: [
      { parts: ['near-2-upper', 'near-2-lower', 'near-3-upper', 'near-3-lower', 'near-4-upper', 'near-4-lower'], by: [-10, 14], power: .3 },
      { parts: ['head'], by: [16, 14], power: .3 },
    ],
    eyes: ['eye-far', 'eye-near', 'orb'],
    // 平靜圖上會動的：大肚子和頭。腳不動
    calm: [{ on: 'abdomen', at: [1060, 330], radius: [560, 330] }, { on: 'head', at: [390, 400], radius: [330, 250] }],
    marks: {
      clash: { on: 'head', at: [290, 640] }, face: { on: 'head', at: [340, 520] }, core: { on: 'abdomen', at: [1030, 447] }, back: { on: 'abdomen', at: [1000, 60] }, mouth: { on: 'head', at: [290, 660] },
      gem: { on: 'head', at: [385, 333] }, tail: { on: 'abdomen', at: [1470, 320] }, 'claw-near': { on: 'near-1-lower', at: [50, 940] }, 'claw-far': { on: 'far-1-lower', at: [264, 880] }, 'claw-side': { on: 'near-2-lower', at: [386, 950] },
    },
  },
} satisfies BossDef;
