// 劍的成品：拿在手上的圖（full／small）、工坊大圖（large）、小圖示（icon）和素材登記，一次做完。
//   node scripts/art/swords.mjs [代號]     做全部的劍，或只做一把
// 需要 ImageMagick。資料在 art/swords/<代號>/sword.json，步驟見 art/swords/README.md。
// 原始大圖不進版控，預設從主專案的 .scratch/anime-overhaul/ 讀，可用 --source 指定。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { swordProblems } from './lib/check.mjs';
import { bleedColor, clean } from './lib/clean.mjs';
import { crop, drawAffine, load, make, saveWebp } from './lib/img.mjs';
import { half } from './lib/register.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2);
const at = args.indexOf('--source'), given = at < 0 ? null : args.splice(at, 2)[1];
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = resolve(given ?? join(main(), '.scratch/anime-overhaul'));
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const stop = (list) => { console.error('先補齊再跑：\n - ' + list.join('\n - ')); process.exit(1); };
const sheets = new Map();
const sheet = (file) => { if (!sheets.has(file)) sheets.set(file, clean(load(join(source, file)))); return sheets.get(file); };
const round = (v, n = 2) => +v.toFixed(n);
const LARGE = 1200, ICON = 128;

/**
 * 切出這把劍，寬度做成 width。shorten 是 [從哪個 x 起, 長度倍率, 厚度倍率]：之後的部分橫向收短，
 * 細長的劍身可以再以握點為中心加厚；柄和護手都不動。
 */
function cut(im, { box: [x, y, w, h], grip, shorten }, width, ss) {
  const [from, k, tall = 1] = shorten ?? [x + w, 1], head = from - x, long = head + (w - head) * k;
  const step = long / width, height = Math.round(h * width / long / 2) * 2, out = make(width, height), seam = Math.round(head / step);
  const part = crop(im, x, y, w, h);
  drawAffine(out, part, [step, 0, 0, h / height, 0, 0], { ss, box: [0, 0, seam, height] });
  // 厚度一欄一欄慢慢加上去，接縫才不會出現斷差。
  const ramp = width / 8;
  for (let u = seam; u < width; u = tall === 1 ? width : u + 1) {
    const r = Math.min(1, (u + .5 - seam) / ramp), t = 1 + (tall - 1) * r * r * (3 - 2 * r);
    drawAffine(out, part, [step / k, 0, 0, h / height / t, head - head / k, (grip[1] - y) * (1 - 1 / t)], { ss, box: [u, 0, tall === 1 ? width : u + 1, height] });
  }
  return out;
}

/** 正方形小圖示：劍斜放（尖端朝右上），細劍橫向加粗，外圈描深色邊。 */
function icon(im, { glow, lift = 1 }) {
  let src = half(im);
  let area = 0, top = src.h, bottom = 0;
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.d[(y * src.w + x) * 4 + 3] > 128) { area++; top = Math.min(top, y); bottom = Math.max(bottom, y); }
  // 平均厚度佔長度的比例太小（細劍），縮到 44px 會只剩一條線，所以加粗。
  const fat = Math.min(1.9, Math.max(1, .14 / (area / src.w / src.w))), c = Math.SQRT1_2;
  const to = (x, y) => [c * x + c * y * fat, -c * x + c * y * fat];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let y = top; y <= bottom; y++) for (let x = 0; x < src.w; x++) if (src.d[(y * src.w + x) * 4 + 3] > 64) {
    const [u, v] = to(x, y);
    x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v);
  }
  const size = ICON * 4, k = (size - 40) / Math.max(x1 - x0, y1 - y0), big = make(size, size);
  // 目標像素 → 來源像素：to() 的反函數。
  const du = (x0 + x1) / 2 - size / 2 / k, dv = (y0 + y1) / 2 - size / 2 / k;
  drawAffine(big, src, [c / k, c / k / fat, -c / k, c / k / fat, c * du - c * dv, (c * du + c * dv) / fat], { ss: 3 });
  const art = half(half(big)), out = make(ICON, ICON), rim = [1, 3, 5].map((i) => parseInt(glow.slice(i, i + 2), 16));
  // 深色的劍在小尺寸會糊成一團，整體提亮。
  for (let i = 0; i < art.d.length; i++) if (i % 4 < 3) art.d[i] = 255 * (art.d[i] / 255) ** (1 / lift);
  // 兩層描邊：貼著劍的深色邊，外面一圈光色，深淺兩種底色都分得出輪廓。
  const dist = (x, y) => {
    let best = 99;
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      const xx = x + i, yy = y + j;
      if (xx >= 0 && yy >= 0 && xx < ICON && yy < ICON && art.d[(yy * ICON + xx) * 4 + 3] > 128) best = Math.min(best, Math.hypot(i, j));
    }
    return best;
  };
  const inside = (edge, d) => Math.min(1, Math.max(0, edge + .5 - d));
  for (let y = 0; y < ICON; y++) for (let x = 0; x < ICON; x++) {
    const d = dist(x, y), dark = inside(2.4, d), a = Math.max(dark, inside(4.6, d) * .7);
    out.d.set([...[20, 16, 36].map((v, i) => v * dark + rim[i] * (1 - dark)), a * 255], (y * ICON + x) * 4);
  }
  drawAffine(out, art, [1, 0, 0, 1, 0, 0], { ss: 1 });
  return out;
}

/**
 * 剪影：以握點為原點、握點到劍尖為 1 個單位，把成品 full.webp 的透明度取樣成 128×48 的黑白格。
 * 單元測試（雲端沒有 ImageMagick）用它比對兩把劍像不像；sha 用來確認剪影是從現在這張圖做的。
 */
function silhouette(id, box, [tip]) {
  const file = join(root, 'src/assets/swords', id, 'full.webp'), im = load(file), [bx, by, bw, bh] = box, W = 128, H = 48, bits = Buffer.alloc(W * H / 8);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const x = Math.floor(((-.2 + (u + .5) / W * 1.28) * tip - bx) / bw * im.w), y = Math.floor(((v + .5 - H / 2) / H * .48 * tip - by) / bh * im.h);
    if (x >= 0 && y >= 0 && x < im.w && y < im.h && im.d[(y * im.w + x) * 4 + 3] > 128) { const i = v * W + u; bits[i >> 3] |= 1 << (i & 7); }
  }
  return { sha: createHash('sha256').update(readFileSync(file)).digest('hex'), bits: bits.toString('base64') };
}

const lines = (value) => '{\n' + Object.entries(value).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
function build(id, W) {
  const im = sheet(W.sheet), [x, y, w, h] = W.box, [gx, gy] = W.grip, s = W.scale, folder = join(root, 'src/assets/swords', id);
  const [from, k] = W.shorten ?? [x + w, 1], along = (px) => (Math.min(px, from) - gx + Math.max(0, px - from) * k) * s;
  mkdirSync(folder, { recursive: true });
  const full = cut(im, W, 800, W.shorten ? 3 : 2);
  const large = cut(im, { ...W, shorten: undefined }, LARGE, 3);
  const out = {
    // 縮小版要從補過邊色的大版做（和原本的做法一樣），所以先補大版。
    full: ['full.webp', bleedColor(full, 200, 7), 90, 0], small: ['small.webp', half(full), 90, 4],
    large: ['large.webp', large, 90, 4], icon: ['icon.webp', icon(cut(im, W, Math.round(from - x + (x + w - from) * k), 2), { glow: W.glow, lift: W.lift }), 92, 0],
  };
  const files = {};
  for (const [key, [file, image, quality, bleed]] of Object.entries(out)) {
    saveWebp(join(folder, file), bleed ? bleedColor(image, 200, bleed) : image, quality);
    files[key] = { file, width: image.w, height: image.h };
  }
  const record = 'art/swords/record.json';
  const sword = { name: W.name, box: [(x - gx) * s, (y - gy) * s, along(x + w) - (x - gx) * s, h * s].map((v) => round(v)), tip: [along(W.tip[0]), (W.tip[1] - gy) * s].map((v) => round(v)), edge: round(along(W.edge)), light: W.light, glow: W.glow };
  shapes[id] = silhouette(id, sword.box, sword.tip);
  writeFileSync(join(folder, 'asset.json'), lines({
    id: `swords/${id}`, use: W.name, scene: 'battle', kind: 'image', files,
    source: { kind: 'original', method: '本機 Codex 內建生圖，用 scripts/art/swords.mjs 切件、縮放後壓縮', record: existsSync(join(root, record)) ? record : `art/swords/${id}/sword.json` },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
    sword,
  }));
  console.log(id, Object.values(files).map((f) => `${f.file} ${f.width}x${f.height} ${(statSync(join(folder, f.file)).size / 1024).toFixed(0)} KB`).join('、'));
}

const only = args[0], ids = readdirSync(join(root, 'art/swords')).filter((id) => existsSync(join(root, 'art/swords', id, 'sword.json')) && (!only || id === only)).sort();
if (!ids.length) stop([`找不到劍「${only}」的資料，要放在 art/swords/${only}/sword.json`]);
const list = ids.map((id) => [id, `art/swords/${id}/sword.json`, read(`art/swords/${id}/sword.json`)]);
const bad = list.flatMap(([, file, W]) => swordProblems(file, W, (path) => existsSync(join(source, path))));
if (bad.length) stop(bad);
const shapesFile = join(root, 'art/swords/silhouettes.json'), shapes = existsSync(shapesFile) ? JSON.parse(readFileSync(shapesFile, 'utf8')) : {};
for (const [id, , W] of list) build(id, W);
writeFileSync(shapesFile, lines(Object.fromEntries(Object.entries(shapes).sort())));
