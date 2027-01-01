import type { Picture } from '../types';

export default {
  id: 'blockade', from: { at: [800, 522], zoom: 1 }, to: { at: [770, 488], zoom: 1.05 }, seconds: 14, weather: 'glint',
  layers: [
    { id: 'crab', near: .04, pivot: [1280, 560], rise: 5, tilt: .25, period: 4.6, strands: [
      // 海鷗打瞌睡，頭一點一點。線從尾巴拉到頭，只有頭那一端會動。
      { path: [[1460, 92], [1440, 86], [1420, 76]], wide: 26, swing: 5, period: 2.3 }, { path: [[1295, 138], [1272, 134], [1254, 128]], wide: 24, swing: 5, period: 2.7 }, { path: [[1360, 150], [1345, 142], [1332, 128]], wide: 22, swing: 4, period: 2.1 },
      { path: [[1092, 205], [1072, 198], [1056, 186]], wide: 24, swing: 5, period: 2.5 }, { path: [[1240, 252], [1214, 250], [1198, 242]], wide: 24, swing: 4, period: 2.9 }, { path: [[1376, 328], [1342, 322], [1318, 310]], wide: 26, swing: 5, period: 2.4 },
    ] },
    { id: 'boat', near: .06, pivot: [440, 640], rise: 7, tilt: .8, period: 3.1, strands: [{ path: [[554, 556], [524, 545], [504, 530]], wide: 24, swing: 4, period: 2.2 }, { path: [[392, 462], [415, 460], [438, 462]], wide: 18, swing: 5, period: 1.3 }] },
  ],
} satisfies Picture;
