import type { Performer } from '../types';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 兩套衣服都有的：圍巾、頭髮、辮子。 */
const streaming: Performer['wisps'] = [
  { path: [[1262, 325], [1322, 255], [1375, 168], [1455, 128], [1530, 128], [1612, 205]], wide: 74, swing: 28, whip: 90, speed: 5.2, lag: 3.4, phase: 0 },
  { path: [[1190, 378], [1290, 375], [1375, 312], [1465, 275], [1540, 292], [1618, 385]], wide: 72, swing: 26, whip: 95, speed: 4.8, lag: 3.6, phase: 1.7 },
  { path: [[1110, 150], [1170, 150], [1232, 172]], wide: 44, swing: 12, whip: 40, speed: 6.1, lag: 2.2, phase: .6, power: 1.4 },
  { path: [[1160, 190], [1230, 195], [1285, 215]], wide: 50, swing: 12, whip: 40, speed: 5.6, lag: 2.2, phase: 2.1, power: 1.4 },
  { path: [[1195, 250], [1260, 262], [1325, 278]], wide: 46, swing: 11, whip: 34, speed: 5.9, lag: 2, phase: 3.3 },
  { path: [[1010, 205], [970, 215], [935, 235]], wide: 40, swing: 9, whip: 24, speed: 5.4, lag: 1.8, phase: 5, power: 1.4 },
  { path: [[995, 270], [955, 290], [938, 325]], wide: 40, swing: 8, whip: 22, speed: 5, lag: 1.8, phase: 5.9, power: 1.4 },
  { path: [[1048, 400], [1085, 452], [1150, 482], [1225, 455], [1290, 422], [1366, 455]], wide: 48, swing: 17, whip: 64, speed: 4.4, lag: 2.6, phase: 2.6, power: 2.2 },
];

/** 千鳥：單手直刺，又快又利。劍尖往左下衝向鏡頭。 */
export default {
  id: 'chidori', name: '千鳥', element: 'thunder',
  deep: '#141a5c', mid: '#2f63e6', high: '#a9ecff', accent: '#ffce1f',
  eyes: [[1077, 318], [1152, 324]], heart: [1095, 345],
  wisps: [
    ...streaming,
    // 短外套的下襬
    { path: [[985, 510], [962, 590], [975, 665]], wide: 44, swing: 9, whip: 22, speed: 5.1, lag: 1.6, phase: 4.1, power: 1.8 },
  ],
  outfits: {
    // 夜間信使服沒有短外套，改成後面的長下襬在飄。
    night: { wisps: [...streaming, { path: [[1150, 720], [1240, 750], [1318, 800]], wide: 62, swing: 12, whip: 34, speed: 4.7, lag: 2.2, phase: 4.1, power: 1.8 }] },
  },
  gather: [[1112, 322, 450, -.07], [1104, 322, 398, -.07]],
  hold: { x: 795, wide: 1590, tall: 826, floor: 938 },
  draw: 104, thrust: 66, swing: 0, pivot: [820, 514], whirl: .05, weight: 1,
  // 手和袖口跟著劍，往肩膀漸漸不動；下面的外套和背包不能被拉走。
  reach(x, y) {
    const below = 1 - smooth(12, 85, x - 860 + (y - 545) * .8);
    return (1 - smooth(92, 255, Math.hypot(x - 826, y - 505))) * (1 - smooth(600, 690, y)) * (y > 500 ? below : 1 + (below - 1) * smooth(440, 500, y));
  },
  title: [.13, .27],
} satisfies Performer;
