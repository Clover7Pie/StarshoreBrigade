import type { Picture } from '../types';

export default {
  id: 'team', from: { at: [836, 400], zoom: 1 }, to: { at: [870, 400], zoom: 1.05 }, seconds: 12, end: 776, weather: 'motes',
  layers: [
    { id: 'homura', near: .12, pivot: [330, 780], rise: 6, tilt: .7, period: 1.5, strands: [{ path: [[405, 205], [310, 200], [265, 290]], wide: 80, swing: 7, period: 1.1 }] },
    { id: 'chidori', near: .3, pivot: [980, 790], rise: 8, tilt: .6, period: 1.1, strands: [
      { path: [[1035, 276], [930, 195], [820, 180], [735, 265]], wide: 75, swing: 12, period: .9 },
      { path: [[1010, 306], [850, 292], [730, 336], [655, 440]], wide: 75, swing: 14, period: 1 },
    ] },
  ],
} satisfies Picture;
