// 首領素材生產線：把拆好的零件、附加零件和海水做成圖集與對位資料，並輸出檢查圖。步驟說明在 art/bosses/README.md。
//   node scripts/art/boss.mjs crab
// 需要 ImageMagick。原始大圖不進版控，預設從主專案的 .scratch/anime-overhaul/ 讀，可用 --source 指定；
// 檢查圖預設放 .scratch/boss-check/，可用 --out 指定。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bossProblems } from './boss-check.mjs';
import { bleedColor } from './lib/clean.mjs';
import { polyMask, sd, ss } from './lib/geo.mjs';
import { blur1, clone, components, crop, drawAffine, load, magick, make, save, saveWebp } from './lib/img.mjs';
import { half } from './lib/register.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = resolve(option('--source') ?? join(main(), '.scratch/anime-overhaul')), out = resolve(option('--out') ?? join(root, '.scratch/boss-check'));
const stop = (list) => { console.error('先補齊再跑：\n - ' + list.join('\n - ')); process.exit(1); };
const id = args[0];
if (!id) stop(['要寫首領代號，例如 node scripts/art/boss.mjs crab']);
const files = Object.fromEntries(['boss', 'parts', 'stages'].map((k) => [k, `art/bosses/${id}/${k}.json`]));
const absent = Object.values(files).filter((f) => !existsSync(join(root, f)));
if (absent.length) stop(absent.map((f) => `沒有 ${f}`));
const data = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, JSON.parse(readFileSync(join(root, f), 'utf8'))]));
const bad = bossProblems(files, data, (path) => existsSync(join(source, path)));
if (bad.length) stop(bad);

const { boss: B, parts: { canvas: [W, H], parts }, stages: { stages } } = data, N = W * H, folder = join(source, B.folder);
const round = (v, n = 4) => +v.toFixed(n), lerp = (a, b, k) => a + (b - a) * k;
const base = load(join(folder, B.base)), order = [...parts].sort((a, b) => a.z - b.z);
/** 還沒處理過的零件，放回整張定稿的位置。 */
const placed = Object.fromEntries(order.map(({ id, box: [x, y, w, h] }) => {
  const im = make(W, H), p = load(join(folder, B.parts, id + '.png'));
  for (let j = 0; j < Math.min(h, p.h); j++) for (let i = 0; i < Math.min(w, p.w); i++) if (x + i < W && y + j < H) im.d.set(p.d.subarray((j * p.w + i) * 4, (j * p.w + i) * 4 + 4), ((y + j) * W + x + i) * 4);
  return [id, im];
}));

// ── 補零件 ──
const ink = B.ink ?? [34, 10, 26];
const paint = (im, i, color, k = 1) => { for (let c = 0; c < 3; c++) im.d[i * 4 + c] = lerp(im.d[i * 4 + c], color[c], k); };
/** 離定稿外框夠遠的地方。那裡的零件邊緣都是切出來的，外框則保持原樣。 */
const inner = (() => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = base.d[i * 4 + 3] / 255; const b = blur1(m, W, H, 3); for (let i = 0; i < N; i++) m[i] = ss(.93, .995, b[i]); return m; })();
/** 切口磨平、去掉碎屑，再沿切口補一條描邊，轉開時才不會看到毛邊。 */
function trim(whole) {
  // 只算零件附近，整張定稿一起算會慢十幾倍。
  const [x0, y0, w, h] = edges(whole).map((v, k) => v + (k < 2 ? -12 : 24)), im = crop(whole, x0, y0, w, h), n = w * h, a = new Float32Array(n), old = new Float32Array(n), cut = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = old[i] = im.d[i * 4 + 3] / 255; const x = x0 + i % w, y = y0 + ((i / w) | 0); cut[i] = x >= 0 && y >= 0 && x < W && y < H ? inner[y * W + x] : 0; }
  const soft = blur1(a, w, h, 2.6);
  for (let i = 0; i < n; i++) if (cut[i] > 0) a[i] = lerp(a[i], ss(.34, .66, soft[i]), cut[i]);
  for (let i = 0; i < n; i++) im.d[i * 4 + 3] = old[i] > .9 ? 255 : 0;
  bleedColor(im, 250, 8);
  for (let i = 0; i < n; i++) im.d[i * 4 + 3] = a[i] * 255;
  const { list, L } = components(im, 12), small = new Set(list.slice(1).filter((q) => q.n < 260).map((q) => q.id));
  for (let i = 0; i < n; i++) if (small.has(L[i])) { im.d[i * 4 + 3] = 0; a[i] = 0; }
  const near = blur1(a, w, h, 2.1);
  for (let i = 0; i < n; i++) if (a[i] > 0 && cut[i] > 0) paint(im, i, ink, .92 * cut[i] * ss(.93, .68, near[i]));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i, y = y0 + j; if (x >= 0 && y >= 0 && x < W && y < H) whole.d.set(im.d.subarray((j * w + i) * 4, (j * w + i) * 4 + 4), (y * W + x) * 4); }
}
const like = (im, i, [r, g, b], far) => im.d[i * 4 + 3] > 60 && Math.abs(im.d[i * 4] - r) + Math.abs(im.d[i * 4 + 1] - g) + Math.abs(im.d[i * 4 + 2] - b) < far;
/** 甲殼開口原本是一塊平的暗色，補成有深度的圓洞。 */
function socket(im, [cx, cy, R]) {
  for (let y = Math.floor(cy - R - 2); y < cy + R + 2; y++) for (let x = Math.floor(cx - R - 2); x < cx + R + 2; x++) {
    const i = y * W + x, dx = (x - cx) / R, dy = (y - cy) / R, d = Math.hypot(dx, dy);
    if (d > 1.05 || !like(im, i, [58, 14, 32], 46)) continue;
    const deep = ss(-.9, .8, dx * .45 + dy * .8);
    paint(im, i, [lerp(26, 74, deep), lerp(6, 20, deep), lerp(20, 46, deep)]);
    if (d > .84) paint(im, i, ink, .9 * ss(.84, .92, d));
  }
}
/** 補畫的平塗色塊改成三階明暗，和其他甲殼同一種上色。 */
function shade(im, { from, light, dark, toward: [tx, ty] }) {
  let lo = Infinity, hi = -Infinity;
  const spots = [];
  for (let i = 0; i < N; i++) if (like(im, i, from, 34)) { const t = (i % W) * tx + ((i / W) | 0) * ty; lo = Math.min(lo, t); hi = Math.max(hi, t); spots.push([i, t]); }
  for (const [i, t] of spots) { const k = (t - lo) / (hi - lo + 1); paint(im, i, k > .5 ? from.map((v, c) => lerp(v, light[c], ss(.62, .68, k))) : from.map((v, c) => lerp(v, dark[c], ss(.36, .30, k)))); }
}
/** 往被遮住的方向延伸：顏色取自最近的原有像素，越深越暗，外圍加描邊。 */
function extend(im, poly) {
  const m = polyMask([W, H], poly, { feather: 1.6 }), own = new Uint8Array(N), from = new Int32Array(N).fill(-1);
  let front = [];
  for (let i = 0; i < N; i++) { own[i] = im.d[i * 4 + 3] > 200 ? 1 : 0; if (own[i] && im.d[i * 4] + im.d[i * 4 + 2] > 120 && im.d[i * 4] < im.d[i * 4 + 2] * 1.35) { from[i] = i; front.push(i); } }
  const far = new Float32Array(N);
  while (front.length) { const next = []; for (const i of front) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && from[j] < 0 && (m[j] > 0 || own[j])) { from[j] = from[i]; far[j] = far[i] + 1; next.push(j); } front = next; }
  const ground = [0, 1, 2].map((c) => { const v = new Float32Array(N), w = new Float32Array(N); for (let i = 0; i < N; i++) if (from[i] >= 0) { v[i] = im.d[from[i] * 4 + c]; w[i] = 1; } const a = blur1(v, W, H, 7), b = blur1(w, W, H, 7); for (let i = 0; i < N; i++) a[i] = b[i] > .01 ? a[i] / b[i] : 0; return a; });
  for (let i = 0; i < N; i++) if (m[i] > 0 && !own[i] && from[i] >= 0) {
    const dim = lerp(.94, .62, Math.min(1, far[i] / 60)), edge = ss(7, 3, sd(poly, i % W + .5, ((i / W) | 0) + .5));
    for (let c = 0; c < 3; c++) im.d[i * 4 + c] = lerp(ground[c][i] * dim, ink[c], edge * .9);
    im.d[i * 4 + 3] = Math.max(im.d[i * 4 + 3], m[i] * 255);
  }
}
/** 從本體剪一片蓋在前面，讓延伸出來的底部有東西遮。上緣俐落，其他邊淡掉，所以疊回去看不出來。 */
function cover({ from, above, feather, poly }) {
  const m = polyMask([W, H], poly, { feather: 1.4 }), im = make(W, H), under = placed[from], z = order.find((p) => p.id === above).z, over = order.filter((p) => p.z > z && p.id !== above).map((p) => placed[p.id]);
  const xs = poly.map((p) => p[0]), left = Math.min(...xs), right = Math.max(...xs);
  for (let x = Math.floor(left); x < right; x++) {
    let low = 0;
    for (let y = 0; y < H; y++) if (m[y * W + x] > .5) low = y;
    for (let y = 0; y <= low; y++) {
      const i = y * W + x;
      if (!m[i]) continue;
      const other = over.some((q) => q.d[i * 4 + 3] > 8), src = other || base.d[i * 4 + 3] < 250 ? under : base;
      im.d.set(src.d.subarray(i * 4, i * 4 + 3), i * 4);
      im.d[i * 4 + 3] = m[i] * Math.min(1, (low - y) / feather, (x - left) / feather + .05, (right - x) / feather) * Math.min(255, src.d[i * 4 + 3]);
    }
  }
  return im;
}

// ── 光 ──
const unit = (v) => Math.min(1, Math.max(0, v));
/** 會發光的顏色。`glow` 沒寫是藍光；ice 只算冰最亮的面，公式和 boss.ts 的 ICE 相同；rose 是桃紅的寶石和刻紋，公式和 ROSE 相同；berry 給莓紅色甲殼的首領，只算最亮的桃紅，公式和 BERRY 相同；lamp 不看顏色，只有列在 `lamps` 的零件會亮，公式和 LAMP 相同；warm 是黃到橘，公式和 `src/game/bosses/boss.ts` 的 WARM 相同，紅屋頂、青苔、爪子都不算。 */
const cyan = B.glow === 'warm'
  ? (im, i) => { const [r, g, b, a] = im.d.subarray(i * 4, i * 4 + 4); return a / 255 * unit(((r - b) / 255 - .36) / .24) * unit((g / Math.max(r, 3) - .44) / .12) * unit(((r - g) / 255 + .01) / .05); }
  : B.glow === 'ice' ? (im, i) => { const [r, g, b, a] = im.d.subarray(i * 4, i * 4 + 4); return a / 255 * unit(((Math.min(g, b) - r) / 255 - .4) / .28) * unit((g / 255 - .7) / .2); }
  : B.glow === 'lamp' ? (im, i) => { const [r, g, , a] = im.d.subarray(i * 4, i * 4 + 4); return a / 255 * unit((Math.max(r, g) / 255 - .45) / .3); }
  : B.glow === 'rose' ? (im, i) => { const [r, g, b, a] = im.d.subarray(i * 4, i * 4 + 4); return a / 255 * unit((r / 255 - .72) / .16) * unit(((b - g * .62) / 255 - .2) / .16) * unit((b / 255 - .38) / .14); }
  : B.glow === 'berry' ? (im, i) => { const [r, g, b, a] = im.d.subarray(i * 4, i * 4 + 4); return a / 255 * unit((r / 255 - .87) / .08) * unit((b / 255 - .6) / .12) * unit(((Math.min(r, b + 31) - g) / 255 - .16) / .16); }
  : (im, i) => im.d[i * 4 + 3] / 255 * unit((Math.min(im.d[i * 4 + 1], im.d[i * 4 + 2]) - im.d[i * 4] - 25) / 70);
/** 發光的地方往外暈開的光，存成很小的一張。 */
function halo(im, bright = cyan) {
  const o = make(im.w, im.h), all = new Float32Array(im.w * im.h), lit = make(im.w, im.h);
  for (let i = 0; i < all.length; i++) lit.d[i * 4 + 3] = (all[i] = bright(im, i)) * 255;
  const [x0, y0, w, h] = edges(lit).map((v, k) => v + (k < 2 ? -66 : 132)), g = new Float32Array(w * h), at = (i) => { const x = x0 + i % w, y = y0 + ((i / w) | 0); return x >= 0 && y >= 0 && x < im.w && y < im.h ? y * im.w + x : -1; };
  for (let i = 0; i < g.length; i++) g[i] = at(i) < 0 ? 0 : all[at(i)];
  const a = blur1(g, w, h, 7), b = blur1(g, w, h, 22);
  for (let i = 0; i < g.length; i++) if (at(i) >= 0) o.d.set([255, 255, 255, Math.min(255, (a[i] * .6 + b[i] * .9) * 255)], at(i) * 4);
  return o;
}

// ── 附加零件 ──
const sheets = Object.fromEntries(Object.entries(B.sheets ?? {}).map(([k, f]) => [k, load(join(folder, f))]));
const piece = (name) => {
  const { sheet, box, keep } = B.pieces[name], im = crop(sheets[sheet], ...box);
  if (keep) for (let i = 0; i < im.w * im.h; i++) { const x = box[0] + i % im.w; if (x < keep[0] || x > keep[1]) im.d[i * 4 + 3] = 0; }
  return im;
};
/** 海水零件的底部原本是平切的。淡出去，融進腳下那一灘水。 */
const melt = (im, from) => { for (let i = 0; i < im.w * im.h; i++) im.d[i * 4 + 3] *= ss(1, from, (((i / im.w) | 0) + .5) / im.h); return im; };
/** 腳下的一灘水：俯視的橢圓，前緣是一瓣一瓣的泡沫，外圍一圈濕沙。 */
function swash(w = 1500, h = 190) {
  const im = make(w, h), cy = 74, widths = [118, 76, 142, 96, 64, 128, 88, 150, 70, 110, 134, 82, 104, 146, 92];
  // 每一瓣的寬窄不同；兩瓣交界稍微磨圓，才不會像刀切。
  const lobes = new Float32Array(w * 1);
  for (let x = 0, n = 0, from = 0; x < w; x++) { if (x - from >= widths[n % widths.length]) { from = x; n++; } const wide = widths[n % widths.length], p = (x - from + .5) / wide; lobes[x] = Math.sqrt(Math.max(0, 1 - (2 * p - 1) ** 2)) * wide * .13; }
  const edge = blur1(lobes, w, 1, 2.5), calm = blur1(lobes, w, 1, 26);
  const wave = (x, y) => (Math.sin(x * .021 + y * .05) + Math.sin(x * .047 - y * .03 + 1.7) * .6 + Math.sin(x * .011 + 4) * .8) / 2.4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + .5 - w / 2) / (w / 2), round = Math.max(0, 1 - u * u) ** .4, high = cy - 60 * round, low = cy + 74 * round;
    const front = low + edge[x] * round - y, back = (y - high) * 1.6, inside = Math.min(front, back), deep = Math.min(low + calm[x] * round - y, back);
    if (inside < -12) continue;
    const o = (y * w + x) * 4, foam = 6.5 + 4.5 * wave(x, y), a = ss(-1, 1, inside), depth = ss(6, 70, deep);
    // 泡沫後面再一條斷斷續續、粗細不一的白線
    const thick = 3.4 * Math.max(0, wave(x * 1.6 + 90, 30) + .35), white = Math.max(ss(foam + 1, foam - 1, inside), thick ? ss(thick + .8, thick - .8, Math.abs(deep - 27 - 6 * wave(x * .8, 0))) : 0);
    const wet = .24 * ss(-12, -1, inside), full = a * lerp(lerp(.72, .93, depth), 1, white), alpha = full + wet * (1 - full);
    const water = [lerp(112, 20, depth), lerp(222, 122, depth), lerp(232, 204, depth)];
    for (let c = 0; c < 3; c++) im.d[o + c] = (lerp(water[c], [250, 254, 255][c], white) * full + [92, 58, 92][c] * wet * (1 - full)) / Math.max(.001, alpha);
    im.d[o + 3] = alpha * 255 * ss(0, .04, 1 - Math.abs(u));
  }
  return im;
}
/** 零件圖 → 定稿座標。 */
const matrix = ({ at: [X, Y], scale, rot = 0, flip, flat = 1 }, w, h, middle, pin) => {
  const r = rot * Math.PI / 180, c = Math.cos(r) * scale, s = Math.sin(r) * scale, f = flip ? -1 : 1, px = pin ? w * pin[0] : w / 2, py = pin ? h * pin[1] : middle ? h / 2 : h;
  // flat：平躺在地上的東西上下再壓扁幾倍（只用在沒有轉角度的）
  return [c * f, s * f, -s * flat, c * flat, X - c * f * px + s * flat * py, Y - s * f * px - c * flat * py];
};
const inverse = ([a, b, c, d, e, f]) => { const D = a * d - b * c; return [d / D, -b / D, -c / D, a / D, (c * f - d * e) / D, (b * e - a * f) / D]; };

// ── 收集要排進圖集的圖，以及由後往前的零件 ──
const images = [], add = (im, density = 1, rect = edges(im)) => { if (!rect) throw Error('切出來是空的'); images.push({ im, density, rect }); return images.length - 1; };
function edges(im, th = 2) {
  let x0 = im.w, y0 = im.h, x1 = -1, y1 = -1;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.d[(y * im.w + x) * 4 + 3] > th) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : [x0 - 2, y0 - 2, x1 - x0 + 5, y1 - y0 + 5];
}
const lamps = new Set(B.glow === 'lamp' ? B.lamps : []), lamp = (name) => lamps.has(name) ? { lamp: true } : {};
const layers = [], put = (layer) => layers.push(layer), made = {};
const glow = (owner, name, im, pivot, more = {}) => put({ id: `${name}-glow`, parent: owner, pivot, kind: 'glow', skin: true, image: add(halo(im), .25), ...more });
for (const p of order) {
  const im = made[p.id] = clone(placed[p.id]);
  // 拆圖時留下的殘線先擦掉。後面會再延伸的零件等描完邊才擦，接縫才不會多一條線
  const wipe = () => { for (const poly of B.erase?.[p.id] ?? []) { const m = polyMask([W, H], poly, { feather: .8 }); for (let i = 0; i < N; i++) im.d[i * 4 + 3] *= 1 - m[i]; } };
  if (!B.extend?.[p.id]) wipe();
  if (p.id !== 'body' && !B.skip?.includes(p.id) && !B.clean?.includes(p.id)) trim(im);
  for (const s of B.sockets?.[p.id] ?? []) socket(im, s);
  // 夾在接縫裡的亮邊塗成描邊的顏色
  for (const poly of B.blot?.[p.id] ?? []) { const m = polyMask([W, H], poly, { feather: .8 }); for (let i = 0; i < N; i++) if (m[i] > 0 && im.d[i * 4] + im.d[i * 4 + 1] + im.d[i * 4 + 2] > 230) paint(im, i, ink, m[i]); }
  if (B.flats?.[p.id]) shade(im, B.flats[p.id]);
  if (B.extend?.[p.id]) { wipe(); extend(im, B.extend[p.id]); }
}
/** 整張都算光：日月記號、日輪月輪。 */
const whole = (im, i) => im.d[i * 4 + 3] / 255;
/** 日月記號：零件旁邊的 <零件>.<記號>.png，貼在零件上，另外帶一圈光。`holes` 是光照不到的圓洞（核心中間）。 */
const sign = (p) => {
  const key = B.signs?.[p.id];
  if (!key) return;
  const im = make(W, H), src = load(join(folder, B.parts, `${p.id}.${key}.png`)), [x, y] = p.box;
  for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) if (x + i < W && y + j < H) im.d.set(src.d.subarray((j * src.w + i) * 4, (j * src.w + i) * 4 + 4), ((y + j) * W + x + i) * 4);
  put({ id: `${p.id}-${key}`, parent: p.id, pivot: p.pivot, skin: true, sign: key, image: add(im) });
  const light = halo(im, whole), hole = B.holes?.[p.id];
  if (hole) for (let i = 0; i < N; i++) light.d[i * 4 + 3] *= ss(hole[2] - 2, hole[2] + 3, Math.hypot(i % W - hole[0], ((i / W) | 0) - hole[1]));
  put({ id: `${p.id}-${key}-glow`, parent: p.id, pivot: p.pivot, kind: 'glow', skin: true, sign: key, image: add(light, .25) });
};
/** 附加零件背後的一圈光：四周多留 70 像素。 */
const halos = {}, ring = (name) => halos[name] ??= (() => { const { box: [bx, by, w, h] } = B.pieces[name], from = piece(name), im = make(w + 140, h + 140); for (let j = 0; j < h; j++) im.d.set(from.d.subarray(j * w * 4, (j + 1) * w * 4), ((j + 70) * im.w + 70) * 4); return add(halo(im, (q, i) => { const o = i * 4; return q.d[o + 3] / 255 * ss(110, 200, Math.max(q.d[o], q.d[o + 1], q.d[o + 2])); }), .25); })();
const drawn = {};
for (const st of stages) for (const k of ['behind', 'front']) for (const q of st[k] ?? []) drawn[q.p] ??= add(B.pieces[q.p].water && q.p !== 'ripple' && !B.pieces[q.p].whole ? melt(piece(q.p), q.p === 'chop' ? .62 : .84) : piece(q.p), B.pieces[q.p].density ?? 1);
const wet = B.water !== false, pool = wet ? add(swash(), .8) : null;
/** 地上那灘水多大、在哪裡：蓋住這一階所有海水零件的底部。 */
const pools = { 1: [790, 928, .92, .62], 2: [800, 948, 1.12, .92], 3: [800, 956, 1.2, 1.05], 4: [800, 968, 1.25, 1.2] };
/** 會亮的附加零件外圍那圈光：四周留白再暈開，跟著同一個根部長出來。 */
const shines = {}, aura = (q, layer) => {
  if (!lamps.has(q.p)) return [];
  const pad = 80, src = piece(q.p);
  shines[q.p] ??= add(halo(crop(src, -pad, -pad, src.w + pad * 2, src.h + pad * 2)), .25);
  const [a, b, c, d, e, f] = layer.map;
  return [{ ...layer, id: `${layer.id}-glow`, kind: 'glow', image: shines[q.p], map: [a, b, c, d, e - (a + c) * pad, f - (b + d) * pad] }];
};
const extras = (st, water, on) => (st.behind ?? []).flatMap((q, n) => {
  const { box: [, , w, h], water: wet, pin } = B.pieces[q.p];
  const { sign, halo: lit } = B.pieces[q.p], own = { parent: water ? null : q.on, pivot: q.at, ...sign ? { sign } : {}, forms: [st.id - 1] }, map = matrix(q, w, h, false, pin);
  if (!!wet !== water || !water && !on.includes(q.on)) return [];
  const layer = { id: `form${st.id}-${q.p}-${n}`, ...own, kind: water ? 'water' : undefined, flat: q.flat ? true : undefined, image: drawn[q.p], map, ...lamp(q.p) };
  return [...aura(q, layer), ...lit && !water ? [{ id: `form${st.id}-${q.p}-aura-${n}`, ...own, kind: 'glow', image: ring(q.p), map: [...map.slice(0, 4), map[4] - 70 * (map[0] + map[2]), map[5] - 70 * (map[1] + map[3])] }] : [], layer];
});
for (const st of stages) {
  const [x, y, kx, ky] = pools[st.id];
  if (wet) put({ id: `form${st.id}-pool`, parent: null, pivot: [x, y], kind: 'water', flat: true, forms: [st.id - 1], image: pool, map: [kx, 0, 0, ky, x - 750 * kx, y - 74 * ky] });
  for (const layer of extras(st, true)) put(layer);
}
put({ id: 'feet', parent: null, pivot: [0, 0], kind: 'feet' });
const bigArm = order.find((p) => p.id === 'shoulder')?.id, held = B.held ?? ['big-claw', 'big-fore', 'big-upper-arm'];
for (const st of stages) for (const layer of extras(st, false, order.map((p) => p.id).filter((k) => !held.includes(k)))) put(layer);
const cracks = (p) => { for (const st of stages) (st.crack ?? []).forEach((q, n) => {
  if (q.on !== p.id) return;
  const src = piece(q.p), im = make(W, H);
  drawAffine(im, src, inverse(matrix(q, src.w, src.h, true)), { ss: 2 });
  for (let i = 0; i < N; i++) im.d[i * 4 + 3] *= made[p.id].d[i * 4 + 3] / 255;
  const id = `form${st.id}-${q.p}-crack-${n}`, more = { forms: [st.id - 1] };
  put({ id, parent: p.id, pivot: q.at, skin: true, image: add(im), ...more, ...lamp(q.p) });
  glow(p.id, id, im, q.at, more);
}); };
for (const p of order) {
  if (p.id === bigArm) for (const st of stages) for (const layer of extras(st, false, held)) put(layer);
  put({ id: p.id, name: p.name, parent: p.parent, pivot: p.pivot, image: add(made[p.id]), ...lamp(p.id) });
  if (B.glowing?.includes(p.id)) glow(p.id, p.id, made[p.id], p.pivot);
  sign(p);
  cracks(p);
  // 不是水的前景零件（藤蔓、花）長在這一件上面，跟著它動
  for (const st of stages) (st.front ?? []).forEach((q, n) => { const { box: [, , w, h], water, pin, sign: mark } = B.pieces[q.p]; if (water || q.on !== p.id) return; const layer = { id: `form${st.id}-${q.p}-front-${n}`, parent: q.on, pivot: q.at, ...mark ? { sign: mark } : {}, forms: [st.id - 1], image: drawn[q.p], map: matrix(q, w, h, false, pin), ...lamp(q.p) }; for (const one of [...aura(q, layer), layer]) put(one); });
  for (const c of B.covers ?? []) if (c.above === p.id) put({ id: c.id, name: c.name, parent: c.from, pivot: order.find((q) => q.id === c.from).pivot, skin: true, image: add(cover(c)) });
}
for (const st of stages) (st.front ?? []).forEach((q, n) => { const { box: [, , w, h], water } = B.pieces[q.p]; if (water) put({ id: `form${st.id}-${q.p}-front-${n}`, parent: null, pivot: q.at, kind: 'water', forms: [st.id - 1], image: drawn[q.p], map: matrix(q, w, h) }); });
{ // 腳下的接觸陰影：一塊柔邊的橢圓，每隻腳各用一次
  const im = make(128, 48);
  for (let i = 0; i < 128 * 48; i++) { const d = Math.hypot((i % 128 - 63.5) / 62, (((i / 128) | 0) - 23.5) / 22); im.d.set([44, 20, 52, 255 * ss(1, .15, d) * .62], i * 4); }
  layers.find(({ kind }) => kind === 'feet').image = add(im);
}

// ── 打包 ──
const width = 2048, gap = 10, items = images.map(({ im, density, rect }) => ({ im, density, rect, w: Math.ceil(rect[2] * density), h: Math.ceil(rect[3] * density) }));
let x = gap, y = gap, row = 0;
for (const item of [...items].sort((a, b) => b.h - a.h)) {
  if (item.w + gap * 2 > width) throw Error(`有一張圖寬 ${item.w}，圖集只有 ${width}，把 density 調小`);
  if (x + item.w + gap > width) { x = gap; y += row + gap; row = 0; }
  [item.x, item.y] = [x, y];
  x += item.w + gap; row = Math.max(row, item.h);
}
const height = Math.ceil((y + row + gap) / 8) * 8, atlas = make(width, height);
for (const { im, rect, x, y, w, h } of items) drawAffine(atlas, im, [rect[2] / w, 0, 0, rect[3] / h, rect[0] - x * rect[2] / w, rect[1] - y * rect[3] / h], { ss: rect[2] / w > 1.3 ? 4 : w === rect[2] ? 1 : 3, box: [x, y, x + w, y + h] });
const path = join(root, 'src/assets/bosses', id);
mkdirSync(path, { recursive: true });
// 只補幾乎透明的地方；門檻再高，淡出的水底會被抹成一塊一塊。
saveWebp(join(path, 'full.webp'), bleedColor(clone(atlas), 12, 9), 90);
saveWebp(join(path, 'small.webp'), bleedColor(half(atlas), 12, 5), 90);
const lines = (value) => '{\n' + Object.entries(value).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && typeof v[0] === 'object' ? '[\n    ' + v.map((q) => JSON.stringify(q)).join(',\n    ') + '\n  ]' : JSON.stringify(v)}`).join(',\n') + '\n}\n';
const layout = layers.map(({ image, map, ...rest }) => { const { rect, x, y, w, h } = items[image]; return { ...rest, rect, at: [x / width, y / height, w / width, h / height].map((v) => round(v, 6)), ...map ? { map: map.map((v) => round(v, 4)) } : {} }; });
writeFileSync(join(path, 'layout.json'), lines({ name: B.name, canvas: [W, H], grades: stages.map(({ name, grade, glow, sign }) => ({ name, grade, glow, ...sign ? { sign } : {} })), parts: layout }));
writeFileSync(join(path, 'asset.json'), lines({
  id: `bosses/${id}`, use: `${B.name}的零件、四階段附加物${wet ? '與腳下的海水' : ''}`, scene: 'battle', kind: 'image',
  files: { full: { file: 'full.webp', width, height }, small: { file: 'small.webp', width: width >> 1, height: height >> 1 }, layout: { file: 'layout.json' } },
  source: { kind: 'original', method: '本機 Codex 內建生圖，用 scripts/art/boss.mjs 補零件、排成圖集後壓縮', record: `art/bosses/${id}/record.json` },
  license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
}));
console.log(`bosses/${id}`, `${width}x${height}`, `${layout.length} 層`, ['full.webp', 'small.webp', 'layout.json'].map((f) => `${f} ${(statSync(join(path, f)).size / 1024).toFixed(0)} KB`).join('、'));

// ── 檢查圖 ──
mkdirSync(out, { recursive: true });
const again = make(W, H);
for (const { kind, forms, image, map } of layers) if (kind !== 'glow' && !forms && !map && kind !== 'feet') drawAffine(again, images[image].im, [1, 0, 0, 1, 0, 0], { ss: 1 });
const diff = make(W, H);
let all = 0, wrong = 0;
for (let i = 0; i < N; i++) {
  const o = i * 4, a = base.d[o + 3] / 255, b = again.d[o + 3] / 255;
  let e = 0;
  for (let c = 0; c < 3; c++) e = Math.max(e, Math.abs(base.d[o + c] * a - again.d[o + c] * b));
  if (a > .5) { all++; if (e > 40) wrong++; }
  diff.d.set([Math.min(255, 40 + e * 3), a > .3 ? 60 : 30, a > .3 ? 80 : 40, 255], o);
}
const file = (name) => join(out, name);
save(file('組裝.png'), again); save(file('差異.png'), diff); save(file('圖集.png'), atlas);
magick(['-background', '#7fd08a', '(', join(folder, B.base), '-flatten', ')', '(', file('組裝.png'), '-flatten', ')', file('差異.png'), '+append', file(`${id}-定稿｜組裝｜差異.png`)]);
const shown = order.filter((p) => !B.skip?.includes(p.id)).map((p) => { save(file(`零件-${p.id}.png`), crop(made[p.id], ...edges(made[p.id]))); return file(`零件-${p.id}.png`); });
magick(['montage', ...shown, '-background', '#7fd08a', '-geometry', '+10+10', '-tile', '9x', file(`${id}-零件.png`)]);
console.log(`和定稿不同的像素 ${(100 * wrong / all).toFixed(2)}%，檢查圖在 ${out}`);
