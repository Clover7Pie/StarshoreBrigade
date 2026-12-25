// 把定稿的半身圖做成對話用的立繪。用法：node art/story/portraits.mjs [角色…]　需要 ImageMagick。
// 每位角色輸出一張拼圖：去背的半身、六種表情和各自的閉眼版、要另外擺動的零件（例如辮子）。
// 表情以「一般」為底，只換五官的範圍，所以換表情時瀏海和臉的輪廓一個像素都不動。
// 對位資料在 portraits/<角色>.json，座標都是定稿圖（1024×1536）的像素；原始大圖不進版控。
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bleedColor } from '../../scripts/art/lib/clean.mjs';
import { clone, crop, load, magick, make, saveWebp } from '../../scripts/art/lib/img.mjs';
import { mask, shrink } from './shapes.mjs';

const at = path => fileURLToPath(new URL(path, import.meta.url));
const root = at('../../'), main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const finals = process.env.PORTRAIT_SOURCE ?? join(main(), '.scratch/anime-overhaul/art-src/characters/final/');
const moods = ['normal', 'happy', 'angry', 'sad', 'surprised', 'closed'], pad = 8;

const blend = (to, from, m) => { for (let i = 0; i < to.w * to.h; i++) for (let c = 0; c < 3; c++) to.d[i * 4 + c] = to.d[i * 4 + c] + (from.d[i * 4 + c] - to.d[i * 4 + c]) * m[i]; return to; };

/** 平底去背，保留原本的描邊。底色從四邊長進來；交界的像素依「底色混了多少描邊色」換算透明度。做法同 art/title/make-textures.mjs。 */
export function cutout(im, { holes = true } = {}) {
  const { w, h, d } = im, n = w * h, back = new Uint8Array(n);
  const corner = x0 => [0, 1, 2].map(c => { let sum = 0; for (let y = 4; y < 16; y++) for (let x = 0; x < 12; x++) sum += d[(y * w + x0 + x) * 4 + c]; return sum / 144; });
  const a = corner(4), b = corner(w - 16), base = (x, c) => a[c] + (b[c] - a[c]) * x / w;
  const off = p => Math.max(...[0, 1, 2].map(c => Math.abs(d[p * 4 + c] - base(p % w, c))));
  const near = p => { const x = p % w, out = []; if (x) out.push(p - 1); if (x < w - 1) out.push(p + 1); if (p >= w) out.push(p - w); if (p < n - w) out.push(p + w); return out; };
  const flood = (seed, limit) => { const found = [seed]; back[seed] = 1; for (let i = 0; i < found.length; i++) for (const q of near(found[i])) if (back[q] !== 1 && off(q) < limit) { back[q] = 1; found.push(q); } return found; };
  for (let x = 0; x < w; x++) if (!back[x] && off(x) < 13) flood(x, 13);
  for (let y = 0; y < h; y++) for (const p of [y * w, y * w + w - 1]) if (!back[p] && off(p) < 13) flood(p, 13);
  if (holes) for (let p = 0; p < n; p++) if (!back[p] && off(p) < 5) {
    const found = flood(p, 7), spread = found.reduce((sum, q) => sum + off(q), 0) / found.length, cool = found.reduce((sum, q) => sum + d[q * 4 + 1] - d[q * 4], 0) / found.length;
    if (found.length < 25 || spread > 4.5 || cool < -1.5) { for (const q of found) back[q] = 2; continue; }
    for (const q of found) for (const r of near(q)) if (back[r] !== 1 && off(r) < 22) flood(r, 22);
    console.log('  圍住的底色', found.length, '像素，在', found[0] % w, found[0] / w | 0);
  }
  const out = clone(im);
  for (let p = 0; p < n; p++) {
    if (back[p] === 1) { out.d[p * 4 + 3] = 0; continue; }
    const x = p % w, y = p / w | 0; let edge = false, ink = p, dark = Infinity;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const q = Y * w + X;
      if (back[q] === 1) { edge ||= Math.max(Math.abs(i), Math.abs(j)) < 3; continue; }
      const light = d[q * 4] + d[q * 4 + 1] + d[q * 4 + 2]; if (light < dark) { dark = light; ink = q; }
    }
    if (!edge) continue;
    let up = 0, down = 0;
    for (let c = 0; c < 3; c++) { const full = d[ink * 4 + c] - base(x, c); up += (d[p * 4 + c] - base(x, c)) * full; down += full * full; }
    const alpha = Math.min(1, Math.max(0, up / down));
    for (let c = 0; c < 3; c++) out.d[p * 4 + c] = d[ink * 4 + c];
    out.d[p * 4 + 3] = alpha < .1 ? 0 : Math.round(alpha * 255);
  }
  return out;
}

/** 零件挪開後會露出的一圈：用周圍的顏色往內補。零件正下方保留原圖，不會破洞。 */
function fillRing(im, m, steps) { const cut = clone(im); for (let i = 0; i < m.length; i++) if (m[i] > .5) cut.d[i * 4 + 3] = 0; bleedColor(cut, 205, steps); for (let i = 0; i < m.length; i++) cut.d[i * 4 + 3] = im.d[i * 4 + 3]; return cut; }

/** 擦掉直直的瀏海上的眉毛：每一直行拿上下兩端的顏色接起來，髮絲才不會糊掉。 */
function fillDown(im, m) {
  const { w, h, d } = im, from = clone(im).d;
  for (let x = 0; x < w; x++) for (let y = 1; y < h - 1; y++) {
    if (!m[y * w + x]) continue;
    let end = y; while (end < h - 1 && m[end * w + x]) end++;
    for (let k = y; k < end; k++) for (let c = 0, t = (k - y + 1) / (end - y + 1); c < 3; c++) d[(k * w + x) * 4 + c] = from[((y - 1) * w + x) * 4 + c] * (1 - t) + from[(end * w + x) * 4 + c] * t;
    y = end;
  }
}

function build(id) {
  const spec = JSON.parse(readFileSync(at(`portraits/${id}.json`), 'utf8')), { face } = spec, [bx, by, bw, bh] = face.box;
  console.log(spec.name);
  const art = Object.fromEntries(moods.map(mood => [mood, load(`${finals}${spec.source}-bust-${mood}.png`)])), base = art.normal;
  const cells = [], small = im => crop(im, bx, by, bw, bh), sharp = mask(bw, bh, face.zones, 2.2, face.box), soft = mask(bw, bh, face.soft, 9, face.box);
  const zone = sharp.map((v, i) => Math.max(v, soft[i])), faces = {};
  for (const mood of moods) faces[mood] = mood === 'normal' ? small(base) : blend(small(base), small(art[mood]), zone);
  // 閉眼的來源要先擦掉它自己的眉毛，免得和別的表情的眉毛疊成兩道。
  const calm = clone(faces.closed), brow = mask(bw, bh, face.tidy, 0, face.box, 1.6);
  if (face.straight) fillDown(calm, brow);
  else if (face.tidy.length) { for (let i = 0; i < brow.length; i++) if (brow[i]) calm.d[i * 4 + 3] = 0; bleedColor(calm, 205, 16); for (let i = 0; i < brow.length; i++) calm.d[i * 4 + 3] = 255; }
  const eyes = mask(bw, bh, face.eyes.map(({ area }) => area), 1.6, face.box);
  for (const mood of moods) {
    cells.push({ id: mood, im: faces[mood] });
    if (mood === 'closed') continue;
    // 閉眼版：這個表情的眉毛和嘴，加上閉起來的眼睛。透明度記著眼睛的範圍（128～255），眨到一半時用。
    const kept = mask(bw, bh, face.brows[mood] ?? [], .7, face.box), lids = eyes.map((v, i) => v * (1 - kept[i])), shut = blend(clone(faces[mood]), calm, lids);
    for (let i = 0; i < lids.length; i++) shut.d[i * 4 + 3] = 128 + Math.round(127 * lids[i]);
    cells.push({ id: mood + '-shut', im: shut });
  }
  let body = cutout(base);
  // 臉的範圍比頭髮寬時，格子裡會帶到底色：照去背後的透明度挖掉。
  const hole = small(body);
  for (const { id: cell, im } of cells) if (!cell.endsWith('-shut')) for (let i = 0; i < bw * bh; i++) if (hole.d[i * 4 + 3] < 255) for (let c = 0; c < 4; c++) im.d[i * 4 + c] = hole.d[i * 4 + c];
  const parts = [];
  for (const { id: part, poly, ring = 12 } of spec.parts) {
    const m = mask(base.w, base.h, [poly], .8, [0, 0], 1.2), xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), box = [Math.min(...xs) - 6, Math.min(...ys) - 6];
    box.push(Math.max(...xs) + 7 - box[0], Math.max(...ys) + 7 - box[1]);
    const piece = clone(body); for (let i = 0; i < m.length; i++) piece.d[i * 4 + 3] *= m[i];
    parts.push({ id: part, im: crop(piece, ...box), box });
    body = fillRing(body, mask(base.w, base.h, [poly], 0, [0, 0], 2.4), ring);
  }
  bleedColor(body, 205, pad);
  let [x0, y0, x1, y1] = [body.w, body.h, 0, 0];
  for (let y = 0; y < body.h; y++) for (let x = 0; x < body.w; x++) if (body.d[(y * body.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  // 下緣被畫面切斷，不留白邊；其他三邊留空，取樣才不會沾到隔壁。
  const main = { box: [x0, y0, x1 - x0, y1 - y0], im: crop(body, x0, y0, x1 - x0, y1 - y0) };

  // 排版：左邊半身，右邊三欄表情，零件接在表情下面。
  const place = [], left = main.im.w + pad * 2; place.push([main.im, 0, pad]);
  cells.forEach((cell, i) => { cell.at = [left + (i % 3) * (bw + pad), pad + (i / 3 | 0) * (bh + pad)]; place.push([cell.im, ...cell.at]); });
  let px = left; const py = pad + 4 * (bh + pad);
  // 直的零件放倒，省高度。
  for (const part of parts) { part.at = [px, py]; part.im = turn(part.im); place.push([part.im, px, py]); px += part.im.w + pad; }
  const W = Math.ceil(Math.max(left + 3 * (bw + pad), px) / 4) * 4, H = Math.ceil(Math.max(main.im.h + pad, py + Math.max(0, ...parts.map(p => p.im.h)) + pad) / 4) * 4, sheet = make(W, H);
  for (const [im, x, y] of place) for (let j = 0; j < im.h; j++) for (let i = 0; i < im.w; i++) for (let c = 0, p = ((y + j) * W + x + i) * 4, q = (j * im.w + i) * 4; c < 4; c++) sheet.d[p + c] = im.d[q + c];
  frame(sheet, cells, bw, bh);

  const out = at(`../../src/assets/portraits/${id}/`); mkdirSync(out, { recursive: true });
  saveWebp(out + 'full.webp', sheet, 88);
  const half = shrink(sheet, .7), { w, h } = half;
  saveWebp(out + 'small.webp', half, 85);
  const curve = ([[xa, ya], [xb, yb], [xc, yc]]) => { const p = (yb - ya) / (xb - xa), q = ((yc - ya) / (xc - xa) - p) / (xc - xb), n = v => +v.toFixed(6); return [n(ya - p * xa + q * xa * xb), n(p - q * (xa + xb)), n(q)]; };
  writeFileSync(out + 'layout.json', JSON.stringify({
    art: [base.w, base.h], sheet: [W, H], body: { box: main.box, at: [0, pad] },
    face: { box: face.box, moods: Object.fromEntries(moods.map(mood => [mood, { open: cells.find(c => c.id === mood).at, shut: cells.find(c => c.id === (mood === 'closed' ? mood : mood + '-shut')).at }])),
      split: (face.eyes[0].lid[2][0] + face.eyes[1].lid[0][0]) / 2, lids: face.eyes.map(({ lid }) => curve(lid)) },
    parts: parts.map(({ id: part, box, at: spot }) => ({ id: part, box, at: spot })),
  }) + '\n');
  writeFileSync(out + 'asset.json', JSON.stringify({ id: 'portraits/' + id, use: `${spec.name}的大立繪：半身、六種表情和眨眼`, scene: 'story', kind: 'image',
    files: { full: { file: 'full.webp', width: W, height: H }, small: { file: 'small.webp', width: w, height: h }, layout: { file: 'layout.json' } },
    source: { kind: 'original', method: '本機 Codex 內建生圖的定稿，用 art/story/portraits.mjs 去背、合成表情、拼成一張後壓縮', record: 'art/story/README.md' },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' } }, null, 2) + '\n');
  if (process.env.PORTRAIT_DEBUG) magick(['-size', `${W}x${H}`, '-depth', '8', 'rgba:-', `${process.env.PORTRAIT_DEBUG}/${id}.png`], Buffer.from(sheet.d.buffer));
}
/** 轉 90 度：原本的 (x, y) 變成 (y, x)。 */
function turn(im) { const o = make(im.h, im.w); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) for (let c = 0; c < 4; c++) o.d[(x * o.w + y) * 4 + c] = im.d[(y * im.w + x) * 4 + c]; return o; }
/** 表情格子往外多畫一圈邊緣的顏色，縮小取樣時才不會混到透明。 */
function frame(sheet, cells, bw, bh) {
  for (const { at: [x, y] } of cells) for (let j = -pad / 2; j < bh + pad / 2; j++) for (let i = -pad / 2; i < bw + pad / 2; i++) {
    if (i >= 0 && j >= 0 && i < bw && j < bh) continue;
    const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= sheet.w || Y >= sheet.h) continue;
    const q = ((y + Math.min(bh - 1, Math.max(0, j))) * sheet.w + x + Math.min(bw - 1, Math.max(0, i))) * 4;
    for (let c = 0; c < 4; c++) sheet.d[(Y * sheet.w + X) * 4 + c] = sheet.d[q + c];
  }
}

const wanted = process.argv.slice(2);
for (const file of readdirSync(at('portraits'))) if (file.endsWith('.json') && (!wanted.length || wanted.includes(file.slice(0, -5)))) build(file.slice(0, -5));
