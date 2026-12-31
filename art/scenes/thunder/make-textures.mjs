// 把暴風山巔的兩張圖做成遊戲貼圖。用法：node art/scenes/thunder/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：thunder/plate.png（吊橋、兩座尖峰、雲海和岩台）、thunder/props.png（單件的尖岩、掛紅布的木樁、岩階、松、石塊、雲、草）。
// 會寫出 src/assets/scenes/thunder-*，以及 src/game/stage/sets/thunder/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, 'thunder', name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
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
  id: 'scenes/' + folder, use, scene: 'thunder', boss: 'thunder', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/thunder/record.json' },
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

// ── 山巔：上半是遠景，下半貼在地上。圖上那道雷先補掉，遊戲裡要亮的時候才畫回去 ──
const plate = read('plate.png'), { w: W, h: H } = plate, count = W * H, brink = 634, before = p => [p % W ? p - 1 : -1, p % W < W - 1 ? p + 1 : -1, p - W, p + W].filter(q => q >= 0 && q < count);
const blur = (from, r) => { let a = from; for (let round = 0; round < 2; round++) for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(count); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let sum = 0, n = 0; for (let k = -r; k <= r; k += Math.max(1, r >> 3)) { const X = x + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < W && Y < H) { sum += a[Y * W + X]; n++; } } b[y * W + x] = sum / n; } a = b; } return a; };
const bolt = new Float32Array(count);
for (let p = 0; p < count; p++) { const x = p % W, y = (p / W) | 0; if (y > 282 || x < 210 || x > 800) continue; const [r, g, b] = [0, 1, 2].map(k => plate.data[p * 4 + k] / 255); bolt[p] = smooth(.52, .82, r * .3 + g * .59 + b * .11) * smooth(-.04, .06, b - r); }
{
  // 雷和它旁邊的光暈，從外圍一圈一圈往裡補
  const wide = blur(bolt, 5), hole = new Uint8Array(count); let left = [];
  for (let p = 0; p < count; p++) if (wide[p] > .035 && ((p / W) | 0) < 284) { hole[p] = 1; left.push(p); }
  while (left.length) {
    const now = left.filter(p => before(p).some(q => !hole[q])), values = now.map(p => { const from = before(p).filter(q => !hole[q]); return [0, 1, 2].map(k => from.reduce((sum, q) => sum + plate.data[q * 4 + k], 0) / from.length); });
    if (!now.length) break;
    now.forEach((p, i) => { hole[p] = 0; for (let k = 0; k < 3; k++) plate.data[p * 4 + k] = values[i][k]; });
    left = left.filter(p => hole[p]);
  }
  // 補過的地方抹平，看不出一條一條的痕跡
  const smoothers = [0, 1, 2].map(k => blur(Float32Array.from({ length: count }, (_, p) => plate.data[p * 4 + k]), 9)), share = blur(Float32Array.from(wide, v => v > .03 ? 1 : 0), 5);
  for (let p = 0; p < W * 280; p++) for (let k = 0; k < 3; k++) plate.data[p * 4 + k] += (smoothers[k][p] - plate.data[p * 4 + k]) * clamp(share[p] * 1.15);
}
webp(plate, 'thunder-plate', 'full', W, 90, false);
webp(plate, 'thunder-plate', 'small', 1152, 86, false);
record('thunder-plate', '暴風山巔的主景：掛著吊橋的兩座尖峰、雲海、遠山和岩台');

// ── 遮罩：紅是天空和雲、綠是雷的形狀、藍是雷旁邊的光 ──
{
  const { data } = plate, sky = new Uint8Array(count), queue = [];
  const step = (p, q) => Math.max(...[0, 1, 2].map(k => Math.abs(data[p * 4 + k] - data[q * 4 + k]))), warm = p => data[p * 4] + data[p * 4 + 1], x = p => p % W;
  for (let x = 170; x < W; x++) { sky[x] = 1; queue.push(x); }
  for (let i = 0; i < queue.length; i++) { const p = queue[i], y = (p / W) | 0; for (const q of before(p)) if (q < brink * W && !sky[q] && step(p, q) < 15 && (y < 330 || warm(q) > 296 || (y < 400 && data[q * 4 + 1] > data[q * 4] - 22 && data[q * 4 + 2] - data[q * 4] < 60 && x(q) > 440))) { sky[q] = 1; queue.push(q); } }
  // 沒有連到地面的（雲、縫隙）都算天空
  const solid = new Uint8Array(count), stack = [];
  for (let x = 0; x < W; x++) { const p = (brink - 1) * W + x; solid[p] = 1; stack.push(p); }
  while (stack.length) for (const q of before(stack.pop())) if (q < brink * W && !solid[q] && !sky[q]) { solid[q] = 1; stack.push(q); }
  const soft = blur(Float32Array.from(solid, (v, p) => p < brink * W && !v ? 1 : 0), 1), near = blur(bolt, 40), mask = blank(W, H);
  for (let p = 0; p < count; p++) { mask.data[p * 4] = 255 * soft[p]; mask.data[p * 4 + 1] = 255 * clamp(bolt[p] * 1.2); mask.data[p * 4 + 2] = 255 * clamp(near[p] * 7); mask.data[p * 4 + 3] = 255; }
  webp(mask, 'thunder-mask', 'full', 1254, 90, false);
  webp(mask, 'thunder-mask', 'small', 836, 86, false);
  record('thunder-mask', '暴風山巔主景的遮罩：天空、閃電的形狀和閃電旁邊的光');
}

// ── 單件：背景有雜點，透明度拉開再切 ──
{
  const sheet = read('props.png'), boxes = {
    // 左、上、寬、高
needle: [24, 24, 441, 865], posts: [333, 305, 509, 578], ledge: [801, 64, 797, 178], pine: [844, 280, 407, 245], rocks: [1245, 368, 376, 142], cloud: [640, 555, 1016, 176], grass: [823, 775, 329, 113], slab: [1249, 817, 211, 61], chip: [1465, 842, 146, 42],
  };
  const items = Object.entries(boxes).map(([name, [x, y, w, h]]) => {
    const part = blank(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = ((y + j) * sheet.w + x + i) * 4, q = (j * w + i) * 4;
      sheet.data.copy(part.data, q, p, p + 3);
      let a = name === 'cloud' ? sheet.data[p + 3] : 255 * smooth(90, 225, sheet.data[p + 3]);
      // 立在地上的，下緣淡掉一點，不留一條直線
      if (name !== 'cloud') a *= clamp((h - j - 3) / 6);
      part.data[q + 3] = a;
    }
    // 只留最大的一塊，框裡的髒點不會一起剪進來
    const seen = new Uint8Array(w * h), groups = [];
    for (let s = 0; s < w * h; s++) if (!seen[s] && part.data[s * 4 + 3] > 30) { const group = [s]; seen[s] = 1; for (let k = 0; k < group.length; k++) { const p = group[k]; for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && part.data[q * 4 + 3] > 30) { seen[q] = 1; group.push(q); } } groups.push(group); }
    if (name !== 'grass') for (const group of groups.sort((a, b) => b.length - a.length).slice(1)) for (const q of group) part.data[q * 4 + 3] = 0;
    bleed(part, 6);
    return { name, ...part };
  }).sort((a, b) => b.h - a.h);
  const width = 2008, gap = 8; let x = gap, y = gap, tall = 0;
  // 尖岩和木樁並排，其餘的疊在右邊
  for (const item of items) {
    if (item.h > 500) { item.X = x; item.Y = y; x += item.w + gap; continue; }
    item.X = -1;
  }
  let cx = x, cy = gap;
  for (const item of items.filter(({ X }) => X < 0)) { if (cx + item.w + gap > width) { cx = x; cy += tall + gap; tall = 0; } item.X = cx; item.Y = cy; cx += item.w + gap; tall = Math.max(tall, item.h); }
  const h = Math.ceil(Math.max(...items.map(({ Y, h: rows }) => Y + rows + gap)) / 4) * 4, atlas = blank(width, h);
  for (const { w, h: rows, data, X, Y } of items) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4);
  webp(atlas, 'thunder-props', 'full', width, 86);
  webp(atlas, 'thunder-props', 'small', 1100, 84);
  record('thunder-props', '暴風山巔的尖岩、掛紅布的木樁、岩階、松、石塊、雲和草');
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/thunder/atlas.ts'), `// 由 art/scenes/thunder/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
