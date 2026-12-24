// 把港口的原始大圖做成遊戲貼圖。用法：node art/scenes/harbor/make-textures.mjs [--source 原始大圖的資料夾]
// 需要 ImageMagick。原始大圖不進版控，預設從主專案的 .scratch/anime-overhaul/ 讀。
// 會寫出 src/assets/scenes/harbor-*/ 的 webp，以及 src/game/stage/sets/harbor/atlas.ts（每一塊在圖集的位置）。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url)), flag = process.argv.indexOf('--source');
const main = dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const drafts = join(main, '.scratch/anime-overhaul/art-src'), source = flag > 0 ? resolve(process.argv[flag + 1]) : join(drafts, 'scenes/harbor');
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });

/** 讀成原始像素，清掉生圖殘留的淡髒點。 */
function read(file, dirt = 24) {
  if (!existsSync(file)) throw Error('缺少原始大圖：' + file);
  const [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number), data = magick([file, '-depth', '8', 'rgba:-']);
  for (let p = 3; p < data.length; p += 4) if (data[p] < dirt) data[p] = 0;
  return { w, h, data };
}
/** 找出分開的物件，回傳外框 [x, y, 寬, 高]，由大到小。太小的是髒點。 */
function objects({ w, h, data }, least = 3000) {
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
  const piece = { w, h, data: part };
  bleed(piece, 6);
  const height = Math.round(h * width / w);
  if (width === w) return piece;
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

// ── 每一塊在大張圖集裡的寬度 ──
const wide = { guild: 1010, forge: 930, codex: 860, dock: 930, ship: 880, tree: 420, bent: 330, lamp: 96, cart: 470, bed: 520, crates: 330, bush: 280, bench: 400 };
const solo = ['guild', 'forge', 'codex', 'dock', 'ship'], pieces = {};
for (const name of solo) { const image = read(join(source, name + '.png')), [box] = objects(image); pieces[name] = cut(image, box, wide[name]); }
{
  const sheet = read(join(source, 'props.png')), boxes = objects(sheet).slice(0, 8), middle = sheet.h / 2;
  const rows = [boxes.filter(([, y, , h]) => y + h / 2 < middle), boxes.filter(([, y, , h]) => y + h / 2 >= middle)].map(row => row.sort((a, b) => a[0] - b[0]));
  ['tree', 'bent', 'lamp', 'cart', 'bed', 'crates', 'bush', 'bench'].forEach((name, i) => { const box = rows[i < 4 ? 0 : 1][i % 4]; if (!box) throw Error('小物件少一個：' + name); pieces[name] = cut(sheet, box, wide[name]); });
}
{
  const width = 2048, gap = 8, items = Object.entries(pieces).map(([name, image]) => ({ name, ...image })).sort((a, b) => b.h - a.h);
  // 一排一排放，放得下就塞進前面還有空位的那排。
  const shelves = []; let bottom = gap;
  for (const item of items) {
    let shelf = shelves.find(row => row.x + item.w + gap <= width && item.h <= row.h);
    if (!shelf) { shelf = { x: gap, y: bottom, h: item.h }; shelves.push(shelf); bottom += item.h + gap; }
    item.X = shelf.x; item.Y = shelf.y; shelf.x += item.w + gap;
  }
  const h = Math.ceil(bottom / 4) * 4, atlas = { w: width, h, data: Buffer.alloc(width * h * 4) };
  for (const { X, Y, w, h: tall, data } of items) for (let row = 0; row < tall; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  bleed(atlas, 6);
  webp(atlas, 'harbor-town', [['full.webp', width, 86], ['small.webp', 1280, 82]]);
  const round = value => +value.toFixed(5), file = join(root, 'src/game/stage/sets/harbor/atlas.ts');
  writeFileSync(file, `// 由 art/scenes/harbor/make-textures.mjs 產生，不要手改。
/** 港口圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h: tall }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + tall) / h)}, w: ${round(w / width)}, h: ${round(tall / h)}, ratio: ${round(w / tall)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
// ── 對岸的小鎮：一條長帶 ──
{ const image = read(join(source, 'town.png')), [box] = objects(image); const strip = cut(image, box, box[2]); console.log('對岸寬高比', (strip.w / strip.h).toFixed(4)); webp(strip, 'harbor-shore', [['full.webp', 1600, 84], ['small.webp', 1024, 80]]); }
// ── 出發按鈕上探頭的巨蟹：用首領定稿圖縮小 ──
{ const image = read(join(drafts, 'bosses/crab/final/crab-base.png')), [box] = objects(image); webp(cut(image, box, box[2]), 'harbor-foe-crab', [['full.webp', 480, 86]]); }
