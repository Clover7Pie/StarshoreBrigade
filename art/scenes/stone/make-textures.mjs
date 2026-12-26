// 把浮空岩島的主構圖拆成遊戲貼圖。用法：node art/scenes/stone/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：stone/concept-r1.png（主構圖）、reef/sky-fair.png（借雲）、reef/sky-storm.png（暴風天改色）。
// 會寫出 src/assets/scenes/stone-*，以及 src/game/stage/sets/stone/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 固定的亂數，重跑會得到一樣的圖。 */
let state = 11;
const random = () => (state = state * 16807 % 2147483647) / 2147483647;

function read(name) {
  const file = join(source, name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number);
  return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) };
}
const blank = (w, h) => ({ w, h, data: Buffer.alloc(w * h * 4) });
const resize = ({ w, h, data }, W, H) => ({ w: W, h: H, data: magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', '-filter', 'Lanczos', '-resize', `${W}x${H}!`, '-depth', '8', 'rgba:-'], data) });

/** 透明處補上旁邊的顏色，縮小取樣時邊緣才不會帶黑邊或白邊。 */
function bleed({ w, h, data }, rounds) {
  let edge = [];
  const filled = new Uint8Array(w * h), near = p => [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w].filter(q => q >= 0 && q < w * h);
  for (let p = 0; p < w * h; p++) if (data[p * 4 + 3] > 0) filled[p] = 1; else data.fill(0, p * 4, p * 4 + 3);
  for (let p = 0; p < w * h; p++) if (filled[p] && near(p).some(q => !filled[q])) edge.push(p);
  for (let i = 0; i < rounds; i++) {
    const next = [];
    for (const p of edge) for (const q of near(p)) if (!filled[q]) { filled[q] = 1; data.copy(data, q * 4, p * 4, p * 4 + 3); next.push(q); }
    edge = next;
  }
}
function webp({ w, h, data }, folder, file, width, quality, alpha = true) {
  mkdirSync(join(root, 'src/assets/scenes', folder), { recursive: true });
  const out = join(root, 'src/assets/scenes', folder, file), height = Math.round(h * width / w);
  magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', ...alpha ? [] : ['-alpha', 'off'], '-resize', `${width}x${height}!`, '-quality', String(quality),
    '-define', 'webp:method=6', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=92', '-strip', out], data);
  console.log(folder + '/' + file, `${width}x${height}`, (statSync(out).size / 1024).toFixed(0) + ' KB');
}

const concept = read('stone/concept-r1.png'), fluff = read('reef/sky-fair.png');

// ── 每一列天空本來的顏色 ──
/** 從沒有雲、沒有島的幾欄取每一列的中位數，再上下抹平。天空的底色和去背都用這一份，合回去才會一點痕跡都沒有。 */
function gradient({ w, data }, columns, to) {
  const rows = Array.from({ length: to }, (_, y) => [0, 1, 2].map(c => { const list = columns.flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => data[(y * w + a + i) * 4 + c])).sort((a, b) => a - b); return list[list.length >> 1]; }));
  return rows.map((_, y) => [0, 1, 2].map(c => { let sum = 0, weight = 0; for (let k = -14; k <= 14; k++) { const row = rows[clamp(y + k, 0, to - 1)], v = 15 - Math.abs(k); sum += row[c] * v; weight += v; } return sum / weight; }));
}
const horizon = 474, air = gradient(concept, [[780, 960], [1215, 1300]], horizon + 1);

/** 從天空取下一朵雲：比底色白多少，就是多不透明。 */
function puff(from, sky, [x, y, w, h], white = [255, 253, 253]) {
  const out = blank(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = ((y + j) * from.w + x + i) * 4, q = (j * w + i) * 4, base = sky[y + j];
    // 框的四邊收掉，隔壁的雲不會被切出一條直線
    const inside = smooth(0, 10, Math.min(i, w - 1 - i, j, h - 1 - j)), a = clamp((from.data[p] - base[0] - 3) / Math.max(20, white[0] - base[0])) * inside;
    for (let c = 0; c < 3; c++) out.data[q + c] = a > .02 ? clamp((from.data[p + c] - base[c] * (1 - a)) / a, 0, 255) : white[c];
    out.data[q + 3] = a * 255;
  }
  return out;
}
/** 疊上去。 */
function lay(target, part, X, Y, strength = 1) {
  for (let j = 0; j < part.h; j++) for (let i = 0; i < part.w; i++) {
    const x = X + i, y = Y + j; if (x < 0 || y < 0 || x >= target.w || y >= target.h) continue;
    const q = (j * part.w + i) * 4, p = (y * target.w + x) * 4, a = part.data[q + 3] / 255 * strength, under = target.data[p + 3] / 255, all = a + under * (1 - a);
    if (!a) continue;
    for (let c = 0; c < 3; c++) target.data[p + c] = (part.data[q + c] * a + target.data[p + c] * under * (1 - a)) / all;
    target.data[p + 3] = all * 255;
  }
}
const flop = ({ w, h, data }) => { const out = blank(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.copy(out.data, (y * w + x) * 4, (y * w + w - 1 - x) * 4, (y * w + w - x) * 4); return out; };
const scaled = (part, k) => resize(part, Math.round(part.w * k), Math.round(part.h * k));

// ── 晴天：只有漸層和重新擺過的薄雲，沒有島、沒有燈籠，也沒有左上角的光暈 ──
{
  const w = 1672, h = 560, sky = blank(w, h);
  for (let y = 0; y < h; y++) {
    const at = y / h * (horizon - 1), low = Math.floor(at), mix = at - low;
    for (let x = 0; x < w; x++) { const p = (y * w + x) * 4; for (let c = 0; c < 3; c++) sky.data[p + c] = clamp(air[low][c] * (1 - mix) + air[low + 1][c] * mix + random() - .5, 0, 255); sky.data[p + 3] = 255; }
  }
  const clear = gradient(fluff, [[850, 960]], 700);
  // 主構圖左邊有光暈，底色和右邊不同，只取右邊的雲
  const right = puff(concept, air, [1326, 62, 262, 72]), thin = puff(concept, air, [1268, 150, 120, 34]), side = puff(concept, air, [1514, 206, 158, 44]);
  const wisp = puff(fluff, clear, [54, 108, 620, 136]), swift = puff(fluff, clear, [976, 286, 226, 48]), sweep = puff(fluff, clear, [1130, 108, 500, 162]);
  for (const [part, x, y, k, strength] of [[wisp, 60, 34, .9, .8], [sweep, 1010, 20, .95, .8], [flop(right), 430, 214, 1.05, 1], [right, 1240, 236, 1, 1], [thin, 860, 300, 1.2, .9], [flop(side), 110, 292, 1.1, .95], [side, 1480, 372, 1.05, .9], [side, 640, 404, .85, .8], [flop(right), 210, 420, .7, .85], [flop(thin), 1120, 424, 1.1, .8], [swift, 960, 180, .8, .7]]) lay(sky, scaled(part, k), x, y, strength);
  webp(sky, 'stone-sky-fair', 'full.webp', w, 94, false);
  webp(sky, 'stone-sky-fair', 'small.webp', 1152, 92, false);
}

// ── 惡劣天：暴風天左右翻面，換成土黃和紫的色調，雲洞還是在正中間附近 ──
{
  const sheet = read('reef/sky-storm.png'), h = 560, sky = flop({ w: sheet.w, h, data: sheet.data.subarray(0, h * sheet.w * 4) });
  const tones = [[0, [44, 38, 72]], [.30, [78, 66, 112]], [.46, [122, 100, 140]], [.62, [184, 146, 150]], [.78, [242, 198, 150]], [1, [255, 236, 202]]];
  for (let p = 0; p < sky.data.length; p += 4) {
    const [r, g, b] = sky.data.subarray(p, p + 3), light = clamp(((r * .4 + g * .4 + b * .2) / 255 - .16) / .70), i = tones.findIndex(([at]) => at >= light), [a, one] = tones[Math.max(0, i - 1)], [z, two] = tones[Math.max(1, i)], k = clamp((light - a) / (z - a));
    for (let c = 0; c < 3; c++) sky.data[p + c] = (one[c] + (two[c] - one[c]) * k) * .80 + sky.data[p + c] * .20;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < 5; x++) for (const [bad, good] of [[x, 5], [sky.w - 1 - x, sky.w - 6]]) sky.data.copy(sky.data, (y * sky.w + bad) * 4, (y * sky.w + good) * 4, (y * sky.w + good) * 4 + 4);
  webp(sky, 'stone-sky-storm', 'full.webp', 1672, 93, false);
  webp(sky, 'stone-sky-storm', 'small.webp', 1152, 90, false);
}

// ── 雲海：三條可以左右重複的長帶，由遠到近越來越蓬 ──
{
  const W = 2048, gap = 10;
  /** 積雲：沿著亮邊找出雲頂的輪廓，輪廓底下全部留著。guide 是雲頂大概的走向，免得認到後面那朵雲。 */
  const heap = (x, y, w, h, guide) => {
    const out = blank(w, h), tops = Array.from({ length: w }, (_, i) => {
      const X = x + i, k = Math.max(1, guide.findIndex(([at]) => at >= X)), [a, b] = guide[k - 1], [c, d] = guide[k], near = b + (d - b) * clamp((X - a) / (c - a));
      for (let Y = Math.round(near) - 16; Y < near + 22; Y++) if (fluff.data[(Y * fluff.w + X) * 4] > 238) return Y;
      return near + 6;
    });
    for (let i = 0; i < w; i++) {
      // 單獨跳掉的幾欄用旁邊的中位數補回來
      // 被畫面切掉的那一側順著圓弧收下來，不留直邊
      const edge = Math.min(i, w - 1 - i), bend = edge < 74 ? 1 - Math.sqrt(1 - ((74 - edge) / 74) ** 2) : 0, bump = 5 * Math.abs(Math.sin(edge * .16));
      const crest = tops.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b)[3] ?? tops[i], top = crest + bend * (y + h - 30 - crest) - (bend ? bump * (1 - bend) : 0);
      for (let j = 0; j < h; j++) { const p = ((y + j) * fluff.w + x + i) * 4, q = (j * w + i) * 4; fluff.data.copy(out.data, q, p, p + 3); out.data[q + 3] = 255 * clamp(y + j - top + .5) * smooth(0, 26, Math.min(i, w - 1 - i)) * smooth(h, h - 40, j); }
    }
    return out;
  };
  const big = heap(0, 584, 640, 200, [[0, 744], [60, 712], [150, 660], [170, 632], [240, 624], [296, 640], [320, 654], [372, 632], [430, 596], [490, 616], [508, 660], [520, 694], [560, 686], [612, 704], [622, 730], [640, 742]]);
  const mid = heap(470, 676, 560, 140, [[470, 806], [560, 796], [640, 760], [730, 720], [780, 690], [830, 696], [872, 726], [900, 738], [950, 742], [990, 766], [1030, 780]]);
  const tall = heap(1036, 548, 636, 236, [[1036, 766], [1110, 744], [1160, 714], [1200, 710], [1250, 722], [1290, 690], [1310, 660], [1384, 650], [1390, 624], [1440, 606], [1460, 570], [1510, 558], [1556, 574], [1600, 582], [1620, 620], [1636, 640], [1672, 632]]);
  const parts = { big, tall, mid, low: mid, gib: flop(big), llat: flop(tall), dim: flop(mid), wol: flop(mid) };
  const strips = [
    { h: 96, base: 66, list: [['mid', 0, 8, .5], ['wol', 210, 22, .6], ['dim', 380, 6, .52], ['low', 610, 20, .62], ['mid', 760, 14, .46], ['gib', 960, 0, .42], ['low', 1200, 22, .6], ['dim', 1340, 6, .52], ['wol', 1580, 20, .6], ['mid', 1720, 8, .5], ['low', 1920, 24, .5]] },
    { h: 190, base: 140, list: [['tall', -60, 0, .72], ['mid', 300, 62, .8], ['gib', 610, 26, .74], ['low', 1010, 70, .95], ['llat', 1190, 4, .72], ['dim', 1560, 58, .82], ['big', 1800, 34, .7], ['low', 322, 88, .6], ['wol', 1050, 74, .72]] },
    { h: 290, base: 220, list: [['gib', -120, 60, 1.05], ['tall', 420, 0, 1.12], ['dim', 1040, 108, 1.1], ['big', 1440, 44, 1.12], ['wol', 1000, 146, .95], ['low', 330, 150, .8]] },
  ];
  const h = strips.reduce((sum, strip) => sum + strip.h + gap, gap), sheet = blank(W, h), at = [];
  let y = gap;
  for (const { h: tallness, base, list } of strips) {
    const strip = blank(W, tallness);
    // 底下先鋪一層實心的雲，雲朵之間才不會露出縫
    for (let j = 0; j < tallness; j++) for (let x = 0; x < W; x++) { const top = base + 7 * Math.sin(x / W * Math.PI * 14) + 4 * Math.sin(x / W * Math.PI * 34 + 1), p = (j * W + x) * 4; strip.data.set([226, 230, 252], p); strip.data[p + 3] = 255 * smooth(top - 10, top + 14, j); }
    for (const [name, x, down, k] of list) { const part = scaled(parts[name], k); lay(strip, part, x, down); if (x < 0) lay(strip, part, x + W, down); else if (x + part.w > W) lay(strip, part, x - W, down); }
    // 下緣淡掉，融進底下的雲霧
    for (let j = 0; j < tallness; j++) { const k = smooth(tallness, tallness - (tallness - base) * .7, j); for (let x = 0; x < W; x++) strip.data[(j * W + x) * 4 + 3] *= k; }
    lay(sheet, strip, 0, y); at.push([y, tallness]); y += tallness + gap;
  }
  bleed(sheet, 8);
  webp(sheet, 'stone-clouds', 'full.webp', 2048, 84);
  webp(sheet, 'stone-clouds', 'small.webp', 1280, 80);
  var clouds = at.map(([top, tallness]) => ({ v: 1 - (top + tallness) / h, tall: tallness / h, ratio: tallness / W }));
}

// ── 浮島、石燈籠、矮石、草叢：從主構圖去背，放大一倍排成一張圖集 ──
/** 從框的邊往內淹：`open` 說這個像素是不是背景。淹得到的是背景，其餘是實物，邊緣留一像素柔邊。 */
function matte([x, y, w, h], open, { shape, soft, hole, sides = 'tlrb' } = {}) {
  const { data, w: W } = concept, out = blank(w, h), outside = new Uint8Array(w * h), todo = [];
  const at = (i, j) => ((y + j) * W + x + i) * 4, visit = (i, j) => { const q = j * w + i; if (i < 0 || j < 0 || i >= w || j >= h || outside[q] || !(open(data[at(i, j)], data[at(i, j) + 1], data[at(i, j) + 2], x + i, y + j) || shape && !shape(x + i, y + j))) return; outside[q] = 1; todo.push([i, j]); };
  for (let i = 0; i < w; i++) { if (sides.includes('t')) visit(i, 0); if (sides.includes('b')) visit(i, h - 1); }
  for (let j = 0; j < h; j++) { if (sides.includes('l')) visit(0, j); if (sides.includes('r')) visit(w - 1, j); }
  if (shape) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!shape(x + i, y + j)) visit(i, j);
  if (hole) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = at(i, j); if (hole(data[p], data[p + 1], data[p + 2], x + i, y + j)) visit(i, j); }
  while (todo.length) { const [i, j] = todo.pop(); visit(i + 1, j); visit(i - 1, j); visit(i, j + 1); visit(i, j - 1); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = (j * w + i) * 4, p = at(i, j);
    let solid = 0, sum = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = a || b ? a && b ? 1 : 2 : 4, I = clamp(i + a, 0, w - 1), J = clamp(j + b, 0, h - 1); sum += k; solid += outside[J * w + I] ? 0 : k; }
    let alpha = outside[j * w + i] ? 0 : clamp(solid / sum * 1.5 - .42);
    if (soft && outside[j * w + i]) alpha = soft(data[p], data[p + 1], data[p + 2], x + i, y + j);
    data.copy(out.data, q, p, p + 3);
    out.data[q + 3] = alpha * 255;
  }
  return out;
}
/** 留下最大的那一塊和夠大的碎塊，去掉零星雜點。 */
function tidy(part, least = 60) {
  const { w, h, data } = part, seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) if (!seen[s] && data[s * 4 + 3] > 40) {
    const group = [s]; seen[s] = 1;
    for (let k = 0; k < group.length; k++) for (const q of [group[k] - 1, group[k] + 1, group[k] - w, group[k] + w]) if (q >= 0 && q < w * h && !seen[q] && data[q * 4 + 3] > 40) { seen[q] = 1; group.push(q); }
    if (group.length < least) for (const q of group) data[q * 4 + 3] = 0;
  }
  return part;
}
const blue = (r, g, b) => b >= r + 1 && r > 150 || Math.min(r, g, b) > 222;
/** 島：和同一列兩側天空的顏色差不多就是背景；瀑布底下的水霧按濃淡留著，最下面淡掉。 */
function island([x, y, w, h], fade, falls = []) {
  const pouring = (X, Y) => Y > y + h * .3 && falls.some(([a, b]) => X > a && X < b);
  const { data, w: W } = concept, side = (j, from) => [0, 1, 2].map(c => { const list = Array.from({ length: 8 }, (_, k) => data[(j * W + from + k) * 4 + c]).sort((a, b) => a - b); return list[4]; });
  const base = Array.from({ length: h }, (_, j) => [side(y + j, x - 9), side(y + j, x + w + 1)]);
  const gap = (r, g, b, X, Y) => { const [one, two] = base[Y - y], k = (X - x) / w; return Math.max(...[r, g, b].map((v, c) => Math.abs(v - one[c] * (1 - k) - two[c] * k))); };
  const part = tidy(matte([x, y, w, h], (r, g, b, X, Y) => !pouring(X, Y) && gap(r, g, b, X, Y) < 20, { sides: 'tlr', hole: (r, g, b, X, Y) => !pouring(X, Y) && Y > y + h * .55 && gap(r, g, b, X, Y) < 9, soft: (r, g, b, X, Y) => Y < y + h * .72 ? 0 : clamp((gap(r, g, b, X, Y) - 3) / 26) }));
  for (let j = 0; j < h; j++) { const k = smooth(h, h - fade, j); for (let i = 0; i < w; i++) part.data[(j * w + i) * 4 + 3] *= k * smooth(0, 6, Math.min(i, w - 1 - i)); }
  return part;
}
const inside = points => (x, y) => { let hit = false; for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [a, b] = points[i], [c, d] = points[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) hit = !hit; } return hit; };
const green = (r, g, b) => !(g > r + 6 && g > b + 26);
const parts = {
  isle: island([312, 196, 394, 276], 26, [[413, 444], [584, 615]]), islet: island([976, 274, 224, 198], 24, [[1070, 1096]]), crag: island([154, 326, 84, 62], 2), chip: island([1314, 364, 84, 66], 2),
  lantern: matte([48, 412, 216, 136], blue, { sides: 'tlr', shape: inside([[40, 400], [280, 400], [280, 560], [48, 560], [51, 540], [54, 531], [60, 520], [67, 508], [68, 496], [70, 488], [60, 484], [58, 474], [66, 468], [66, 456], [40, 450]]) }),
  shrine: matte([1398, 412, 222, 136], blue, { sides: 'tlr', shape: inside([[1390, 400], [1640, 400], [1640, 450], [1602, 456], [1602, 468], [1610, 474], [1609, 484], [1599, 488], [1601, 500], [1604, 520], [1614, 530], [1618, 545], [1618, 560], [1390, 560]]) }),
  wall: matte([116, 488, 148, 58], blue, { sides: 'tr', shape: inside([[121, 480], [280, 480], [280, 560], [126, 560], [124, 530], [116, 520], [114, 506]]) }),
  ledge: matte([506, 510, 134, 27], blue, { sides: 'tlr' }), step: matte([798, 512, 120, 25], blue, { sides: 'tlr' }), slab: matte([1060, 513, 98, 24], blue, { sides: 'tlr' }), shelf: matte([1258, 520, 92, 18], blue, { sides: 'tlr' }),
  meadow: tidy(matte([1352, 815, 320, 72], green, { sides: 'tlb' })), grass: tidy(matte([0, 765, 214, 62], green, { sides: 'trb' })), sprig: tidy(matte([1500, 648, 134, 32], green)), tuft: tidy(matte([0, 846, 206, 50], green, { sides: 'trb' })),
};
// 立在地上的石頭：下緣咬成草尖的樣子，不留一條直線
for (const name of ['lantern', 'shrine', 'wall', 'ledge', 'step', 'slab', 'shelf']) {
  const { w, h, data } = parts[name];
  for (let i = 0; i < w; i++) { const end = h - 1 - 3.2 * Math.abs(Math.sin(i * .83) * Math.sin(i * .31 + 1)); for (let j = 0; j < h; j++) data[(j * w + i) * 4 + 3] *= clamp(end - j); }
  tidy(parts[name], 90);
}
// 草叢被畫面切掉的那一邊收成斜的，不留直線
for (const [name, dir] of [['meadow', -1], ['grass', 1], ['tuft', 1]]) {
  const { w, h, data } = parts[name];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const from = dir > 0 ? i : w - 1 - i, limit = 8 + 26 * (.5 + .5 * Math.sin(j * .55)) * (1 - j / h) + 14 * (1 - j / h); data[(j * w + i) * 4 + 3] *= smooth(limit - 2, limit + 1, from); }
}
{
  const width = 1600, gap = 10, pieces = Object.entries(parts).map(([name, part]) => {
    // 切到剛好，再放大一倍；邊線稍微收緊
    const { w, h, data } = part; let [l, t, r, b] = [w, h, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (data[(j * w + i) * 4 + 3] > 12) { l = Math.min(l, i); r = Math.max(r, i + 1); t = Math.min(t, j); b = Math.max(b, j + 1); }
    const tight = blank(r - l + 4, b - t + 2); for (let j = 0; j < b - t; j++) data.copy(tight.data, ((j + 2) * tight.w + 2) * 4, ((t + j) * w + l) * 4, ((t + j) * w + r) * 4);
    bleed(tight, 4);
    const W = tight.w * 2, H = tight.h * 2, big = magick(['-size', `${tight.w}x${tight.h}`, '-depth', '8', 'rgba:-', '-filter', 'Lanczos', '-resize', `${W}x${H}!`, '-channel', 'RGB', '-unsharp', '0x1.1+0.7+0.01', '+channel', '-channel', 'A', '-level', '18%,82%', '+channel', '-depth', '8', 'rgba:-'], tight.data);
    return { name, w: W, h: H, data: big };
  }).sort((a, b) => b.h - a.h);
  let x = gap, y = gap, tall = 0;
  for (const item of pieces) { if (x + item.w + gap > width) { x = gap; y += tall + gap; tall = 0; } item.X = x; item.Y = y; x += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil((y + tall + gap) / 4) * 4, atlas = blank(width, h);
  for (const { w, h: rows, data, X, Y } of pieces) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  bleed(atlas, 8);
  webp(atlas, 'stone-rocks', 'full.webp', width, 86);
  webp(atlas, 'stone-rocks', 'small.webp', 1024, 84);
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/stone/atlas.ts'), `// 由 art/scenes/stone/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${pieces.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;

/** 三條雲在圖上的位置：下緣、高度（0～1），以及高除以整條寬。由遠到近。 */
export const strips = [
${clouds.map(({ v, tall: high, ratio }) => `  { v: ${round(v)}, h: ${round(high)}, ratio: ${round(ratio)} },`).join('\n')}
] as const;
`);
}
