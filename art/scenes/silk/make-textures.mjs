// 把地底洞窟的兩張圖做成遊戲貼圖。用法：node art/scenes/silk/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：silk/plate.png（發光菌菇、蛛絲、亮霧和石板地）、silk/props.png（岩柱、大菌菇、露珠絲線、鐘乳石、石塊、小菌菇、矮石脊、小石頭）。
// 會寫出 src/assets/scenes/silk-*，以及 src/game/stage/sets/silk/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, 'silk', name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
const blank = (w, h) => ({ w, h, data: Buffer.alloc(w * h * 4) });
const written = {};
function webp({ w, h, data }, folder, file, width, quality, alpha = true) {
  mkdirSync(join(root, 'src/assets/scenes', folder), { recursive: true });
  const out = join(root, 'src/assets/scenes', folder, file + '.webp'), height = Math.round(h * width / w);
  magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', ...alpha ? [] : ['-alpha', 'off'], '-resize', `${width}x${height}!`, '-quality', String(quality), ...quality === 100 ? ['-define', 'webp:lossless=true'] : [], '-define', 'webp:method=6', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=92', '-strip', out], data);
  (written[folder] ??= {})[file] = { file: file + '.webp', width, height };
  console.log(`${folder}/${file}.webp`, `${width}x${height}`, (statSync(out).size / 1024).toFixed(0) + ' KB');
}
const record = (folder, use) => writeFileSync(join(root, 'src/assets/scenes', folder, 'asset.json'), JSON.stringify({
  id: 'scenes/' + folder, use, scene: 'silk', boss: 'silk', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/silk/record.json' },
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

// ── 洞窟：上半是遠景，下半貼在地上，整張一起用 ──
const plate = read('plate.png');
webp(plate, 'silk-plate', 'full', plate.w, 90, false);
webp(plate, 'silk-plate', 'small', 1152, 86, false);
record('silk-plate', '地底洞窟的主景：三朵發光的大菌菇、垂下的蛛絲和露珠、右邊的亮霧和石板地');

// ── 遮罩：紅是圖上那張蛛網的線、綠是擋在洞口前面的菌菇、藍是洞頂破口離邊緣多遠（128 是邊緣，越大越裡面） ──
// 紅和綠照原圖的位置；藍照畫面上的位置（地平線以上已經壓扁）。數字要和 field.ts 的 brink、squash 一致。
{
  const { w, h, data } = plate, count = w * h, brink = 562, squash = .74, mask = blank(w, h), light = new Float32Array(count);
  for (let p = 0; p < count; p++) light[p] = (data[p * 4] * .3 + data[p * 4 + 1] * .59 + data[p * 4 + 2] * .11) / 255;
  const blur = (from, r) => { let a = from; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(count); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let sum = 0, n = 0; for (let k = -r; k <= r; k++) { const X = x + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < w && Y < h) { sum += a[Y * w + X]; n++; } } b[y * w + x] = sum / n; } a = b; } return a; };
  const soft = blur(light, 7), raw = y => brink - (brink - y) / squash;
  // 洞口的形狀：[離日蝕多遠, 畫面上的高度]
  const at = [876, 392], hole = [[-150, -380], [-128, -282], [-150, -232], [-112, -162], [-122, -112], [-84, -52], [-92, -7], [-52, 40], [-30, 28], [8, 73], [40, 46], [66, 56], [92, -2], [82, -42], [122, -90], [112, -147], [150, -202], [134, -272], [168, -380]].map(([x, y]) => [at[0] + x, at[1] + y]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, [r, g, b] = [0, 1, 2].map(k => data[p * 4 + k] / 255), box = x > 760 && x < 1116 && y > 60 && y < 372;
    mask.data[p * 4] = box ? 255 * smooth(.03, .15, light[p] - soft[p]) * smooth(.5, .7, r) * smooth(.16, .06, Math.abs(r - g)) * smooth(.32, .5, b) * Math.min(1, (x - 760) / 12, (1116 - x) / 12, (y - 60) / 12, (372 - y) / 12) : 0;
    // 中間那朵小菌菇和左邊大菌菇的傘緣：只有亮的才算
    const cap = Math.hypot((x - 830) / 122, (y - raw(458)) / 62) < 1 || Math.hypot((x - 578) / 262, (y - raw(318)) / 122) < 1 || y > 420 && y < brink && Math.abs(x - 806) < 66;
    mask.data[p * 4 + 1] = cap ? 255 * Math.max(smooth(.02, .12, g - r) * smooth(.36, .46, light[p]), smooth(.5, .6, light[p])) : 0;
    let inside = false, near = 1e9;
    for (let i = 0, j = hole.length - 1; i < hole.length; j = i++) { const [ax, ay] = hole[j], [bx, by] = hole[i], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); near = Math.min(near, Math.hypot(x - ax - dx * t, y - ay - dy * t)); if (by > y !== ay > y && x < (ax - bx) * (y - by) / (ay - by) + bx) inside = !inside; }
    mask.data[p * 4 + 2] = 128 + 127 * clamp((inside ? near : -near) / 110, -1, 1); mask.data[p * 4 + 3] = 255;
  }
  webp(mask, 'silk-mask', 'full', 1113, 100, false);
  webp(mask, 'silk-mask', 'small', 742, 100, false);
  record('silk-mask', '地底洞窟主景的遮罩：蛛網的線、擋在洞口前面的菌菇、洞頂破口的形狀');
}

// ── 單件：去掉淡淡的邊再切 ──
{
  const sheet = read('props.png'), boxes = {
    // 左、上、寬、高
    pillar: [6, 44, 420, 778], mushroom: [328, 152, 582, 670], garland: [880, 92, 624, 260], spike: [1532, 54, 196, 314], rocks: [804, 416, 530, 162], lamps: [1388, 404, 320, 180], ridge: [712, 692, 772, 126], stones: [1500, 684, 244, 134],
  }, hangs = new Set(['garland', 'spike']);
  const items = Object.entries(boxes).map(([name, [x, y, w, h]]) => {
    const part = blank(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = ((y + j) * sheet.w + x + i) * 4, q = (j * w + i) * 4;
      sheet.data.copy(part.data, q, p, p + 3);
      part.data[q + 3] = 255 * smooth(60, 215, sheet.data[p + 3]);
    }
    // 只留最大的一塊，隔壁的東西不會一起剪進來
    const seen = new Uint8Array(w * h), groups = [];
    for (let s = 0; s < w * h; s++) if (!seen[s] && part.data[s * 4 + 3] > 30) { const group = [s]; seen[s] = 1; for (let k = 0; k < group.length; k++) { const p = group[k]; for (const q of [p % w ? p - 1 : -1, p % w < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && part.data[q * 4 + 3] > 30) { seen[q] = 1; group.push(q); } } groups.push(group); }
    const [main, ...rest] = groups.sort((a, b) => b.length - a.length);
    for (const group of rest) for (const q of group) part.data[q * 4 + 3] = 0;
    // 立在地上的下緣、掛在洞頂的上緣淡掉一點，不留一條直線
    const rows = main.map(q => (q / w) | 0), top = rows.reduce((a, b) => Math.min(a, b)), foot = rows.reduce((a, b) => Math.max(a, b));
    if (name !== 'garland') for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) part.data[(j * w + i) * 4 + 3] *= clamp(hangs.has(name) ? (j - top) / 26 : (foot - j) / 8);
    bleed(part, 6);
    return { name, ...part };
  });
  // 高的兩件並排在左邊，其餘的往右疊
  const gap = 8, width = 1760, find = name => items.find(one => one.name === name), put = (name, X, Y) => Object.assign(find(name), { X, Y });
  put('pillar', gap, gap); put('mushroom', 436, gap); put('garland', 1026, gap); put('ridge', 436, 686); put('rocks', 1026, 276); put('spike', 1556, 446); put('lamps', 1228, 446); put('stones', 1228, 634);
  const h = 828, atlas = blank(width, h);
  for (const { name, w, h: rows, data, X, Y } of items) { if (X + w + gap > width || Y + rows > h) throw Error('放不下 ' + name); for (let row = 0; row < rows; row++) data.copy(atlas.data, ((Y + row) * width + X) * 4, row * w * 4, (row + 1) * w * 4); }
  webp(atlas, 'silk-props', 'full', width, 86);
  webp(atlas, 'silk-props', 'small', 1050, 84);
  record('silk-props', '地底洞窟的岩柱、大菌菇、掛著露珠的絲、鐘乳石、石塊、小菌菇、矮石脊和小石頭');
  const round = value => +value.toFixed(5);
  writeFileSync(join(root, 'src/game/stage/sets/silk/atlas.ts'), `// 由 art/scenes/silk/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, X, Y, w, h: rows }) => `  ${name}: { u: ${round(X / width)}, v: ${round(1 - (Y + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
