// 大招特寫的素材：所有角色和十一把劍共用這支。需要 ImageMagick，在專案根目錄執行。
//   node art/characters/chidori/cutin/make.mjs homura        做這位角色的底圖、閉眼貼片、手指遮罩
//   node art/characters/chidori/cutin/make.mjs chidori-night 做她的另一套衣服（<角色>-<衣服>），資料在 art/characters/<角色>/cutin/<衣服>.json
//   node art/characters/chidori/cutin/make.mjs swords [代號]  做正常長度的平面劍，全部或只做一把
// 角色資料在 art/characters/<角色>/cutin/cutin.json，劍的資料在 art/swords/<代號>/cutin.json，欄位說明在同資料夾 notes.md。
// 原始大圖不進版控，預設從主專案的 .scratch/anime-overhaul/ 讀，可用 --source 指定；--check 資料夾 會另存底圖和配準結果供人眼檢查。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bleedColor, clean } from '../../../../scripts/art/lib/clean.mjs';
import { blur1, clone, components, crop, drawAffine, load, make, save, saveWebp } from '../../../../scripts/art/lib/img.mjs';
import { align } from './align.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url)), args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = resolve(option('--source') ?? join(main(), '.scratch/anime-overhaul')), check = option('--check');
const read = (file) => { if (!existsSync(join(root, file))) { console.error('沒有 ' + file); process.exit(1); } return JSON.parse(readFileSync(join(root, file), 'utf8')); };
const art = (file) => { const path = join(source, file); if (!existsSync(path)) { console.error('沒有原始大圖 ' + path); process.exit(1); } return load(path); };
const peek = (name, im) => { if (check) { mkdirSync(check, { recursive: true }); save(join(check, name + '.png'), im); } };

// ── 遮罩：整張畫布大小，0～1 ──
function mask([w, h], polygons, soft = 0) {
  const out = new Float32Array(w * h);
  for (const P of polygons) for (let y = 0; y < h; y++) {
    const cuts = [], at = y + .5;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j]; if (ay > at !== by > at) cuts.push(ax + (at - ay) / (by - ay) * (bx - ax)); }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.max(0, Math.ceil(cuts[k] - .5)); x < Math.min(w, cuts[k + 1] - .5); x++) out[y * w + x] = 1;
  }
  return soft ? blur1(out, w, h, soft) : out;
}
/** 去背殘留的零星雜點：和角色不相連的都清掉。 */
function tidy(im) {
  const { list, L } = components(im, 40), keep = new Set(list.filter((part, i) => !i || part.n > 400).map((part) => part.id)), near = new Uint8Array(im.w * im.h);
  for (let i = 0; i < near.length; i++) if (keep.has(L[i])) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const q = i + y * im.w + x; if (q >= 0 && q < near.length) near[q] = 1; }
  for (let i = 0; i < near.length; i++) if (!near[i]) im.d[i * 4 + 3] = 0;
  return im;
}
/** 把 from 蓋到 to 上，只在遮罩裡。改圖的顏色常整體偏一點，用遮罩邊緣一圈的差距校正。 */
function patch(to, from, M, note) {
  const { w, h } = to, wide = blur1(M, w, h, 5), off = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (wide[i] < .04 || M[i] > .02 || to.d[p + 3] < 250 || from.d[p + 3] < 250) continue;
    const far = Math.max(...[0, 1, 2].map((k) => Math.abs(to.d[p + k] - from.d[p + k])));
    if (far > 40) continue;
    for (let k = 0; k < 3; k++) off[k] += to.d[p + k] - from.d[p + k];
    n++;
  }
  if (n > 40) for (let k = 0; k < 3; k++) off[k] /= n; else off.fill(0);
  for (let i = 0; i < w * h; i++) if (M[i]) {
    const p = i * 4, m = M[i], a = to.d[p + 3] / 255 * (1 - m), b = from.d[p + 3] / 255 * m, all = a + b;
    if (all > 0) for (let k = 0; k < 3; k++) to.d[p + k] = (to.d[p + k] * a + Math.min(255, Math.max(0, from.d[p + k] + off[k])) * b) / all;
    to.d[p + 3] = all * 255;
  }
  console.log('  ' + note, '校色', off.map((v) => v.toFixed(1)).join(' '));
}
const gray = (m, [x, y, w, h], W) => { const out = make(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = m[(j + y) * W + i + x] * 255; out.d.set([v, v, v, 255], (j * w + i) * 4); } return out; };

// ── 輸出 ──
const shrink = (im, k) => { const w = Math.round(im.w * k), h = Math.round(im.h * k), out = make(w, h); return drawAffine(out, im, [im.w / w, 0, 0, im.h / h, 0, 0], { ss: 2 }); };
/** 透明處只留邊緣幾像素的鄰近顏色（縮小取樣時才不會出現白邊），再外面歸零，檔案才小。 */
const seal = (im, steps) => { for (let i = 0; i < im.d.length; i += 4) if (im.d[i + 3] < 6) im.d.fill(0, i, i + 4); return bleedColor(im, 24, steps); };
const lines = (value) => '{\n' + Object.entries(value).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n';
function publish(id, use, im, small, layout, record) {
  const folder = join(root, 'src/assets/cutins', id), less = shrink(im, small.scale);
  mkdirSync(folder, { recursive: true });
  saveWebp(join(folder, 'full.webp'), seal(im, 8), 92);
  saveWebp(join(folder, 'small.webp'), seal(less, 6), small.quality);
  writeFileSync(join(folder, 'layout.json'), lines(layout));
  writeFileSync(join(folder, 'asset.json'), lines({
    id: 'cutins/' + id, use, scene: 'battle', kind: 'image',
    files: { full: { file: 'full.webp', width: im.w, height: im.h }, small: { file: 'small.webp', width: less.w, height: less.h }, layout: { file: 'layout.json' } },
    source: { kind: 'original', method: '本機 Codex 內建生圖，用 art/characters/chidori/cutin/make.mjs 去劍、配準、裁切後壓縮', record },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
  }));
  console.log(id, `${im.w}x${im.h}`, ['full.webp', 'small.webp'].map((file) => `${file} ${(statSync(join(folder, file)).size / 1024).toFixed(0)} KB`).join('、'));
}

// ── 角色 ──
function person(id) {
  const [who, outfit = 'cutin'] = id.split('-'), folder = `art/characters/${who}/cutin/`, D = read(`${folder}${outfit}.json`), [w, h] = D.canvas, base = tidy(crop(art(D.base), 0, 0, w, h));
  const inside = (list) => { const m = mask(D.canvas, list); return (x, y) => m[Math.floor(y) * w + Math.floor(x)] > 0; };
  const face = mask(D.canvas, D.face.shapes, D.face.soft), blind = inside([...D.blind, ...D.face.shapes]);
  const place = (file, what) => { const { im, before, after } = align(base, art(file), blind); console.log(`  ${what}配準 ${after.blocks} 塊，中位 ${before.middle} → ${after.middle} 像素，95% ${after.most}`); peek(`${id}-${what}`, im); return im; };
  const plate = clone(base);
  if (D.bare) {
    const bare = tidy(place(D.bare, '無劍'));
    for (const { what, shapes, soft = .8 } of D.fill) patch(plate, bare, mask(D.canvas, shapes, soft), what);
    tidy(plate);
  }
  const shut = place(D.shut, '閉眼'), lids = clone(plate);
  patch(lids, shut, face, '閉眼');
  const [fx, fy, fw, fh] = D.face.box, closed = crop(lids, fx, fy, fw, fh);
  // 貼片只留要換的五官，其餘透明。
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) closed.d[(y * fw + x) * 4 + 3] *= Math.min(1, face[(y + fy) * w + x + fx] * 1.6);
  const M = mask(D.canvas, D.fingers.shapes, D.fingers.soft);
  peek(id + '-底圖', plate); peek(id + '-閉眼貼上', lids);

  // 底圖只留有人的範圍，貼片塞進空白角落。
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < w * h; i++) if (plate.d[i * 4 + 3] > 8) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = [Math.max(0, x0 - 6), Math.max(0, y0 - 6)];
  box.push(Math.min(w, x1 + 7) - box[0], Math.min(h, y1 + 1) - box[1]);
  const sheet = crop(plate, ...box), gap = 12, taken = [];
  const put = (im) => {
    for (let y = gap; y + im.h + gap < sheet.h; y += 4) for (let x = gap; x + im.w + gap < sheet.w; x += 4) {
      if (taken.some(([a, b, c, d]) => x < a + c + gap && a < x + im.w + gap && y < b + d + gap && b < y + im.h + gap)) continue;
      let free = true;
      for (let j = y - gap; free && j < y + im.h + gap; j += 3) for (let i = x - gap; i < x + im.w + gap; i += 3) if (sheet.d[(j * sheet.w + i) * 4 + 3]) { free = false; break; }
      if (!free) continue;
      taken.push([x, y, im.w, im.h]);
      for (let j = 0; j < im.h; j++) sheet.d.set(im.d.subarray(j * im.w * 4, (j + 1) * im.w * 4), ((y + j) * sheet.w + x) * 4);
      return [x, y];
    }
    throw Error('拼圖裡沒有空位放貼片');
  };
  const at = { hold: put(gray(M, D.fingers.box, w)), shut: put(closed) };
  publish(id, `${D.name}的大招特寫`, sheet, { scale: .86, quality: 90 }, { canvas: D.canvas, sheet: [sheet.w, sheet.h], box, face: { box: D.face.box, at: at.shut }, fingers: { box: D.fingers.box, at: at.hold }, grip: D.grip }, `${folder}record.json`);
}

// ── 劍 ──
function blade(id) {
  const W = read(`art/swords/${id}/cutin.json`), im = clean(art(W.sheet), { minArea: 60 }), [top, bottom] = W.rows;
  // 上下兩把的裝飾可能同高，所以用連在一起的塊分：重心落在 rows 裡的才是這一把。
  const { list, L } = components(im, 0), mine = list.filter((spot) => spot.cy > top && spot.cy < bottom), keep = new Set(mine.map((spot) => spot.id));
  for (let i = 0; i < L.length; i++) if (!keep.has(L[i])) im.d[i * 4 + 3] = 0;
  const x = Math.max(0, Math.min(...mine.map((spot) => spot.x0)) - 6), y = Math.max(0, Math.min(...mine.map((spot) => spot.y0)) - 6);
  const out = crop(im, x, y, Math.min(im.w, Math.max(...mine.map((spot) => spot.x1)) + 7) - x, Math.min(im.h, Math.max(...mine.map((spot) => spot.y1)) + 7) - y), { axis, pommel, grip, thick, edge, tip, wide, ...rest } = W;
  const shift = (v) => v - x;
  publish('sword-' + id, `${read(`art/swords/${id}/sword.json`).name}，大招特寫用的正常長度平面圖`, out, { scale: .75, quality: 86 },
    { size: [out.w, out.h], axis: axis - y, pommel: shift(pommel), grip: grip.map(shift), thick, edge: shift(edge), tip: [shift(tip[0]), tip[1] - y], wide, ...rest.guard ? { guard: rest.guard } : {}, ...rest.ease ? { ease: rest.ease.map(shift) } : {} }, `art/swords/${id}/cutin.json`);
}

const [what, only] = args;
if (what === 'swords') for (const id of readdirSync(join(root, 'art/swords')).filter((id) => existsSync(join(root, 'art/swords', id, 'cutin.json')) && (!only || only === id))) blade(id);
else if (what) person(what);
else { console.error('用法：make.mjs <角色> 或 make.mjs swords [代號]'); process.exit(1); }
