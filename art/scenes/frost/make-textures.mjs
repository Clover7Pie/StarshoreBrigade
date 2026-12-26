// 把永凍雪原的兩張圖做成遊戲貼圖。用法：node art/scenes/frost/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：frost/plate.png（極光、冰瀑、雪山、松林和結冰的湖面）、frost/props.png（單件的松樹、掛著冰瀑的岩柱、冰晶、雪石）。
// 會寫出 src/assets/scenes/frost-*，以及 src/game/stage/sets/frost/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, 'frost', name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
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
  id: 'scenes/' + folder, use, scene: 'frost', boss: 'frost', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/frost/record.json' },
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

// ── 雪原：上半是遠景，下半貼在地上，整張一起用 ──
const plate = read('plate.png');
webp(plate, 'frost-plate', 'full', plate.w, 90, false);
webp(plate, 'frost-plate', 'small', 1152, 86, false);
record('frost-plate', '永凍雪原的主景：極光、冰瀑、雪山、松林和結冰的湖面');

// ── 單件：背景有雜點，透明度拉開再切 ──
{
  const sheet = read('props.png'), boxes = {
    // 左、上、寬、高
    tree: [12, 12, 346, 901], pillar: [355, 19, 352, 891], crystal: [855, 11, 618, 374], boulder: [701, 421, 418, 262], slab: [1153, 473, 500, 196], drift: [707, 803, 442, 72], shard: [1165, 725, 174, 156], stones: [1369, 757, 280, 118],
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
  // 松樹和岩柱並排，其餘的疊在右邊
  for (const item of items) {
    if (item.h > 800) { item.X = x; item.Y = y; x += item.w + gap; continue; }
    item.X = -1;
  }
  let cx = x, cy = gap;
  for (const item of items.filter(({ X }) => X < 0)) { if (cx + item.w + gap > width) { cx = x; cy += tall + gap; tall = 0; } item.X = cx; item.Y = cy; cx += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil(Math.max(...items.map(({ Y, h: rows }) => Y + rows + gap)) / 4) * 4, atlas = blank(width, h);
  for (const { w, h: rows, data, X, Y } of items) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  webp(atlas, 'frost-props', 'full', width, 86);
  webp(atlas, 'frost-props', 'small', 1100, 84);
  record('frost-props', '永凍雪原的松樹、岩柱、冰晶、雪石、冰板和雪堆');
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/frost/atlas.ts'), `// 由 art/scenes/frost/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
