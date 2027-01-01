// 把黯月荒原的圖做成遊戲貼圖。用法：node art/scenes/eclipse/make-textures.mjs <放原始大圖的 scenes 資料夾>
// 需要 ImageMagick。原始大圖不進版控：eclipse/plate.png（三塊石碑、長草、石板地、天空）、eclipse/orbs.png（黑日、滿月、日輪、日月合一）、thunder/props.png（石塊、草、石板，換色後和這片地相同）。
// 會寫出 src/assets/scenes/eclipse-*，以及 src/game/stage/sets/eclipse/atlas.ts。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('請指定放原始大圖的 scenes 資料夾');
const root = fileURLToPath(new URL('../../../', import.meta.url)), magick = (args, input) => execFileSync('magick', args, { input, maxBuffer: 1 << 29 });
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const read = name => { const file = join(source, name), [w, h] = magick(['identify', '-format', '%w %h', file]).toString().split(' ').map(Number); return { w, h, data: magick([file, '-depth', '8', 'rgba:-']) }; };
const blank = (w, h) => ({ w, h, data: Buffer.alloc(w * h * 4) });
const written = {};
function webp({ w, h, data }, folder, file, width, quality, alpha = true) {
  mkdirSync(join(root, 'src/assets/scenes', folder), { recursive: true });
  const out = join(root, 'src/assets/scenes', folder, file + '.webp'), height = Math.round(h * width / w);
  magick(['-size', `${w}x${h}`, '-depth', '8', 'rgba:-', ...alpha ? [] : ['-alpha', 'off'], '-resize', `${width}x${height}!`, '-quality', String(quality), '-define', 'webp:method=6', '-define', 'webp:exact=true', '-define', 'webp:alpha-quality=94', '-strip', out], data);
  (written[folder] ??= {})[file] = { file: file + '.webp', width, height };
  console.log(`${folder}/${file}.webp`, `${width}x${height}`, (statSync(out).size / 1024).toFixed(0) + ' KB');
}
const record = (folder, use) => writeFileSync(join(root, 'src/assets/scenes', folder, 'asset.json'), JSON.stringify({
  id: 'scenes/' + folder, use, scene: 'eclipse', boss: 'eclipse', kind: 'image', files: written[folder],
  source: { kind: 'original', method: '本機 Codex 內建生圖，去背、重組後壓縮', record: 'art/scenes/eclipse/record.json' },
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

// ── 主景：上半是天空、石碑和長草，下半貼在地上 ──
const plate = read('eclipse/plate.png'), { w: W, h: H } = plate, N = W * H;
webp(plate, 'eclipse-plate', 'full', W, 90, false);
webp(plate, 'eclipse-plate', 'small', 1152, 86, false);
record('eclipse-plate', '黯月荒原的主景：三塊刻著狼影的石碑、長草和石板地');

// ── 遮罩：紅是地面、長草和石碑（天空以外），綠是雲，藍是石碑上的刻紋，透明度不用 ──
{
  const inside = (poly, x, y) => { let d = 1e9, c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c ? d : -d; };
  const stones = [[[120,210],[134,211],[156,222],[175,238],[212,258],[223,265],[228,285],[232,313],[245,356],[254,415],[261,445],[270,500],[277,530],[0,560],[0,432],[14,380],[23,350],[32,315],[45,290],[52,268],[59,250],[66,241],[82,232],[115,211]],
    [[352,292],[395,313],[404,322],[409,335],[425,349],[432,390],[443,449],[455,520],[458,540],[270,540],[275,515],[273,482],[295,399],[309,331],[315,315],[343,294]],
    [[529,389],[564,406],[599,424],[607,435],[620,472],[636,522],[642,545],[466,545],[468,520],[482,472],[493,431],[500,410],[522,393]],
    [[1672,228],[1657,237],[1613,262],[1603,270],[1598,287],[1585,330],[1578,353],[1560,373],[1552,407],[1540,443],[1525,503],[1514,550],[1672,560]]];
  const hills = [[0,466],[640,467],[740,459],[860,472],[960,471],[1140,454],[1280,467],[1410,452],[1530,459],[1672,460]], carvings = [[143,264,211,341],[74,350,245,452],[354,322,406,374],[328,372,416,482],[516,436,619,499]];
  const along = x => { for (let i = 1; i < hills.length; i++) if (x <= hills[i][0]) { const [a, b] = [hills[i - 1], hills[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return hills.at(-1)[1]; };
  const L = new Float32Array(N), land = new Float32Array(N), rock = new Float32Array(N), carve = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = i % W, y = (i / W) | 0, [r, g, b] = [0, 1, 2].map(c => plate.data[i * 4 + c] / 255); L[i] = r * .3 + g * .59 + b * .11;
    if (y > 200 && y < 560 && (x < 650 || x > 1505)) rock[i] = Math.max(...stones.map(p => smooth(-1.6, .6, inside(p, x, y))));
    land[i] = Math.max(rock[i], smooth(-2, 2, y - along(x))); rock[i] *= smooth(520, 495, y);
    for (const [a, c, d, e] of carvings) if (x > a && x < d && y > c && y < e) carve[i] = smooth(.60, .50, L[i]) * rock[i];
  }
  const blur = (from, s) => { const r = Math.round(s * 1.2); let a = from; for (let n = 0; n < 3; n++) for (const [dx, dy, span, lines] of [[1, W, W, H], [W, 1, H, W]]) { const b = new Float32Array(N); for (let l = 0; l < lines; l++) { let sum = 0; const at = k => a[l * dy + clamp(k, 0, span - 1) * dx]; for (let k = -r; k <= r; k++) sum += at(k); for (let k = 0; k < span; k++) { b[l * dy + k * dx] = sum / (2 * r + 1); sum += at(k + r + 1) - at(k - r); } } a = b; } return a; };
  // 雲：比四周亮的地方；石碑先補成四周的平均，才不會跟著轉
  const v = new Float32Array(N), w = new Float32Array(N); for (let i = 0; i < N; i++) { w[i] = 1 - land[i]; v[i] = L[i] * w[i]; }
  const a = blur(v, 30), b = blur(w, 30), mask = blank(W, H);
  for (let i = 0; i < N; i++) { mask.data[i * 4] = 255 * land[i]; mask.data[i * 4 + 1] = 255 * smooth(.012, .17, (L[i] - a[i] / Math.max(.02, b[i])) * w[i]); mask.data[i * 4 + 2] = 255 * carve[i]; mask.data[i * 4 + 3] = 255; }
  webp(mask, 'eclipse-mask', 'full', 1254, 92, false);
  webp(mask, 'eclipse-mask', 'small', 836, 88, false);
  record('eclipse-mask', '黯月荒原主景的遮罩：天空以外的地方、雲、石碑上的刻紋');
}

// ── 天體：左上黑日、右上滿月、左下日輪、右下日月合一。透明度拉開，光暈由著色器畫 ──
{
  const orbs = read('eclipse/orbs.png');
  for (let i = 0; i < orbs.w * orbs.h; i++) orbs.data[i * 4 + 3] = 255 * smooth(24, 232, orbs.data[i * 4 + 3]);
  bleed(orbs, 8);
  webp(orbs, 'eclipse-orbs', 'full', 1536, 88);
  webp(orbs, 'eclipse-orbs', 'small', 900, 86);
  record('eclipse-orbs', '黯月荒原天上的黑日、滿月、日輪和日月合一');
}

// ── 單件：石塊、草、石板 ──
{
  const sheet = read('thunder/props.png'), boxes = { rocks: [1245, 368, 376, 142], grass: [823, 775, 329, 113], slab: [1249, 817, 211, 61], chip: [1465, 842, 146, 42] };
  const items = Object.entries(boxes).map(([name, [x, y, w, h]]) => {
    const part = blank(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = ((y + j) * sheet.w + x + i) * 4, q = (j * w + i) * 4; sheet.data.copy(part.data, q, p, p + 3); part.data[q + 3] = 255 * smooth(90, 225, sheet.data[p + 3]) * clamp((h - j - 3) / 6); }
    bleed(part, 6);
    return { name, ...part };
  });
  const width = 752, gap = 8, spots = { rocks: [gap, gap], grass: [gap * 2 + 376, gap], slab: [gap, gap * 2 + 142], chip: [gap * 2 + 211, gap * 2 + 142] }, h = 220, atlas = blank(width, h);
  for (const { name, w, h: rows, data } of items) for (let row = 0; row < rows; row++) data.copy(atlas.data, ((spots[name][1] + row) * width + spots[name][0]) * 4, row * w * 4, (row + 1) * w * 4);
  webp(atlas, 'eclipse-props', 'full', width, 88);
  webp(atlas, 'eclipse-props', 'small', 480, 86);
  record('eclipse-props', '黯月荒原的石塊、長草和石板');
  const round = value => +value.toFixed(5);
  mkdirSync(join(root, 'src/game/stage/sets/eclipse'), { recursive: true });
  writeFileSync(join(root, 'src/game/stage/sets/eclipse/atlas.ts'), `// 由 art/scenes/eclipse/make-textures.mjs 產生，不要手改。
/** 圖集裡每一塊的位置：左下角、寬高（0～1），以及寬除以高。 */
export const pieces = {
${items.map(({ name, w, h: rows }) => `  ${name}: { u: ${round(spots[name][0] / width)}, v: ${round(1 - (spots[name][1] + rows) / h)}, w: ${round(w / width)}, h: ${round(rows / h)}, ratio: ${round(w / rows)} },`).join('\n')}
} as const;
export type Piece = keyof typeof pieces;
`);
}
