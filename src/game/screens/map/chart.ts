// 手繪海圖：整張用程式畫在畫布上，固定亂數種子，同樣大小永遠畫出同一張。
// 之後要換成生成的底圖，只要換掉 `paintChart`，地點座標 `spots` 照舊。
import type { BossId } from '../../../hunt/roster';

/** 每一站在地圖區域裡的位置（0～1）。由左下出發，經過右邊，最後回到上方。 */
export const spots: Readonly<Record<BossId, readonly [number, number]>> = {
  crab: [.11, .83], stone: [.24, .62], forest: [.11, .43],
  lava: [.39, .81], frost: [.50, .56], sand: [.68, .80],
  thunder: [.86, .56], silk: [.80, .29], dragon: [.55, .30], eclipse: [.31, .23],
};
/** 畫出來的航線。解鎖條件另看 campaign/road，這裡只決定線怎麼走才不會糊成一團。 */
export const routes: readonly (readonly [BossId, BossId])[] = [
  ['crab', 'stone'], ['stone', 'forest'], ['forest', 'lava'], ['forest', 'frost'], ['lava', 'sand'], ['sand', 'thunder'],
  ['frost', 'thunder'], ['thunder', 'silk'], ['silk', 'dragon'], ['dragon', 'eclipse'],
];
export const chapterSigns = [
  { chapter: 1, name: '晴朗海岸', at: [.225, .955] },
  { chapter: 2, name: '黃昏群島', at: [.54, .955] },
  { chapter: 3, name: '蝕日高空', at: [.71, .095] },
] as const;

type Pen = CanvasRenderingContext2D;
type Point = readonly [number, number];
const turn = Math.PI * 2;

function dice(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** 邊緣起伏的一團：島、水彩暈染和雲都用它。 */
function blob(x: number, y: number, rx: number, ry: number, rand: () => number, rough = .18): Point[] {
  const waves = [2, 3, 5, 9, 14].map((n, i) => ({ n, a: rough * [.6, .55, .4, .22, .12][i]! * (rand() - .5) * 2, p: rand() * turn }));
  return Array.from({ length: 56 }, (_, i) => {
    const angle = i / 56 * turn, r = 1 + waves.reduce((sum, { n, a, p }) => sum + a * Math.sin(n * angle + p), 0);
    return [x + Math.cos(angle) * rx * r, y + Math.sin(angle) * ry * r] as const;
  });
}
function trace(pen: Pen, points: readonly Point[]) {
  pen.beginPath();
  points.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
  pen.closePath();
}
function shape(pen: Pen, points: readonly Point[], fill: string | CanvasGradient, stroke?: string, width = 1.5) {
  trace(pen, points);
  pen.fillStyle = fill; pen.fill();
  if (stroke) { pen.strokeStyle = stroke; pen.lineWidth = width; pen.lineJoin = 'round'; pen.stroke(); }
}
function disc(pen: Pen, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  pen.beginPath(); pen.ellipse(x, y, rx, ry, 0, 0, turn); pen.fillStyle = fill; pen.fill();
}
/** 暈開的一塊顏色。 */
function wash(pen: Pen, x: number, y: number, r: number, color: string, alpha: string) {
  const fade = pen.createRadialGradient(x, y, r * .15, x, y, r);
  fade.addColorStop(0, color + alpha); fade.addColorStop(1, color + '00');
  disc(pen, x, y, r, r, fade);
}
const ink = '#3b2a4a';

interface Land { shallow: string; sand: string; top: string; shade: string }
const lands: Readonly<Record<BossId, Land>> = {
  crab: { shallow: '#a9f4e4', sand: '#ffe7ae', top: '#7fd07a', shade: '#4ba56b' },
  stone: { shallow: '#a9f4e4', sand: '#d8d3c4', top: '#93c48a', shade: '#62926f' },
  forest: { shallow: '#a9f4e4', sand: '#f3dc9f', top: '#4fae62', shade: '#2f7f55' },
  lava: { shallow: '#ffc79a', sand: '#c98a6a', top: '#8d5456', shade: '#62363f' },
  frost: { shallow: '#dff6ff', sand: '#e8f6ff', top: '#ffffff', shade: '#b4d8f0' },
  sand: { shallow: '#ffdca0', sand: '#ffe2a0', top: '#f3c36c', shade: '#cf9648' },
  thunder: { shallow: '#9fa9d8', sand: '#a7a3bd', top: '#77759c', shade: '#4f4d77' },
  silk: { shallow: '#a895c8', sand: '#9c8aa8', top: '#665578', shade: '#43365a' },
  dragon: { shallow: '#b7bdf0', sand: '#cbc8e2', top: '#8f95c4', shade: '#636a9e' },
  eclipse: { shallow: '#7d5a86', sand: '#6c5566', top: '#40324a', shade: '#271d33' },
};

function island(pen: Pen, x: number, y: number, s: number, boss: BossId, rand: () => number) {
  const land = lands[boss], lift = boss === 'stone' ? 10 * s : 0;
  // 淺水與浪花
  pen.globalAlpha = .45; shape(pen, blob(x, y + 8 * s, 66 * s, 39 * s, rand, .2), land.shallow);
  pen.globalAlpha = .8; shape(pen, blob(x, y + 7 * s, 55 * s, 31 * s, rand, .2), land.shallow);
  pen.globalAlpha = 1;
  pen.setLineDash([7 * s, 5 * s]);
  trace(pen, blob(x, y + 8 * s, 59 * s, 34 * s, rand, .16));
  pen.strokeStyle = '#ffffffaa'; pen.lineWidth = 1.6 * s; pen.stroke();
  pen.setLineDash([]);
  if (lift) {
    // 浮空島：海面上的影子和倒錐形的岩底
    disc(pen, x, y + 22 * s, 36 * s, 9 * s, '#0e3a5c55');
    shape(pen, [[x - 46 * s, y - lift], [x - 28 * s, y + 4 * s], [x - 12 * s, y - 2 * s], [x + 2 * s, y + 16 * s], [x + 14 * s, y - 1 * s], [x + 30 * s, y + 3 * s], [x + 46 * s, y - lift]], '#8a7a78', ink, 1.6 * s);
  }
  const at = y - lift, coast = blob(x, at + 4 * s, 48 * s, 25 * s, rand, .22);
  if (!lift) shape(pen, coast.map(([a, b]) => [a, b + 5 * s] as const), '#7a5560', ink, 1.6 * s);
  shape(pen, coast, land.sand, ink, 1.6 * s);
  const top = blob(x, at + 1 * s, 38 * s, 18 * s, rand, .26);
  shape(pen, top.map(([a, b]) => [a, b + 3 * s] as const), land.shade);
  shape(pen, top, land.top);
  decorate[boss](pen, x, at, s, rand);
}

/* ── 島上的東西。首領圖站在中間偏上，景物放兩側和後方 ── */
function tree(pen: Pen, x: number, y: number, r: number, color: string, shade: string) {
  disc(pen, x + r * .25, y + r * .9, r, r * .35, '#0003');
  pen.fillStyle = '#7a4a3a'; pen.fillRect(x - r * .15, y, r * .3, r * .9);
  pen.strokeStyle = ink; pen.lineWidth = 1;
  disc(pen, x, y - r * .2, r, r * .95, shade); pen.stroke();
  disc(pen, x - r * .2, y - r * .45, r * .68, r * .6, color);
}
function palm(pen: Pen, x: number, y: number, s: number, lean: number) {
  pen.strokeStyle = '#8a5a35'; pen.lineWidth = 4 * s; pen.lineCap = 'round';
  pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + lean * 2 * s, y - 14 * s, x + lean * 8 * s, y - 27 * s); pen.stroke();
  const cx = x + lean * 8 * s, cy = y - 27 * s;
  for (const [dx, dy] of [[-17, 4], [-12, -10], [3, -13], [15, -6], [17, 7]] as const) {
    pen.beginPath(); pen.moveTo(cx, cy);
    pen.quadraticCurveTo(cx + dx * .55 * s, cy + (dy - 9) * s, cx + dx * s, cy + dy * s);
    pen.quadraticCurveTo(cx + dx * .5 * s, cy + (dy - 2) * s, cx, cy);
    pen.fillStyle = '#2fae6a'; pen.fill(); pen.strokeStyle = '#1d5a4a'; pen.lineWidth = 1; pen.stroke();
  }
}
function peak(pen: Pen, x: number, y: number, w: number, h: number, dark: string, light: string, cap?: string) {
  shape(pen, [[x - w, y], [x - w * .42, y - h * .55], [x - w * .12, y - h], [x + w * .2, y - h * .72], [x + w * .5, y - h * .46], [x + w, y]], dark, ink, 1.4);
  shape(pen, [[x - w, y], [x - w * .42, y - h * .55], [x - w * .12, y - h], [x - w * .02, y - h * .5], [x - w * .18, y]], light);
  if (cap) shape(pen, [[x - w * .34, y - h * .66], [x - w * .12, y - h], [x + w * .2, y - h * .72], [x + w * .06, y - h * .64], [x - w * .06, y - h * .74], [x - w * .18, y - h * .6]], cap);
}
function pine(pen: Pen, x: number, y: number, h: number) {
  for (let i = 0; i < 3; i++) {
    const w = h * (.42 - i * .09), base = y - h * i * .26;
    shape(pen, [[x - w, base], [x, base - h * .46], [x + w, base]], '#4d93a8', ink, 1);
    shape(pen, [[x - w * .5, base - h * .22], [x, base - h * .46], [x + w * .5, base - h * .22], [x, base - h * .27]], '#fff');
  }
}
function crystal(pen: Pen, x: number, y: number, h: number) {
  shape(pen, [[x - h * .24, y], [x - h * .14, y - h * .7], [x, y - h], [x + h * .2, y - h * .62], [x + h * .18, y]], '#9fdcff', '#3b6fa8', 1.2);
  shape(pen, [[x - h * .14, y - h * .7], [x, y - h], [x, y]], '#e8faff');
}
function bolt(pen: Pen, x: number, y: number, h: number) {
  shape(pen, [[x, y], [x - h * .28, y + h * .55], [x - h * .02, y + h * .5], [x - h * .2, y + h], [x + h * .3, y + h * .36], [x + h * .05, y + h * .4], [x + h * .24, y]], '#ffe35a', '#8a5a00', 1);
}
function cloud(pen: Pen, x: number, y: number, r: number, color: string) {
  for (const [dx, dy, k] of [[-1.1, .2, .62], [-.35, -.2, .9], [.55, -.05, .78], [1.25, .28, .5], [.1, .3, .8]] as const) disc(pen, x + dx * r, y + dy * r, r * k, r * k * .7, color);
}
function deadTree(pen: Pen, x: number, y: number, h: number) {
  pen.strokeStyle = '#1a1224'; pen.lineCap = 'round';
  for (const [a, b, c, d, w] of [[0, 0, 1, -h, 3], [1, -h * .5, -h * .4, -h * .8, 2], [1, -h * .65, h * .42, -h, 1.6]] as const) {
    pen.lineWidth = w; pen.beginPath(); pen.moveTo(x + a, y + b); pen.lineTo(x + c, y + d); pen.stroke();
  }
}

const decorate: Record<BossId, (pen: Pen, x: number, y: number, s: number, rand: () => number) => void> = {
  crab(pen, x, y, s, rand) {
    palm(pen, x - 31 * s, y + 5 * s, s, -1); palm(pen, x + 33 * s, y + 2 * s, s * .82, 1);
    for (const [dx, dy, r] of [[36, 16, 7], [46, 12, 4], [-44, 18, 5]] as const) shape(pen, blob(x + dx * s, y + dy * s, r * s, r * .8 * s, rand, .35), '#e8604f', ink, 1);
  },
  stone(pen, x, y, s) {
    peak(pen, x - 27 * s, y + 2 * s, 17 * s, 29 * s, '#8f9aa6', '#c3ccd2', '#8fcf7c');
    peak(pen, x + 30 * s, y + 4 * s, 13 * s, 21 * s, '#8f9aa6', '#c3ccd2', '#8fcf7c');
    for (const [dx, dy, r] of [[-55, 10, 6], [55, -2, 4]] as const) shape(pen, [[x + (dx - r) * s, y + dy * s], [x + (dx + r) * s, y + dy * s], [x + dx * s, y + (dy + r * 1.5) * s]], '#a6a097', ink, 1);
  },
  forest(pen, x, y, s) {
    for (const [dx, dy, r] of [[-22, -13, 10], [20, -15, 11], [-35, -3, 11], [35, -4, 10], [0, -17, 9], [-29, 9, 8], [30, 9, 9]] as const) tree(pen, x + dx * s, y + dy * s, r * s, '#7ed36c', '#2f8f5c');
  },
  lava(pen, x, y, s) {
    for (const [dx, dy, r, a] of [[-14, -56, 8, '55'], [-4, -66, 11, '44'], [-24, -68, 7, '33']] as const) disc(pen, x + dx * s, y + dy * s, r * s, r * .8 * s, '#4a2f44' + a);
    peak(pen, x - 20 * s, y + 3 * s, 29 * s, 45 * s, '#70414a', '#a35f55');
    wash(pen, x - 23 * s, y - 42 * s, 16 * s, '#ffb03a', 'ee');
    shape(pen, [[x - 29 * s, y - 39 * s], [x - 23 * s, y - 43 * s], [x - 17 * s, y - 37 * s], [x - 19 * s, y - 24 * s], [x - 23 * s, y - 32 * s], [x - 27 * s, y - 15 * s], [x - 30 * s, y - 28 * s]], '#ff7a2f');
    peak(pen, x + 33 * s, y + 7 * s, 14 * s, 20 * s, '#70414a', '#a35f55');
    for (const [dx, dy] of [[14, 14], [28, 16], [-42, 12]] as const) disc(pen, x + dx * s, y + dy * s, 4 * s, 1.8 * s, '#ff9a3a');
  },
  frost(pen, x, y, s) {
    peak(pen, x - 24 * s, y - 2 * s, 22 * s, 34 * s, '#8fbfe0', '#d5eefc', '#fff');
    pine(pen, x - 37 * s, y + 10 * s, 22 * s); pine(pen, x + 34 * s, y + 2 * s, 27 * s); pine(pen, x + 22 * s, y - 9 * s, 18 * s);
    crystal(pen, x + 43 * s, y + 15 * s, 15 * s); crystal(pen, x - 23 * s, y + 17 * s, 11 * s);
  },
  sand(pen, x, y, s) {
    shape(pen, [[x - 46 * s, y + 3 * s], [x - 26 * s, y - 34 * s], [x - 6 * s, y + 3 * s]], '#e8ad55', ink, 1.3);
    shape(pen, [[x - 26 * s, y - 34 * s], [x - 6 * s, y + 3 * s], [x - 22 * s, y + 3 * s]], '#b97b3a');
    shape(pen, [[x + 14 * s, y - 2 * s], [x + 28 * s, y - 25 * s], [x + 43 * s, y - 2 * s]], '#e8ad55', ink, 1.3);
    pen.strokeStyle = '#3f9a63'; pen.lineCap = 'round'; pen.lineWidth = 4 * s;
    pen.beginPath(); pen.moveTo(x + 38 * s, y + 13 * s); pen.lineTo(x + 38 * s, y - 4 * s); pen.moveTo(x + 32 * s, y); pen.lineTo(x + 32 * s, y + 5 * s); pen.lineTo(x + 38 * s, y + 6 * s); pen.moveTo(x + 44 * s, y - 2 * s); pen.lineTo(x + 44 * s, y + 2 * s); pen.lineTo(x + 38 * s, y + 3 * s); pen.stroke();
  },
  thunder(pen, x, y, s) {
    peak(pen, x - 24 * s, y + 4 * s, 20 * s, 50 * s, '#57547f', '#8b88ad', '#dcdcf2');
    peak(pen, x + 28 * s, y + 5 * s, 17 * s, 36 * s, '#57547f', '#8b88ad');
    cloud(pen, x - 31 * s, y - 45 * s, 12 * s, '#4a4872ee'); bolt(pen, x - 36 * s, y - 40 * s, 17 * s);
    cloud(pen, x + 35 * s, y - 38 * s, 10 * s, '#4a4872ee'); bolt(pen, x + 39 * s, y - 33 * s, 13 * s);
  },
  silk(pen, x, y, s) {
    shape(pen, [[x - 46 * s, y + 6 * s], [x - 40 * s, y - 22 * s], [x - 20 * s, y - 36 * s], [x + 12 * s, y - 37 * s], [x + 38 * s, y - 24 * s], [x + 46 * s, y + 6 * s]], '#4d3d63', ink, 1.5);
    shape(pen, [[x - 24 * s, y + 6 * s], [x - 19 * s, y - 17 * s], [x, y - 27 * s], [x + 19 * s, y - 17 * s], [x + 24 * s, y + 6 * s]], '#160f26');
    pen.strokeStyle = '#ffffffb0'; pen.lineWidth = .9;
    for (const [cx, cy, dir] of [[-40, -22, 1], [40, -22, -1]] as const) {
      const ox = x + cx * s, oy = y + cy * s;
      for (const a of [-.2, .35, .9, 1.45]) { pen.beginPath(); pen.moveTo(ox, oy); pen.lineTo(ox + Math.cos(a) * 24 * s * dir, oy + Math.sin(a) * 24 * s); pen.stroke(); }
      for (const r of [9, 17]) { pen.beginPath(); for (const a of [-.2, .35, .9, 1.45]) pen.lineTo(ox + Math.cos(a) * r * s * dir, oy + Math.sin(a) * r * s); pen.stroke(); }
    }
  },
  dragon(pen, x, y, s) {
    wash(pen, x + 29 * s, y - 40 * s, 24 * s, '#dfe4ff', 'aa');
    pen.beginPath(); pen.arc(x + 29 * s, y - 40 * s, 12 * s, .35 * Math.PI, 1.65 * Math.PI, false); pen.bezierCurveTo(x + 25 * s, y - 45 * s, x + 25 * s, y - 35 * s, x + 34 * s, y - 29 * s); pen.fillStyle = '#fff6c8'; pen.fill(); pen.strokeStyle = ink; pen.lineWidth = 1; pen.stroke();
    peak(pen, x - 28 * s, y + 3 * s, 19 * s, 39 * s, '#7a7fb4', '#b3b9e2', '#f2f4ff');
    peak(pen, x + 33 * s, y + 6 * s, 14 * s, 22 * s, '#7a7fb4', '#b3b9e2', '#f2f4ff');
    crystal(pen, x + 17 * s, y + 16 * s, 11 * s);
  },
  eclipse(pen, x, y, s) {
    const cx = x, cy = y - 36 * s;
    wash(pen, cx, cy, 44 * s, '#ff6a3a', 'cc');
    disc(pen, cx, cy, 23 * s, 23 * s, '#ffd27a');
    disc(pen, cx + 2 * s, cy - s, 21 * s, 21 * s, '#1b1029');
    deadTree(pen, x - 36 * s, y + 8 * s, 27 * s); deadTree(pen, x + 37 * s, y + 6 * s, 22 * s);
    for (const [dx, dy, h] of [[-20, 14, 10], [24, 15, 8]] as const) shape(pen, [[x + (dx - 5) * s, y + dy * s], [x + dx * s, y + (dy - h) * s], [x + (dx + 5) * s, y + dy * s]], '#1e1630', '#a0466a', 1);
  },
};

function compass(pen: Pen, x: number, y: number, r: number) {
  pen.strokeStyle = '#7a4a1e'; pen.lineWidth = 1.2;
  disc(pen, x, y, r * 1.02, r * 1.02, '#fff3d4cc'); pen.stroke();
  pen.beginPath(); pen.arc(x, y, r * .72, 0, turn); pen.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * turn - Math.PI / 2, long = r * (i % 2 ? .78 : 1.28), side = r * .2;
    for (const [dir, color] of [[-1, '#c8641e'], [1, '#ffd873']] as const) shape(pen, [[x, y], [x + Math.cos(a + dir * .62) * side, y + Math.sin(a + dir * .62) * side], [x + Math.cos(a) * long, y + Math.sin(a) * long]], color, '#7a4a1e', .8);
  }
  pen.font = `900 ${Math.round(r * .55)}px sans-serif`; pen.fillStyle = '#7a3a10'; pen.textAlign = 'center'; pen.fillText('北', x, y - r * 1.42);
}

function ship(pen: Pen, x: number, y: number, s: number) {
  pen.strokeStyle = '#ffffffbb'; pen.lineWidth = 1.5 * s;
  for (const dy of [9, 13]) { pen.beginPath(); pen.moveTo(x - 30 * s, y + dy * s); pen.quadraticCurveTo(x - 10 * s, y + (dy - 4) * s, x + 16 * s, y + dy * s); pen.stroke(); }
  shape(pen, [[x - 17 * s, y - 2 * s], [x + 19 * s, y - 2 * s], [x + 11 * s, y + 8 * s], [x - 11 * s, y + 8 * s]], '#b5643a', ink, 1.2);
  pen.strokeStyle = ink; pen.beginPath(); pen.moveTo(x, y - 2 * s); pen.lineTo(x, y - 29 * s); pen.stroke();
  shape(pen, [[x + 2 * s, y - 28 * s], [x + 18 * s, y - 8 * s], [x + 2 * s, y - 6 * s]], '#fff9e8', ink, 1.1);
  shape(pen, [[x - 2 * s, y - 23 * s], [x - 14 * s, y - 7 * s], [x - 2 * s, y - 6 * s]], '#f1dfb8', ink, 1.1);
}

/** `width`×`height` 是整張畫布，`area` 是沒被首領頁蓋住、放地點的那一塊。 */
export function paintChart(canvas: HTMLCanvasElement, width: number, height: number, area: number, scale: number) {
  canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d')!;
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  const rand = dice(31), s = Math.min(area / 544, height / 390);
  const at = (boss: BossId): Point => [spots[boss][0] * area, spots[boss][1] * height];

  // 海：左下晴朗、右下黃昏、上方陰沉
  const sea = pen.createLinearGradient(0, height, area * .75, 0);
  sea.addColorStop(0, '#4fd0d6'); sea.addColorStop(.34, '#3aaed2'); sea.addColorStop(.62, '#5a7fc4'); sea.addColorStop(1, '#3f3a72');
  pen.fillStyle = sea; pen.fillRect(0, 0, width, height);
  const moods: readonly (readonly [number, number, number, string, string])[] = [
    [.05, .78, .38, '#8ff2dc', 'cc'], [.2, .4, .26, '#a6f0ee', '99'],
    [.55, .85, .34, '#ffab6a', 'ee'], [.82, .82, .3, '#ffc870', 'dd'], [.45, .66, .2, '#f79ac0', '88'],
    [.86, .4, .34, '#55508f', 'cc'], [.6, .18, .34, '#4c4a86', 'bb'], [.3, .08, .3, '#4a2350', 'ee'], [.36, .2, .16, '#c04a5a', '66'],
  ];
  for (const [x, y, r, color, alpha] of moods) wash(pen, x * area, y * height, r * area, color, alpha);
  // 水彩的深淺
  for (let i = 0; i < 130; i++) {
    const x = rand() * width, y = rand() * height, r = (12 + rand() * 46) * s;
    pen.globalAlpha = .05 + rand() * .05;
    shape(pen, blob(x, y, r, r * .55, rand, .5), rand() < .55 ? '#ffffff' : '#122a66');
  }
  pen.globalAlpha = 1;
  // 航海線和羅盤
  const rose: Point = [area * .915, height * .9];
  pen.strokeStyle = '#fff4cf24'; pen.lineWidth = 1;
  for (let i = 0; i < 16; i++) { const a = i / 16 * turn; pen.beginPath(); pen.moveTo(...rose); pen.lineTo(rose[0] + Math.cos(a) * width * 1.6, rose[1] + Math.sin(a) * width * 1.6); pen.stroke(); }
  // 手繪的波紋
  pen.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = rand() * width, y = rand() * height, w = (4 + rand() * 5) * s;
    pen.strokeStyle = rand() < .7 ? '#ffffff55' : '#14306a44'; pen.lineWidth = 1.2;
    pen.beginPath(); pen.moveTo(x - w, y); pen.quadraticCurveTo(x - w / 2, y - w * .55, x, y); pen.quadraticCurveTo(x + w / 2, y - w * .55, x + w, y); pen.stroke();
  }
  // 小礁島
  for (const [x, y, r, color] of [[.03, .6, 8, '#7fd07a'], [.27, .93, 11, '#7fd07a'], [.32, .5, 7, '#7fd07a'], [.53, .92, 7, '#c98a6a'], [.79, .93, 9, '#f3c36c'], [.66, .46, 8, '#77759c'], [.96, .72, 10, '#77759c'], [.68, .2, 6, '#8f95c4'], [.46, .11, 7, '#40324a'], [.95, .15, 9, '#665578']] as const) {
    pen.globalAlpha = .5; shape(pen, blob(x * area, y * height + 3, r * 1.9 * s, r * 1.1 * s, rand, .3), '#dffcf4'); pen.globalAlpha = 1;
    shape(pen, blob(x * area, y * height, r * 1.2 * s, r * .66 * s, rand, .35), '#e6d2a2', ink, 1);
    shape(pen, blob(x * area, y * height - 1.5 * s, r * .75 * s, r * .4 * s, rand, .35), color);
  }
  ship(pen, area * .27, height * .84, s);
  compass(pen, ...rose, 17 * s);
  // 由上往下畫，下面的島蓋住上面的
  for (const boss of (Object.keys(spots) as BossId[]).sort((a, b) => spots[a][1] - spots[b][1])) island(pen, ...at(boss), s, boss, dice(boss.length * 97 + Math.round(spots[boss][0] * 1000)));
  // 高空的雲層
  pen.globalAlpha = .5;
  for (const [x, y, r] of [[.45, .06, 20], [.93, .42, 17], [.68, .12, 13], [.14, .06, 24], [1.12, .2, 30]] as const) cloud(pen, x * area, y * height, r * s, '#c9c4ea');
  pen.globalAlpha = 1;
  // 紙紋與四周泛黃的邊
  for (let i = 0; i < width * height / 110; i++) {
    pen.fillStyle = rand() < .5 ? '#fff8dc18' : '#2a174012';
    pen.fillRect(rand() * width, rand() * height, 1 + rand(), 1 + rand());
  }
  const edge = pen.createRadialGradient(width / 2, height / 2, height * .45, width / 2, height / 2, width * .66);
  edge.addColorStop(0, '#f1dfb800'); edge.addColorStop(1, '#8a5a2a66');
  pen.fillStyle = edge; pen.fillRect(0, 0, width, height);
  // 羊皮紙的毛邊
  const border = (inset: number, jitter: number): Point[] => {
    const points: Point[] = [], step = 14;
    for (let x = inset; x < width - inset; x += step) points.push([x, inset + rand() * jitter]);
    for (let y = inset; y < height - inset; y += step) points.push([width - inset - rand() * jitter, y]);
    for (let x = width - inset; x > inset; x -= step) points.push([x, height - inset - rand() * jitter]);
    for (let y = height - inset; y > inset; y -= step) points.push([inset + rand() * jitter, y]);
    return points;
  };
  pen.beginPath();
  pen.rect(0, 0, width, height);
  border(5, 3).forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
  pen.closePath();
  pen.fillStyle = '#f1dfb8'; pen.fill('evenodd');
  trace(pen, border(8.5, 1)); pen.strokeStyle = '#9a5a1499'; pen.lineWidth = 1.2; pen.stroke();
}
