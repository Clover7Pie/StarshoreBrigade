// 把赤礁淺灘的原始大圖做成遊戲貼圖。用法：node art/scenes/reef/make-textures.mjs <原始大圖的資料夾>
// 需要 ImageMagick。原始大圖不進版控，留在 .scratch/anime-overhaul/art-src/scenes/reef/。
// 會寫出 src/assets/scenes/ 底下的 webp，以及 src/game/stage/sets/reef/atlas.ts（每塊礁石在圖集的位置）。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定原始大圖的資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });

/** 讀成原始像素，清掉生圖殘留的淡髒點。 */
function read(name, dirt = 14) {
  const file = join(source, name + '.png'), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number);
  const data = magick([file, '-depth', '8', 'rgba:-']);
  for (let p = 3; p < data.length; p += 4) if (data[p] < dirt) data[p] = 0;
  return { w, h, data };
}

/** 透明處補上旁邊的顏色，縮小取樣時邊緣才不會帶黑邊或白邊。 */
function bleed({ w, h, data }, rounds) {
  let edge = [];
  const filled = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) if (data[p * 4 + 3] > 0) filled[p] = 1; else data.fill(0, p * 4, p * 4 + 3);
  const near = p => [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w].filter(q => q >= 0 && q < w * h);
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
/** 取出一段橫列。最外側幾個像素常有生圖留下的亮線，左右鏡射接續時會變成一條直線，用旁邊的顏色蓋掉。 */
const rows = (name, from, to) => {
  const { w, data } = read(name, 0), part = data.subarray(from * w * 4, to * w * 4);
  for (let y = 0; y < to - from; y++) for (let x = 0; x < 5; x++) for (const [bad, good] of [[x, 5], [w - 1 - x, w - 6]]) part.copy(part, (y * w + bad) * 4, (y * w + good) * 4, (y * w + good) * 4 + 4);
  return { w, h: to - from, data: part };
};

// ── 天空：晴天取雲層以下、海平線以上；暴風取雲洞附近到下方雲層 ──
for (const [name, from, to] of [['sky-fair', 280, 900], ['sky-storm', 0, 560]]) {
  const sky = rows(name, from, to), folder = 'reef-' + name;
  webp(sky, folder, 'full.webp', 1672, 93, false);
  webp(sky, folder, 'small.webp', 1152, 90, false);
}

// ── 浪：三條長帶疊在一起，左右用鏡射接續 ──
{
  const sheet = read('waves'), strips = [[56, 142], [190, 358], [368, 698]], gap = 10;
  const h = strips.reduce((sum, [a, b]) => sum + b - a + gap, gap), data = Buffer.alloc(sheet.w * h * 4), out = { w: sheet.w, h, data }, at = [];
  let y = gap;
  for (const [a, b] of strips) { sheet.data.copy(data, y * sheet.w * 4, a * sheet.w * 4, b * sheet.w * 4); at.push([y, b - a]); y += b - a + gap; }
  bleed(out, 8);
  webp(out, 'reef-waves', 'full.webp', 2048, 82);
  webp(out, 'reef-waves', 'small.webp', 1280, 78);
  var waves = at.map(([top, tall]) => ({ v: 1 - (top + tall) / h, tall: tall / h, ratio: tall / sheet.w }));
}

// ── 礁石和灘上的小東西：裁下來排成一張圖集 ──
const boxes = {
  rocks: { arch: [19, 122, 590, 357], stacks: [661, 118, 399, 360], cliff: [1107, 109, 645, 369], shelf: [34, 619, 585, 183], boulders: [696, 583, 448, 218], jagged: [1257, 626, 474, 175] },
  details: { tide: [36, 199, 462, 146], coralRock: [556, 188, 291, 159], pebbles: [933, 290, 378, 53], shell: [1395, 225, 298, 126], starfish: [64, 630, 335, 106], scallops: [491, 592, 348, 145], weed: [906, 613, 371, 114], coral: [1331, 566, 408, 166] },
};
{
  const width = 2048, gap = 10, sheets = { rocks: read('rocks'), details: read('details') }, pad = 6;
  const items = Object.entries(boxes).flatMap(([sheet, group]) => Object.entries(group).map(([name, [x, y, w, h]]) => ({ sheet, name, x: x - pad, y: y - pad, w: w + pad * 2, h: h + pad }))).sort((a, b) => b.h - a.h);
  let x = gap, y = gap, tall = 0;
  for (const item of items) { if (x + item.w + gap > width) { x = gap; y += tall + gap; tall = 0; } item.X = x; item.Y = y; x += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil((y + tall + gap) / 4) * 4, atlas = { w: width, h, data: Buffer.alloc(width * h * 4) };
  for (const { sheet, x, y, w, h, X, Y } of items) { const { w: W, data } = sheets[sheet]; for (let row = 0; row < h; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, ((y + row) * W + x) * 4, ((y + row) * W + x + w) * 4); }
  bleed(atlas, 8);
  webp(atlas, 'reef-rocks', 'full.webp', width, 84);
  webp(atlas, 'reef-rocks', 'small.webp', 1024, 82);
  const round = value => +value.toFixed(5);
  const lines = items.map(({ name, X, Y, w, h: tall }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + tall) / h)}, w: ${round(w / width)}, h: ${round(tall / h)}, ratio: ${round(w / tall)} },`);
  writeFileSync(join(root, 'src/game/stage/sets/reef/atlas.ts'), `// 由 art/scenes/reef/make-textures.mjs 產生，不要手改。
/** 礁石圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${lines.join('\n')}
} as const;
export type Piece = keyof typeof pieces;

/** 三種浪在圖上的位置：下緣、高度（0～1），以及高除以整條寬。由平緩到洶湧。 */
export const strips = [
${waves.map(({ v, tall, ratio }) => `  { v: ${round(v)}, h: ${round(tall)}, ratio: ${round(ratio)} },`).join('\n')}
] as const;
`);
}
