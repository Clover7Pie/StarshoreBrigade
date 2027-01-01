import type { Picture } from '../types';

export default {
  id: 'departure', from: { at: [800, 386], zoom: 1 }, to: { at: [860, 376], zoom: 1.03 }, seconds: 14, weather: 'motes',
  layers: [
    // 腳踩在地上：整層幾乎不動，只有身體跟著呼吸，頭髮、圍巾和外套被海風吹。
    { id: 'crew', near: .015, pivot: [836, 718], swell: .0035, period: 1.6, strands: [
      { path: [[1350, 278], [1270, 231], [1190, 236]], wide: 50, swing: 13, period: 1 }, { path: [[1330, 291], [1230, 286], [1145, 331]], wide: 50, swing: 15, period: 1.15 },
      { path: [[160, 256], [120, 356], [90, 436]], wide: 60, swing: 8, period: 2.1 }, { path: [[170, 446], [110, 536], [60, 606]], wide: 60, swing: 8, period: 1.9 },
      { path: [[900, 176], [860, 166], [820, 186]], wide: 45, swing: 7, period: 1.3 }, { path: [[1365, 306], [1350, 341], [1318, 354]], wide: 24, swing: 6, period: 1.2 }, { path: [[575, 516], [567, 536], [562, 552]], wide: 40, swing: 4, period: 1.8 },
    ] },
    { id: 'letter', near: .05, pivot: [1160, 416], rise: 16, tilt: 9, period: 2.3 },
  ],
} satisfies Picture;
