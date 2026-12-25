import type { Performer } from '../types';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 夜月：不喊、不撲，單手把劍平平遞到對方眼前。出手的幅度比別人小，停得最穩，動的是頭髮。 */
export default {
  id: 'yozuki', name: '夜月', element: 'thunder',
  deep: '#16071f', mid: '#860f2c', high: '#dc4460', accent: '#e0264f',
  eyes: [[1128, 251], [1181, 275]], heart: [1145, 290],
  wisps: [
    { path: [[1240, 365], [1330, 362], [1420, 330], [1490, 322], [1567, 380]], wide: 40, swing: 20, whip: 84, speed: 4.4, lag: 3.4, phase: 0 },
    { path: [[1240, 385], [1400, 385], [1530, 378], [1610, 400], [1650, 455]], wide: 44, swing: 24, whip: 92, speed: 4.1, lag: 3.6, phase: 1.2 },
    { path: [[1240, 400], [1400, 410], [1540, 415], [1620, 460], [1648, 520]], wide: 42, swing: 24, whip: 92, speed: 4.2, lag: 3.6, phase: 2.2 },
    { path: [[1250, 420], [1400, 425], [1520, 440], [1575, 490], [1583, 545]], wide: 40, swing: 22, whip: 86, speed: 4.5, lag: 3.4, phase: 3.1 },
    { path: [[1240, 440], [1400, 455], [1510, 485], [1560, 545], [1540, 622]], wide: 50, swing: 22, whip: 84, speed: 4.3, lag: 3.3, phase: 4 },
    { path: [[1230, 470], [1360, 490], [1450, 520], [1500, 570], [1508, 628]], wide: 44, swing: 20, whip: 80, speed: 4.6, lag: 3.2, phase: 5 },
    { path: [[1230, 510], [1340, 535], [1430, 560], [1480, 610], [1478, 665]], wide: 44, swing: 20, whip: 78, speed: 4.4, lag: 3.2, phase: .8 },
    { path: [[1216, 230], [1226, 290], [1210, 336]], wide: 20, swing: 5, whip: 14, speed: 5.4, lag: 1.8, phase: 2.6 },
    { path: [[1020, 220], [1002, 300], [992, 372]], wide: 34, swing: 6, whip: 14, speed: 4.6, lag: 1.8, phase: 5.6 },
    { path: [[1190, 440], [1215, 456], [1250, 505]], wide: 26, swing: 5, whip: 22, speed: 6, lag: 1, phase: 1.4 },
    { path: [[1060, 720], [980, 830], [880, 920]], wide: 90, swing: 12, whip: 44, speed: 3.8, lag: 2.4, phase: 3.4, power: 1.8 },
    { path: [[1272, 765], [1292, 820], [1270, 885]], wide: 36, swing: 7, whip: 20, speed: 5, lag: 1.6, phase: 4.6 },
  ],
  gather: [[1152, 268, 440, -.03], [1146, 266, 384, -.03]],
  hold: { x: 838, wide: 1660, tall: 830, floor: 938 },
  draw: 58, thrust: 74, swing: 0, pivot: [845, 475], whirl: .03, weight: .85,
  // 拳頭和袖口跟著劍，到上臂漸漸不動；身體的邊和後面的頭髮不能被拉走。
  reach: (x, y) => 1 - smooth(100, 215, Math.hypot(x - 850, (y - 475) * 1.1)),
  title: [.13, .27],
} satisfies Performer;
