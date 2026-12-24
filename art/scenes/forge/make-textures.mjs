// 把工坊的原始大圖做成遊戲貼圖。用法：node art/scenes/forge/make-textures.mjs [--source 原始大圖的資料夾]
// 需要 ImageMagick。原始大圖不進版控，預設從主專案的 .scratch/anime-overhaul/art-src/scenes/forge 讀。
// 會寫出 src/assets/scenes/forge-*/ 的 webp，以及 src/game/stage/sets/forge/atlas.ts（小物件在圖集的位置）。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url)), flag = process.argv.indexOf('--source');
const main = dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = flag > 0 ? resolve(process.argv[flag + 1]) : join(main, '.scratch/anime-overhaul/art-src/scenes/forge');
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const need = name => { const file = join(source, name); if (!existsSync(file)) throw Error('缺少原始大圖：' + file); return file; };

/** 讀成原始像素，清掉生圖殘留的淡髒點。 */
function read(name) {
  const file = need(name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number), data = magick([file, '-depth', '8', 'rgba:-']);
  for (let p = 3; p < data.length; p += 4) if (data[p] < 24) data[p] = 0;
  return { w, h, data };
}
/** 找出分開的物件，回傳外框 [x, y, 寬, 高]，由大到小。 */
function objects({ w, h, data }, least = 1500) {
  const seen = new Uint8Array(w * h), found = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || data[start * 4 + 3] < 60) continue;
    let count = 0, [x0, y0, x1, y1] = [w, h, 0, 0]; const todo = [start]; seen[start] = 1;
    while (todo.length) {
      const p = todo.pop(), x = p % w, y = (p - x) / w; count++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) if (ok && !seen[q] && data[q * 4 + 3] >= 60) { seen[q] = 1; todo.push(q); }
    }
    if (count > least) found.push({ box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], count });
  }
  return found.sort((a, b) => b.count - a.count).map(({ box }) => box);
}
/** 依所在的格子分組：同一格裡分開的碎片合成一塊。 */
function grid(image, columns, rows) {
  const cells = Array.from({ length: columns * rows }, () => null);
  for (const [x, y, w, h] of objects(image, 120)) {
    const i = Math.min(rows - 1, Math.floor((y + h / 2) / image.h * rows)) * columns + Math.min(columns - 1, Math.floor((x + w / 2) / image.w * columns));
    const old = cells[i];
    cells[i] = old ? [Math.min(old[0], x), Math.min(old[1], y), Math.max(old[2], x + w), Math.max(old[3], y + h)] : [x, y, x + w, y + h];
  }
  return cells.map((cell, i) => { if (!cell) throw Error(`第 ${i + 1} 格是空的`); return [cell[0], cell[1], cell[2] - cell[0], cell[3] - cell[1]]; });
}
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
/** 取出一塊並縮到指定寬度。 */
function cut(image, [x, y, w, h], width) {
  const part = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++) image.data.copy(part, row * w * 4, ((y + row) * image.w + x) * 4, ((y + row) * image.w + x + w) * 4);
  bleed({ w, h, data: part }, 6);
  const height = Math.round(h * width / w);
  return { w: width, h: height, data: magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', '-filter', 'Lanczos', '-resize', `${width}x${height}!`, 'rgba:-'], part) };
}
function webp({ w, h, data }, folder, sizes) {
  mkdirSync(join(root, 'src/assets/scenes', folder), { recursive: true });
  for (const [file, width, quality] of sizes) {
    const out = join(root, 'src/assets/scenes', folder, file), height = Math.round(h * width / w);
    magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', '-resize', `${width}x${height}!`, '-quality', String(quality), '-define', 'webp:method=6', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=90', '-strip', out], data);
    console.log(folder + '/' + file, `${width}x${height}`, (statSync(out).size / 1024).toFixed(0) + ' KB');
  }
}
const pack = items => {
  const width = 1024, gap = 8, sorted = [...items].sort((a, b) => b.h - a.h), shelves = []; let bottom = gap;
  for (const item of sorted) {
    let shelf = shelves.find(row => row.x + item.w + gap <= width && item.h <= row.h);
    if (!shelf) { shelf = { x: gap, y: bottom, h: item.h }; shelves.push(shelf); bottom += item.h + gap; }
    item.X = shelf.x; item.Y = shelf.y; shelf.x += item.w + gap;
  }
  const h = Math.ceil(bottom / 4) * 4, atlas = { w: width, h, data: Buffer.alloc(width * h * 4) };
  for (const { X, Y, w, h: tall, data } of items) for (let row = 0; row < tall; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  bleed(atlas, 6);
  return atlas;
};

// ── 室內背景：不透明，直接壓縮 ──
webp(read('room.png'), 'forge-room', [['full.webp', 1536, 82], ['small.webp', 1152, 78]]);

// ── 小物件 ──
{
  const sheet = read('props.png'), boxes = grid(sheet, 3, 2), names = ['anvil', 'barrel', 'trough', 'bench', 'lantern', 'ingots'];
  const wide = { anvil: 380, barrel: 250, trough: 300, bench: 340, lantern: 110, ingots: 260 };
  const items = names.map((name, i) => ({ name, ...cut(sheet, boxes[i], wide[name]) })), atlas = pack(items);
  webp(atlas, 'forge-props', [['full.webp', 1024, 84], ['small.webp', 768, 80]]);
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/forge/atlas.ts'), `// 由 art/scenes/forge/make-textures.mjs 產生，不要手改。
/** 工坊圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h }) => `  ${name}: { u: ${round(X / atlas.w)}, v: ${round(1 - (Y + h) / atlas.h)}, w: ${round(w / atlas.w)}, h: ${round(h / atlas.h)}, ratio: ${round(w / h)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}

// ── 素材圖示：5 欄 4 列，每格 96 像素 ──
{
  const sheet = read('ores.png'), boxes = grid(sheet, 5, 4), size = 96, atlas = { w: size * 5, h: size * 4, data: Buffer.alloc(size * 5 * size * 4 * 4) };
  boxes.forEach((box, i) => {
    const [, , w, h] = box, long = 90, piece = cut(sheet, box, Math.max(1, Math.round(w >= h ? long : long * w / h)));
    const X = (i % 5) * size + Math.round((size - piece.w) / 2), Y = Math.floor(i / 5) * size + Math.round((size - piece.h) / 2);
    for (let row = 0; row < piece.h; row++) piece.data.copy(atlas.data, ((Y + row) * atlas.w + X) * 4, row * piece.w * 4, (row + 1) * piece.w * 4);
  });
  webp(atlas, 'forge-ores', [['full.webp', atlas.w, 88], ['small.webp', 320, 86]]);
}
