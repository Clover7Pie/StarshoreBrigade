// 把熔岩火山的兩張圖做成遊戲貼圖。用法：node art/scenes/lava/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：lava/plate.png（火山、熔岩河和地面）、lava/props.png（單件的石柱、黑曜岩、噴發、火山灰雲）。
// 會寫出 src/assets/scenes/lava-*，以及 src/game/stage/sets/lava/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, 'lava', name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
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
  id: 'scenes/' + folder, use, scene: 'lava', boss: 'lava', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/lava/record.json' },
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

// ── 火山：上半是遠景，下半貼在地上，整張一起用 ──
const plate = read('plate.png');
webp(plate, 'lava-plate', 'full', plate.w, 90, false);
webp(plate, 'lava-plate', 'small', 1152, 86, false);
record('lava-plate', '熔岩火山的主景：火山、熔岩河、熔岩瀑布和龜裂的地面');

// ── 單件：背景有雜點，透明度拉開再切 ──
{
  const sheet = read('props.png'), boxes = {
    // 左、上、寬、高；噴發和灰雲在天上，下緣不用淡掉
    column: [27, 57, 371, 812], fountain: [338, 52, 416, 814], cloud: [749, 30, 886, 356], shard: [733, 383, 367, 284], boulder: [1163, 426, 464, 241], slab: [679, 747, 468, 121], vent: [1157, 752, 240, 112], rocks: [1409, 758, 247, 106],
  };
  const items = Object.entries(boxes).map(([name, [x, y, w, h]]) => {
    const part = blank(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = ((y + j) * sheet.w + x + i) * 4, q = (j * w + i) * 4;
      sheet.data.copy(part.data, q, p, p + 3);
      let a = 255 * smooth(90, 225, sheet.data[p + 3]);
      // 立在地上的，下緣淡掉一點，不留一條直線
      if (name === 'fountain') a *= clamp((h - j - 6) / 60); else if (name !== 'cloud') a *= clamp((h - j - 6 - 5 * Math.abs(Math.sin(i * .41) * Math.sin(i * .13 + 1))) / 5);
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
  // 石柱和噴發並排，其餘的疊在右邊
  for (const item of items) {
    if (item.h > 800) { item.X = x; item.Y = y; x += item.w + gap; continue; }
    item.X = -1;
  }
  let cx = x, cy = gap;
  for (const item of items.filter(({ X }) => X < 0)) { if (cx + item.w + gap > width) { cx = x; cy += tall + gap; tall = 0; } item.X = cx; item.Y = cy; cx += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil(Math.max(868 + gap, cy + tall + gap) / 4) * 4, atlas = blank(width, h);
  for (const { w, h: rows, data, X, Y } of items) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  webp(atlas, 'lava-rocks', 'full', width, 86);
  webp(atlas, 'lava-rocks', 'small', 1100, 84);
  record('lava-rocks', '熔岩火山的石柱、黑曜岩、岩塊、噴氣孔、噴發和火山灰雲');
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/lava/atlas.ts'), `// 由 art/scenes/lava/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
