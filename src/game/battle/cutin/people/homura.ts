import type { Performer } from '../types';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 焰華：雙手把劍由下往上掄起來，慢一拍、重很多。劍尖往左上衝向鏡頭。 */
export default {
  id: 'homura', name: '焰華', element: 'fire',
  deep: '#2b0f45', mid: '#7d1e58', high: '#ffb765', accent: '#ff7a2c',
  eyes: [[1170, 334], [1236, 354]], heart: [1190, 370],
  wisps: [
    { path: [[1265, 185], [1370, 160], [1440, 115], [1545, 134]], wide: 52, swing: 20, whip: 80, speed: 5, lag: 3, phase: 0 },
    { path: [[1290, 205], [1420, 190], [1540, 185], [1600, 210], [1631, 268]], wide: 56, swing: 24, whip: 90, speed: 4.6, lag: 3.4, phase: 1.2 },
    { path: [[1290, 235], [1420, 250], [1530, 265], [1585, 295], [1605, 347]], wide: 52, swing: 24, whip: 90, speed: 4.8, lag: 3.4, phase: 2.6 },
    { path: [[1290, 270], [1400, 310], [1480, 345], [1520, 385], [1500, 436]], wide: 50, swing: 20, whip: 80, speed: 5.1, lag: 3.1, phase: 3.9 },
    { path: [[1300, 300], [1380, 335], [1440, 375], [1450, 438]], wide: 42, swing: 16, whip: 66, speed: 5.4, lag: 2.8, phase: 5 },
    { path: [[1262, 335], [1295, 395], [1345, 420], [1335, 464]], wide: 30, swing: 14, whip: 50, speed: 5.6, lag: 2.4, phase: .8 },
    { path: [[1118, 235], [1062, 265], [1043, 330]], wide: 34, swing: 8, whip: 14, speed: 5.3, lag: 2, phase: 4.4 },
    { path: [[1112, 300], [1090, 350], [1068, 392]], wide: 24, swing: 5, whip: 10, speed: 5.9, lag: 2, phase: 2 },
    { path: [[1290, 725], [1400, 640], [1480, 592], [1556, 597]], wide: 60, swing: 22, whip: 70, speed: 4.1, lag: 3, phase: 1 },
    { path: [[1260, 745], [1400, 700], [1520, 665], [1637, 655]], wide: 74, swing: 26, whip: 86, speed: 3.9, lag: 3.2, phase: 2.2 },
    { path: [[1240, 805], [1400, 795], [1500, 800], [1595, 850]], wide: 70, swing: 20, whip: 66, speed: 4, lag: 3, phase: 3.4 },
    { path: [[1128, 512], [1130, 590]], wide: 40, swing: 6, whip: 16, speed: 7, lag: 1, phase: 0 },
  ],
  gather: [[1190, 372, 480, -.15], [1184, 366, 424, -.12]],
  hold: { x: 855, wide: 1590, tall: 826, floor: 938 },
  draw: 62, thrust: 70, swing: -.34, pivot: [1040, 720], whirl: -.13, weight: 1.6,
  // 兩個拳頭和護腕跟著劍，上臂漸漸不動；拳頭後面的圍裙和腰包不能被拉走。
  reach(x, y) {
    const [ax, ay, bx, by] = [868, 640, 1040, 722], k = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    const dx = x - ax - (bx - ax) * k, dy = y - ay - (by - ay) * k, up = dy < 0;
    return 1 - smooth(66, up ? 230 : 120, Math.hypot(dx * .9, dy));
  },
  title: [.13, -.325],
} satisfies Performer;
