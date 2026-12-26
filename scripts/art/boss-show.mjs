// 首領的特效圖集：招式用的浪、漩渦、碎石，加上被打倒後平靜的樣子。步驟說明在 art/bosses/README.md。
//   node scripts/art/boss-show.mjs crab
// 讀 art/bosses/<代號>/show.json，成品放 src/assets/bosses/<代號>-show/。原始大圖和檢查圖的位置與 boss.mjs 相同。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { showProblems } from './boss-check.mjs';
import { bleedColor, clean } from './lib/clean.mjs';
import { ss } from './lib/geo.mjs';
import { blur1, clone, components, crop, drawAffine, flatten, load, make, save, saveWebp } from './lib/img.mjs';
import { half } from './lib/register.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = resolve(option('--source') ?? join(main(), '.scratch/anime-overhaul')), out = resolve(option('--out') ?? join(root, '.scratch/boss-check'));
const stop = (list) => { console.error('先補齊再跑：\n - ' + list.join('\n - ')); process.exit(1); };
const id = args[0], file = `art/bosses/${id}/show.json`;
if (!id) stop(['要寫首領代號，例如 node scripts/art/boss-show.mjs crab']);
if (!existsSync(join(root, file))) stop([`沒有 ${file}`]);
const S = JSON.parse(readFileSync(join(root, file), 'utf8')), bad = showProblems(file, S, (path) => existsSync(join(source, path)));
if (bad.length) stop(bad);

const folder = join(source, S.folder), sheets = Object.fromEntries(Object.entries(S.sheets).map(([k, f]) => [k, clean(load(join(folder, f)))])), pad = 3, items = [];
const add = (name, im, density) => items.push({ name, im, density, w: Math.ceil(im.w * density), h: Math.ceil(im.h * density) });
for (const [name, { sheet, box: [x, y, w, h], density = 1, many, melt }] of Object.entries(S.pieces)) {
  const im = crop(sheets[sheet], x - pad, y - pad, w + pad * 2, h + pad * 2);
  // 只留最大的一塊，旁邊那張伸進框裡的角不會一起剪進來
  if (!many) { const { list, L } = components(im, 0); for (let i = 0; i < L.length; i++) if (L[i] && L[i] !== list[0].id) im.d[i * 4 + 3] = 0; }
  // 水浪的底是平切的，淡出去才會融進沙灘
  if (melt) for (let i = 0; i < im.w * im.h; i++) im.d[i * 4 + 3] *= ss(1, 1 - melt, (((i / im.w) | 0) + .5) / im.h);
  add(name, im, density);
}

// ── 平靜的樣子與眼皮 ──
let calm;
if (S.calm) {
  const whole = clean(load(join(folder, S.calm.file))), { d, w: W, h: H } = whole;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 2) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const rect = [x0 - pad, y0 - pad, x1 - x0 + 1 + pad * 2, y1 - y0 + 1 + pad * 2], { density = 1, lids = [], paint, bare } = S.calm;
  // 眼皮的顏色：下緣的線、上半、下半。沒寫 paint 就是巨蟹臉上的暗紫
  const [edge, upper, lower] = paint ?? [[30, 12, 28], [70, 42, 66], [86, 54, 80]];
  // 不能蓋到的眉甲：巨蟹是紅色的，其他首領是偏紫的石頭；bare＝臉上沒有眉甲，整塊都塗
  const brow = bare ? () => false : paint ? (o) => d[o + 2] > d[o + 1] + 4 && d[o] + d[o + 1] + d[o + 2] > 210 : (o) => d[o] > 120 && d[o + 1] < 100 && d[o + 2] > 50;
  add('calm', crop(whole, ...rect), density);
  calm = { art: 'calm', rect, lids: lids.map(({ at: [cx, cy], radius: [rx, ry] }, n) => {
    // 眼皮：把眼睛塗成臉的暗色，只塗原本是眼睛或臉的地方，眉甲不動；下緣畫一道往下彎的線
    const box = [cx - rx - 4, cy - ry - 4, rx * 2 + 9, ry * 2 + 9], im = make(box[2], box[3]), m = new Float32Array(im.w * im.h);
    for (let i = 0; i < m.length; i++) {
      const x = i % im.w - rx - 4, y = ((i / im.w) | 0) - ry - 4, o = ((cy + y) * W + cx + x) * 4;
      m[i] = Math.hypot(x / rx, y / ry) < 1 && !brow(o) ? 1 : 0;
      const line = Math.abs(y - ry * .34 * (1 - 1.5 * (x / rx) ** 2)) < 2.6 && Math.abs(x) < rx * .86, shade = y < -ry * .1;
      im.d.set(line ? edge : shade ? upper : lower, i * 4);
    }
    const soft = blur1(m, im.w, im.h, .8);
    for (let i = 0; i < m.length; i++) im.d[i * 4 + 3] = soft[i] * 255;
    add('lid-' + n, im, density);
    return { art: 'lid-' + n, rect: box };
  }) };
}

// ── 打包：高的先放，剩下的空位切成右邊和下面兩塊給矮的 ──
const width = 2048, gap = 10;
let free = [{ x: gap, y: gap, w: width - gap, h: Infinity }], bottom = 0;
for (const item of [...items].sort((a, b) => b.h - a.h)) {
  const w = item.w + gap, h = item.h + gap, spot = free.filter((f) => f.w >= w && f.h >= h).sort((a, b) => a.y + h - b.y - h || a.w - b.w)[0];
  if (!spot) throw Error(`「${item.name}」寬 ${item.w}，圖集只有 ${width}，把 density 調小`);
  [item.x, item.y] = [spot.x, spot.y];
  bottom = Math.max(bottom, spot.y + h);
  free = [...free.filter((f) => f !== spot), { x: spot.x + w, y: spot.y, w: spot.w - w, h }, { x: spot.x, y: spot.y + h, w: spot.w, h: spot.h - h }].filter((f) => f.w > 40 && f.h > 40);
}
const height = Math.ceil(bottom / 8) * 8, atlas = make(width, height);
for (const { im, x, y, w, h } of items) drawAffine(atlas, im, [im.w / w, 0, 0, im.h / h, -x * im.w / w, -y * im.h / h], { ss: w === im.w ? 1 : 3, box: [x, y, x + w, y + h] });
const path = join(root, 'src/assets/bosses', id + '-show'), round = (v) => +v.toFixed(6);
mkdirSync(path, { recursive: true });
saveWebp(join(path, 'full.webp'), bleedColor(clone(atlas), 12, 9), 90);
saveWebp(join(path, 'small.webp'), bleedColor(half(atlas), 12, 5), 90);
const arts = Object.fromEntries(items.map(({ name, im, x, y, w, h }) => {
  const { pivot = [.5, .5], water } = S.pieces[name] ?? {};
  // 四周多留的邊也算進去，對準點才不會偏
  return [name, { at: [x / width, y / height, w / width, h / height].map(round), size: [im.w, im.h], pivot: pivot.map((v, k) => { const long = (k ? im.h : im.w); return S.pieces[name] ? round((v * (long - pad * 2) + pad) / long) : v; }), ...water ? { water } : {} }];
}));
writeFileSync(join(path, 'layout.json'), '{\n  "arts": {\n' + Object.entries(arts).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + `\n  }${calm ? `,\n  "calm": ${JSON.stringify(calm)}` : ''}\n}\n`);
writeFileSync(join(path, 'asset.json'), JSON.stringify({
  id: `bosses/${id}-show`, use: `${S.name}的招式特效、碎石與平靜的樣子`, scene: 'battle', boss: id, kind: 'image',
  files: { full: { file: 'full.webp', width, height }, small: { file: 'small.webp', width: width >> 1, height: height >> 1 }, layout: { file: 'layout.json' } },
  source: { kind: 'original', method: '本機 Codex 內建生圖，用 scripts/art/boss-show.mjs 去背、排成圖集後壓縮', record: `art/bosses/${id}/record.json` },
  license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
}, null, 2) + '\n');
mkdirSync(out, { recursive: true });
save(join(out, `${id}-特效圖集.png`), flatten(atlas));
console.log(`bosses/${id}-show`, `${width}x${height}`, `${items.length} 張`, ['full.webp', 'small.webp'].map((f) => `${f} ${(statSync(join(path, f)).size / 1024).toFixed(0)} KB`).join('、'), `檢查圖在 ${out}`);
