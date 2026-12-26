// 把流沙遺跡的兩張圖做成遊戲貼圖。用法：node art/scenes/sand/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：sand/plate.png（神殿大門、沙瀑、金字塔、崖壁神殿和石板廣場）、sand/props.png（單件的石柱、方尖碑、斷牆、石像爪子、石塊、沙丘）。
// 會寫出 src/assets/scenes/sand-*，以及 src/game/stage/sets/sand/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, 'sand', name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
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
  id: 'scenes/' + folder, use, scene: 'sand', boss: 'sand', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/sand/record.json' },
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

// ── 遺跡：上半是遠景，下半貼在地上，整張一起用 ──
const plate = read('plate.png');
webp(plate, 'sand-plate', 'full', plate.w, 90, false);
webp(plate, 'sand-plate', 'small', 1152, 86, false);
record('sand-plate', '流沙遺跡的主景：流出沙瀑的神殿大門、石獅像、金字塔、崖壁神殿和石板廣場');

// ── 遮罩：紅是天空、綠是沙瀑、藍是沙瀑照亮的範圍 ──
{
  const { w, h, data } = plate, count = w * h, brink = 594, sky = new Uint8Array(count), queue = [];
  const step = (p, q) => Math.max(...[0, 1, 2].map(k => Math.abs(data[p * 4 + k] - data[q * 4 + k])));
  // 從最上面往外漫，碰到明顯的邊界就停；沒有連到地面的（雲）都算天空
  for (let x = 0; x < w; x++) { sky[x] = 1; queue.push(x); }
  for (let i = 0; i < queue.length; i++) { const p = queue[i], y = (p / w) | 0; for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < brink * w && !sky[q] && step(p, q) < (y > 380 ? 5 : 9)) { sky[q] = 1; queue.push(q); } }
  const solid = new Uint8Array(count), stack = [];
  for (let x = 0; x < w; x++) { const p = (brink - 1) * w + x; solid[p] = 1; stack.push(p); }
  while (stack.length) { const p = stack.pop(); for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < brink * w && !solid[q] && !sky[q]) { solid[q] = 1; stack.push(q); } }
  const blur = (from, r) => { let a = from; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(count); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let sum = 0, n = 0; for (let k = -r; k <= r; k += Math.max(1, r >> 3)) { const X = x + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { sum += a[Y * w + X]; n++; } } b[y * w + x] = sum / n; } a = b; } return a; };
  const open = Float32Array.from(solid, (v, p) => p < brink * w && !v ? 1 : 0), fall = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    const x = p % w, y = (p / w) | 0, [r, g, b] = [0, 1, 2].map(k => data[p * 4 + k] / 255); if (y >= brink || open[p]) continue;
    // 往下掉的三道只認自己那一段寬度，旁邊柱子的亮面才不會跟著流；落地以後攤開成一片
    const drop = [[338, 440], [560, 652], [764, 866]].some(([a, b]) => x > a && x < b), low = smooth(500, 540, y);
    if (x > 320 && x < 960) fall[p] = smooth(.56, .70, g) * smooth(.24, .44, g - b) * smooth(1, .94, y / brink) * Math.max(drop ? 1 : 0, low * smooth(320, 390, x) * smooth(960, 880, x));
    if (x > 1606 && y > 300) fall[p] = .8 * smooth(.34, .46, g) * smooth(.06, .18, g - b) * smooth(1, .96, y / brink) * smooth(1606, 1622, x);
  }
  const soft = blur(open, 1), near = blur(blur(fall, 34), 34), mask = blank(w, h);
  for (let p = 0; p < count; p++) { mask.data[p * 4] = 255 * soft[p]; mask.data[p * 4 + 1] = 255 * fall[p]; mask.data[p * 4 + 2] = 255 * clamp(near[p] * 1.4); mask.data[p * 4 + 3] = 255; }
  webp(mask, 'sand-mask', 'full', 1254, 90, false);
  webp(mask, 'sand-mask', 'small', 836, 86, false);
  record('sand-mask', '流沙遺跡主景的遮罩：天空、沙瀑和沙瀑照亮的地方');
}

// ── 單件：背景有雜點，透明度拉開再切 ──
{
  const sheet = read('props.png'), boxes = {
    // 左、上、寬、高
    column: [53, 27, 273, 870], obelisk: [326, 19, 254, 878], wall: [643, 29, 941, 301], paw: [583, 352, 501, 210], blocks: [1132, 401, 489, 162], dune: [580, 609, 1041, 113], drum: [642, 749, 391, 148], stones: [1119, 786, 433, 111],
  };
  const items = Object.entries(boxes).map(([name, [x, y, w, h]]) => {
    const part = blank(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = ((y + j) * sheet.w + x + i) * 4, q = (j * w + i) * 4;
      sheet.data.copy(part.data, q, p, p + 3);
      let a = 255 * smooth(90, 225, sheet.data[p + 3]);
      // 立在地上的，下緣淡掉一點，不留一條直線
      a *= clamp((h - j - 5) / 9);
      part.data[q + 3] = a;
    }
    // 只留最大的一塊，框裡的髒點不會一起剪進來
    const seen = new Uint8Array(w * h), groups = [];
    for (let s = 0; s < w * h; s++) if (!seen[s] && part.data[s * 4 + 3] > 30) { const group = [s]; seen[s] = 1; for (let k = 0; k < group.length; k++) { const p = group[k]; for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && part.data[q * 4 + 3] > 30) { seen[q] = 1; group.push(q); } } groups.push(group); }
    for (const group of groups.sort((a, b) => b.length - a.length).slice(1)) for (const q of group) part.data[q * 4 + 3] = 0;
    bleed(part, 6);
    return { name, ...part };
  }).sort((a, b) => b.h - a.h);
  const width = 1760, gap = 8; let x = gap, y = gap, tall = 0;
  // 石柱和方尖碑並排，其餘的疊在右邊
  for (const item of items) {
    if (item.h > 800) { item.X = x; item.Y = y; x += item.w + gap; continue; }
    item.X = -1;
  }
  let cx = x, cy = gap;
  for (const item of items.filter(({ X }) => X < 0)) { if (cx + item.w + gap > width) { cx = x; cy += tall + gap; tall = 0; } item.X = cx; item.Y = cy; cx += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil(Math.max(...items.map(({ Y, h: rows }) => Y + rows + gap)) / 4) * 4, atlas = blank(width, h);
  for (const { w, h: rows, data, X, Y } of items) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  webp(atlas, 'sand-props', 'full', width, 86);
  webp(atlas, 'sand-props', 'small', 1100, 84);
  record('sand-props', '流沙遺跡的石柱、方尖碑、斷牆、石像爪子、石塊和沙丘');
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/sand/atlas.ts'), `// 由 art/scenes/sand/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
