import type { Picture } from '../types';

export default {
  id: 'departure', from: { at: [800, 380], zoom: 1 }, to: { at: [860, 380], zoom: 1.03 }, seconds: 14, weather: 'motes',
  layers: [
    // 腳踩在地上：整層幾乎不動，只有身體跟著呼吸，頭髮、圍巾和外套被海風吹。
    { id: 'crew', near: .015, pivot: [836, 672], swell: .0035, period: 1.6, strands: [
      { path: [[1350, 232], [1270, 185], [1190, 190]], wide: 50, swing: 13, period: 1 }, { path: [[1330, 245], [1230, 240], [1145, 285]], wide: 50, swing: 15, period: 1.15 },
      { path: [[160, 210], [120, 310], [90, 390]], wide: 60, swing: 8, period: 2.1 }, { path: [[170, 400], [110, 490], [60, 560]], wide: 60, swing: 8, period: 1.9 },
      { path: [[900, 130], [860, 120], [820, 140]], wide: 45, swing: 7, period: 1.3 }, { path: [[1365, 260], [1350, 295], [1318, 308]], wide: 24, swing: 6, period: 1.2 }, { path: [[575, 470], [567, 490], [562, 506]], wide: 40, swing: 4, period: 1.8 },
    ] },
    { id: 'letter', near: .05, pivot: [1160, 370], rise: 16, tilt: 9, period: 2.3 },
  ],
} satisfies Picture;
