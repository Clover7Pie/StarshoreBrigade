import type { Picture } from '../types';

export default {
  id: 'reunion', from: { at: [800, 372], zoom: 1.02 }, to: { at: [720, 356], zoom: 1.2 }, seconds: 16, weather: 'dust',
  // 前面幾叢草跟著風擺。
  back: [
    { path: [[40, 941], [60, 850], [110, 780]], wide: 90, swing: 9, period: 3.1 }, { path: [[1640, 941], [1600, 850], [1660, 760]], wide: 110, swing: 9, period: 3.4 },
    { path: [[60, 590], [70, 560], [90, 525]], wide: 70, swing: 5, period: 2.8 }, { path: [[1560, 300], [1540, 270], [1560, 235]], wide: 90, swing: 4, period: 3.3 }, { path: [[330, 300], [330, 270], [350, 240]], wide: 120, swing: 4, period: 3 },
  ],
  layers: [{
    id: 'pair', near: .04, pivot: [840, 690], period: 4.4,
    breaths: [{ at: [1180, 380], reach: 420, size: 7, period: 4.4 }],
    strands: [{ path: [[450, 300], [330, 430], [225, 560]], wide: 120, swing: 11, period: 3.6 }, { path: [[1110, 190], [1040, 155], [900, 140]], wide: 60, swing: 4, period: 3.2 }],
  }],
} satisfies Picture;
