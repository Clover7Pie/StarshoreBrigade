// 把月冠海崖的圖做成遊戲貼圖。用法：node art/scenes/dragon/make-textures.mjs <放原始大圖的 art-src 資料夾> [plate|moon|props]
// 需要 ImageMagick。原始大圖不進版控：scenes/dragon/plate.png（海崖、海、石灰岩地）、bosses/dragon/final/ 的三顆月亮和碎塊、scenes/thunder/props.png（岩階、石塊、草，改成月光下的石灰岩色）。
// 會寫出 src/assets/scenes/dragon-*，以及 src/game/stage/sets/dragon/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2], only = process.argv[3];
if (!source) throw Error('請指定放原始大圖的 art-src 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
const blank = (w, h) => ({ w, h, data: Buffer.alloc(w * h * 4) });
const written = {};
function webp({ w, h, data }, folder, file, width, quality, alpha = true) {
  mkdirSync(join(root, 'src/assets/scenes', folder), { recursive: true });
  const out = join(root, 'src/assets/scenes', folder, file + '.webp'), height = Math.round(h * width / w);
  magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', ...alpha ? [] : ['-alpha', 'off'], '-resize', `${width}x${height}!`, '-quality', String(quality), '-define', 'webp:method=6', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=92', '-strip', out], data);
  (written[folder] ??= {})[file] = { file: file + '.webp', width, height };
  console.log(`${folder}/${file}.webp`, `${width}x${height}`, (statSync(out).size / 1024).toFixed(0) + ' KB');
}
const record = (folder, use) => writeFileSync(join(root, 'src/assets/scenes', folder, 'asset.json'), JSON.stringify({
  id: 'scenes/' + folder, use, scene: 'dragon', boss: 'dragon', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/dragon/record.json' },
  license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
}, null, 2) + '\n');
/** 透明處補上旁邊的顏色，縮小取樣時邊緣才不會帶黑邊。 */
function bleed({ w, h, data }, rounds) {
  let edge = [];
  const filled = new Uint8Array(w * h), near = p => [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w].filter(q => q >= 0 && q < w * h);
  for (let p = 0; p < w * h; p++) if (data[p * 4 + 3] > 150) filled[p] = 1;
  for (let p = 0; p < w * h; p++) if (filled[p] && near(p).some(q => !filled[q])) edge.push(p);
  for (let i = 0; i < rounds; i++) { const next = []; for (const p of edge) for (const q of near(p)) if (!filled[q]) { filled[q] = 1; data.copy(data, q * 4, p * 4, p * 4 + 3); next.push(q); } edge = next; }
}

// ── 主景：天上只能有一顆月亮，所以崖尖那彎白色月牙和畫死的月光都先拿掉，遊戲裡的月亮和光暈由程式畫 ──
if (!only || only === 'plate') {
  const plate = read('scenes/dragon/plate.png'), { w: W, h: H, data } = plate, was = Buffer.from(data), at = (x, y, k) => (y * W + x) * 4 + k;
  const inside = (list, x, y) => { let on = false; for (let i = 0, j = list.length - 1; i < list.length; j = i++) { const [a, b] = list[i], [c, d] = list[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
  // 1. 挖掉整個月牙和它下面一點的草，天空從四周平滑補進來（邊界固定、裡面反覆取平均）
  const hook = [[632, 372], [688, 356], [722, 318], [716, 256], [752, 256], [804, 300], [808, 350], [790, 398], [762, 446], [700, 446], [640, 446]], L = 600, R = 830, T = 240, B = 443;
  const hole = []; for (let y = T; y < B; y++) for (let x = L; x < R; x++) if (inside(hook, x, y)) hole.push([x, y]);
  const open = new Set(hole.map(([x, y]) => y * W + x));
  // 起點：同一列左右兩邊的天空拉直線；左邊碰到草的列，改用右邊的顏色
  const edge = y => { let b = 640; while (open.has(y * W + b) && b < R) b++; let l = 0, r = 0; for (let x = 600; x < R; x++) if (open.has(y * W + x)) { l ||= x - 1; r = x + 1; } return [l, r]; };
  for (let y = T; y < B; y++) { const [l, r] = edge(y); if (!l) continue; const from = y > 368 ? r : l; for (let x = l + 1; x < r; x++) if (open.has(y * W + x)) for (let k = 0; k < 3; k++) data[at(x, y, k)] = was[at(from, y, k)] + (was[at(r, y, k)] - was[at(from, y, k)]) * (x - l) / (r - l); }
  // 雲絲碰到洞口會拖出橫線，上下抹開
  const field = [0, 1, 2].map(k => Float32Array.from({ length: W * (B + 1) }, (_, p) => data[p * 4 + k]));
  for (let round = 0; round < 260; round++) for (const f of field) for (const [x, y] of hole) { const p = y * W + x, low = y + 1 < B && open.has(p + W) ? p + W : p, left = open.has(p - 1) || y < 366 ? p - 1 : p; f[p] = (f[left] + f[p + 1] + f[p - W] + f[low]) / 4; }
  for (const [x, y] of hole) for (let k = 0; k < 3; k++) data[at(x, y, k)] = field[k][y * W + x];
  // 2. 崖頂收成和旁邊一樣的平頂：前面那座海崖右端的草皮和白岩搬過來
  const cap = [[618, 392], [650, 383], [706, 378], [738, 380], [751, 386], [754, 395], [751, 408], [745, 422], [740, 440], [737, 462], [735, 500], [620, 500]], dx = 303, dy = 97;
  for (let y = 370; y < 500; y++) for (let x = 612; x < 770; x++) {
    let a = 0; for (const [i, j] of [[0, 0], [.5, 0], [0, .5], [.5, .5]]) a += inside(cap, x + i, y + j) / 4;
    if (!a) continue;
    // 上半用搬來的，往下、往左慢慢接回原本的岩壁
    const own = Math.max(smooth(424, 446, y), smooth(652, 622, x)), sx = clamp(x - dx, 0, 455), sy = y - dy;
    const lost = open.has(y * W + x) && y < 400;
    for (let k = 0; k < 3; k++) { const v = was[at(sx, sy, k)] + (was[at(x, y, k)] - was[at(sx, sy, k)]) * (lost ? smooth(652, 622, x) : own); data[at(x, y, k)] = data[at(x, y, k)] * (1 - a) + v * a; }
  }
  // 3. 天上那團月光：把底色換成兩邊夜空的顏色，雲和星星（比附近亮的部分）留著
  const top = 443, cx = 935, x0 = 560, x1 = 1330, w = x1 - x0, spread = 16;
  // 夜空的深淺只隨高度變：取幾欄配一條平滑的曲線，碰到雲的點丟掉再配一次
  const curve = points => { let use = points, fit = []; for (let round = 0; round < 6; round++) { const m = Array.from({ length: 4 }, () => Array(5).fill(0)); for (const [y, v] of use) { const u = y / top, basis = [1, u, u * u, u ** 3]; for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) m[i][j] += basis[i] * basis[j]; m[i][4] += basis[i] * v; } } for (let i = 0; i < 4; i++) { const p = m[i][i]; for (let j = i; j < 5; j++) m[i][j] /= p; for (let r = 0; r < 4; r++) if (r !== i) { const q = m[r][i]; for (let j = i; j < 5; j++) m[r][j] -= q * m[i][j]; } } fit = m.map(row => row[4]); use = points.filter(([y, v]) => v < value(fit, y) + 5 - round * .5); } return fit; };
  const value = ([a, b, c, d], y) => { const u = y / top; return a + b * u + c * u * u + d * u ** 3; };
  const fits = [0, 1, 2].map(k => { const list = []; for (const x of [596, 606, 616, 626, 1220, 1240, 1290, 1305, 1320]) for (let y = 0; y < (x < 640 ? 300 : 438); y += 2) list.push([y, was[at(x, y, k)]]); return curve(list); });
  const side = [0, 1].map(() => Array.from({ length: top }, (_, y) => fits.map(fit => value(fit, y))));
  const cliff = (x, y) => y > 374 && (x < 640 || inside(cap, x + .5, y + .5)) || x < 632 && y > 300;
  for (let k = 0; k < 3; k++) {
    const pick = (from, dx, dy, n, fold) => { const out = new Float32Array(w * top); for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) { let v = fold ? 999 : 0, m = 0; for (let i = -n; i <= n; i += 2) { const X = clamp(x + i * dx, 0, w - 1), Y = clamp(y + i * dy, 0, top - 1), one = from[Y * w + X]; if (fold) v = Math.min(v, one); else { v += one; m++; } } out[y * w + x] = fold ? v : v / m; } return out; };
    const own = Float32Array.from({ length: w * top }, (_, p) => { const x = x0 + p % w, y = (p / w) | 0; return cliff(x, y) ? 255 : data[at(x, y, k)]; });
    let low = pick(pick(own, 1, 0, spread, true), 0, 1, spread, true); for (let i = 0; i < 2; i++) low = pick(pick(low, 1, 0, spread, false), 0, 1, spread, false);
    for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) {
      const X = x0 + x; if (cliff(X, y)) continue;
      const share = smooth(600, 700, X) * smooth(1320, 1200, X), t = clamp((X - 612) / (1305 - 612)), base = side[0][y][k] * (1 - t) + side[1][y][k] * t, more = Math.max(0, own[y * w + x] - low[y * w + x] - 5);
      data[at(X, y, k)] = clamp(data[at(X, y, k)] + (base + more * .95 - data[at(X, y, k)]) * share, 0, 255);
    }
  }
  webp(plate, 'dragon-plate', 'full', W, 90, false);
  webp(plate, 'dragon-plate', 'small', 1152, 86, false);
  record('dragon-plate', '月冠海崖的主景：白色海崖、夜裡的海和平坦的石灰岩地');
}

/** 排成一張圖集，回傳每一塊的位置。 */
const round = value => +value.toFixed(5);
function pack(items, width, folder, small, use) {
  const gap = 8; let cx = gap, cy = gap, tall = 0;
  for (const item of items) { if (cx + item.w + gap > width) { cx = gap; cy += tall + gap; tall = 0; } item.X = cx; item.Y = cy; cx += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil((cy + tall + gap) / 4) * 4, atlas = blank(width, h);
  for (const { w, h: rows, data, X, Y } of items) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  webp(atlas, folder, 'full', width, 88); webp(atlas, folder, 'small', small, 84); record(folder, use);
  return items.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n');
}
if (!only || only === 'moon' || only === 'props') {
  // ── 月亮：三種樣子，加上碎塊和碎屑 ──
  const moon = pack(['moon-full', 'moon-frost', 'moon-dark', 'chunk-full', 'chunk-dark', 'chips'].map(name => { const one = read(`bosses/dragon/final/${name}.png`); bleed(one, 6); return { name: name.replace(/-(.)/, (_, c) => c.toUpperCase()), ...one }; }), 1408, 'dragon-moons', 704, '天上的月亮：滿月、霜月、蝕月，和碎掉以後的石塊');

  // ── 立牌：岩階、石塊、草，換成月光下的石灰岩（亮面奶白、暗面藍紫） ──
  const sheet = read('scenes/thunder/props.png'), boxes = { ledge: [801, 64, 797, 178], rocks: [1245, 368, 376, 142], grass: [823, 775, 329, 113], slab: [1249, 817, 211, 61], chip: [1465, 842, 146, 42] };
  const ramp = [[.10, [44, 58, 128]], [.30, [104, 120, 196]], [.52, [172, 180, 226]], [.72, [246, 232, 214]], [1, [255, 252, 240]]];
  const tone = v => { let i = 1; while (i < ramp.length - 1 && v > ramp[i][0]) i++; const [a, p] = ramp[i - 1], [b, q] = ramp[i], t = clamp((v - a) / (b - a)); return p.map((one, k) => one + (q[k] - one) * t); };
  const items = Object.entries(boxes).map(([name, [x, y, w, h]]) => {
    const part = blank(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = ((y + j) * sheet.w + x + i) * 4, q = (j * w + i) * 4, [r, g, b] = [0, 1, 2].map(k => sheet.data[p + k] / 255), l = r * .3 + g * .59 + b * .11;
      tone(name === 'grass' ? clamp(l * 1.15) : clamp((l - .10) * 1.75)).forEach((v, k) => { part.data[q + k] = v; });
      part.data[q + 3] = 255 * smooth(90, 225, sheet.data[p + 3]) * clamp((h - j - 3) / 6);
    }
    const seen = new Uint8Array(w * h), groups = [];
    for (let s = 0; s < w * h; s++) if (!seen[s] && part.data[s * 4 + 3] > 30) { const group = [s]; seen[s] = 1; for (let k = 0; k < group.length; k++) { const p = group[k]; for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && part.data[q * 4 + 3] > 30) { seen[q] = 1; group.push(q); } } groups.push(group); }
    if (name !== 'grass') for (const group of groups.sort((a, b) => b.length - a.length).slice(1)) for (const q of group) part.data[q * 4 + 3] = 0;
    bleed(part, 6);
    return { name, ...part };
  });
  const props = pack(items, 1200, 'dragon-props', 700, '月冠海崖的岩階、石塊和銀色的草');
  mkdirSync(join(root, 'src/game/stage/sets/dragon'), { recursive: true });
  writeFileSync(join(root, 'src/game/stage/sets/dragon/atlas.ts'), `// 由 art/scenes/dragon/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${props}
} as const;
export type Piece = keyof typeof pieces;
/** 月亮那張圖集。 */
export const moons = {
${moon}
} as const;
`);
}
