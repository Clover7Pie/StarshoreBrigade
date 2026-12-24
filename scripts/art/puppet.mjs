// 小人素材生產線：從圖和對位資料做出遊戲用的成品，並輸出檢查圖。步驟說明在 art/characters/README.md。
//   node scripts/art/puppet.mjs chidori              做這位角色的頭手和全部衣服
//   node scripts/art/puppet.mjs chidori night        只做一套衣服（加上頭手）
//   node scripts/art/puppet.mjs fit chidori night    新衣服自動對位，把數值寫回資料檔
//   node scripts/art/puppet.mjs fit homura head      新角色的臉和頭髮自動對位
//   node scripts/art/puppet.mjs swords [劍的代號]     做全部的劍，或只做一把
// 需要 ImageMagick。原始大圖不進版控，預設從主專案的 .scratch/anime-overhaul/ 讀，可用 --source 指定；
// 檢查圖預設放 .scratch/puppet-check/，可用 --out 指定。
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sharedRig } from '../../src/game/puppet/rig.ts';
import { headProblems, outfitProblems, swordProblems } from './lib/check.mjs';
import { bleedColor, clean } from './lib/clean.mjs';
import { cutHead, cutOutfit, findParts, fitHead, fitParts, gripOf, toolsOf } from './lib/cut.mjs';
import { cutLayers } from './lib/layers.mjs';
import { crop, drawAffine, load, magick, make, saveWebp, save } from './lib/img.mjs';
import { half } from './lib/register.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = resolve(option('--source') ?? join(main(), '.scratch/anime-overhaul')), out = resolve(option('--out') ?? join(root, '.scratch/puppet-check'));
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const stop = (list) => { console.error('先補齊再跑：\n - ' + list.join('\n - ')); process.exit(1); };
const needs = (file, what) => { if (!existsSync(join(root, file))) stop([`沒有 ${file}（${what}）`]); return read(file); };
const exists = (file) => existsSync(join(source, file));
const sheets = new Map();
/** 讀原始大圖，去掉低透明的髒點和底色滲入。 */
const sheet = (file) => { if (!sheets.has(file)) sheets.set(file, clean(load(join(source, file)))); return sheets.get(file); };
const template = 'art/characters/puppet/template.json', T = needs(template, '共用切線樣板');
/** 貼圖密度：骨架 1 像素在大張圖集佔幾像素。小張是一半。 */
const density = .8, gap = 8;

// ── 打包 ──
const edges = (im, th = 2) => {
  let x0 = im.w, y0 = im.h, x1 = -1, y1 = -1;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.d[(y * im.w + x) * 4 + 3] > th) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : [x0 - 4, y0 - 4, x1 - x0 + 9, y1 - y0 + 9];
};
/** 有圖的格子，一列一列記成連續的幾段。 */
function cells(im, [ox, oy, w, h], g) {
  const rows = [], has = (i, j) => {
    for (let y = Math.max(oy, j * g - 2); y < Math.min(oy + h, (j + 1) * g + 2); y++) for (let x = Math.max(ox, i * g - 2); x < Math.min(ox + w, (i + 1) * g + 2); x++) if (x >= 0 && y >= 0 && x < im.w && y < im.h && im.d[(y * im.w + x) * 4 + 3] > 3) return true;
    return false;
  };
  for (let j = Math.floor(oy / g); j * g < oy + h; j++) {
    let from = null;
    for (let i = Math.floor(ox / g); i <= Math.floor((ox + w) / g) + 1; i++) {
      const on = i * g < ox + w && has(i, j);
      if (on) from ??= i; else if (from !== null) { rows.push([j, from, i - 1]); from = null; }
    }
  }
  return rows;
}
const round = (v, n = 4) => +v.toFixed(n);
/** 把一層一層的圖排進同一張圖集，寫出大小兩份，回傳版面資料。 */
function pack(folder, layers, width) {
  const items = layers.map(({ im, map, grid, ...rest }) => {
    const rect = edges(im);
    if (!rect) throw Error(`${folder} 的「${rest.slot}」切出來是空的，檢查切線和對位`);
    const scale = density * (map ? Math.hypot(map[0], map[1]) : rest.strip ? rest.strip.across : 1);
    return { rest, im, map, grid, rect, scale, w: Math.ceil(rect[2] * scale), h: Math.ceil(rect[3] * scale) };
  }).sort((a, b) => b.h - a.h);
  let x = gap, y = gap, row = 0;
  for (const item of items) {
    if (item.w + gap * 2 > width) throw Error(`${folder} 的「${item.rest.slot}」寬 ${item.w}，圖集只有 ${width}，放不下會被裁掉；把這個零件切小一點`);
    if (x + item.w + gap > width) { x = gap; y += row + gap; row = 0; }
    [item.x, item.y] = [x, y];
    x += item.w + gap; row = Math.max(row, item.h);
  }
  const height = Math.ceil((y + row + gap) / 4) * 4, atlas = make(width, height);
  for (const { im, rect, x, y, w, h } of items) {
    const kx = rect[2] / w, ky = rect[3] / h;
    drawAffine(atlas, im, [kx, 0, 0, ky, rect[0] - x * kx, rect[1] - y * ky], { ss: 3, box: [x, y, x + w, y + h] });
  }
  write(folder, atlas);
  return {
    size: [width, height],
    layers: items.map(({ rest, im, map, grid, rect, x, y, w, h }) => ({
      ...rest, rect, at: [x / width, y / height, w / width, h / height].map((v) => round(v, 6)), grid, cells: cells(im, rect, grid), ...map ? { map: map.map((v) => round(v, 5)) } : {},
    })),
  };
}
function write(folder, full) {
  const path = join(root, 'src/assets', folder);
  mkdirSync(path, { recursive: true });
  saveWebp(join(path, 'full.webp'), bleedColor(full, 200, 7), 90);
  saveWebp(join(path, 'small.webp'), bleedColor(half(full), 200, 4), 90);
}
const lines = (value) => '{\n' + Object.entries(value).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && typeof v[0] === 'object' ? '[\n    ' + v.map((x) => JSON.stringify(x)).join(',\n    ') + '\n  ]' : JSON.stringify(v)}`).join(',\n') + '\n}\n';
function register(folder, use, [width, height], record, more = {}, layout) {
  const path = join(root, 'src/assets', folder);
  if (layout) writeFileSync(join(path, 'layout.json'), lines(layout));
  writeFileSync(join(path, 'asset.json'), lines({
    id: folder, use, scene: 'battle', kind: 'image',
    files: { full: { file: 'full.webp', width, height }, small: { file: 'small.webp', width: width >> 1, height: height >> 1 }, ...layout ? { layout: { file: 'layout.json' } } : {} },
    source: { kind: 'original', method: '本機 Codex 內建生圖，用 scripts/art/puppet.mjs 切件、對位、排成圖集後壓縮', record },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' }, ...more,
  }));
  console.log(folder, `${width}x${height}`, ['full.webp', 'small.webp', ...layout ? ['layout.json'] : []].map((f) => `${f} ${(statSync(join(path, f)).size / 1024).toFixed(0)} KB`).join('、'));
}

// ── 檢查圖：母圖｜組裝結果｜差異（越紅差越多）｜切線 ──
function checkSheet(id, O, M, parts, head, rig) {
  const [w, h] = T.size, n = w * h, im = make(w, h), inverse = ([a, b, c, d, e, f]) => { const D = a * d - b * c; return [d / D, -b / D, -c / D, a / D, (c * f - d * e) / D, (b * e - a * f) / D]; };
  const { shoulderF: s, wristF } = { ...sharedRig.joint, ...rig?.joint };
  for (const { slot } of rig?.layers ?? sharedRig.layers) {
    if (parts[slot]) drawAffine(im, parts[slot], [1, 0, 0, 1, 0, 0], { ss: 1 });
    for (const q of head) if (q.slot === slot && q.map && !['handN', 'fingers', 'prop'].includes(slot) && ['normal', 'relax', undefined].includes(q.variant)) {
      let m = q.map;
      if (slot === 'handF') { const a = Math.atan2(wristF[1] - s[1], wristF[0] - s[0]) - .32, c = Math.cos(a), k = Math.sin(a); m = [c * m[0] - k * m[1], k * m[0] + c * m[1], c * m[2] - k * m[3], k * m[2] + c * m[3], c * m[4] - k * m[5] + wristF[0], k * m[4] + c * m[5] + wristF[1]]; }
      drawAffine(im, q.im, inverse(m), { ss: 2 });
    }
  }
  const diff = make(w, h);
  let bad = 0, all = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 4, a = M.d[p + 3] / 255, b = im.d[p + 3] / 255, x = i % w, y = (i / w) | 0;
    let e = 0;
    for (let c = 0; c < 3; c++) e += Math.abs(M.d[p + c] * a - im.d[p + c] * b);
    e = e / 3 + Math.abs(a - b) * 60;
    // 只統計身體；近側手、馬尾和圍巾尾本來就會動，不算
    if (a > .5 && x > 470 && x < 880 && y > 300) { all++; if (e > 40) bad++; }
    diff.d.set([Math.min(255, 40 + e * 3), 40 + (b > .3 ? 40 : 0), 60 + (a > .3 ? 40 : 0), 255], p);
  }
  mkdirSync(out, { recursive: true });
  const [made, delta, file] = ['組裝.png', '差異.png', `${id}.png`].map((f) => join(out, f)), draw = (O.layers ? O.layers.flatMap(({ region = [] }) => region).map((line) => [...line, line[0]]) : Object.values({ ...T.lines, ...O.cuts })).flatMap((line) => ['-draw', `polyline ${line.map((p) => p.join(',')).join(' ')}`]);
  save(made, im); save(delta, diff);
  const mother = join(source, O.mother);
  magick(['-background', '#7c8aa6', '(', mother, '-flatten', ')', '(', made, '-flatten', ')', delta, '(', mother, '-flatten', '-fill', 'none', '-stroke', '#ff2bd6', '-strokewidth', '2', ...draw, ')', '+append', '-resize', '50%', file]);
  rmSync(made); rmSync(delta);
  const percent = 100 * bad / all;
  console.log(`${id}：身體和母圖不同的像素 ${percent.toFixed(1)}%，檢查圖 ${file}`);
  if (percent > 6) console.log(`  要注意：差超過 6%，看檢查圖第三欄哪裡發紅`);
}

// ── 三個指令 ──
const pretty = (v, ind = '') => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return JSON.stringify(v);
  const one = JSON.stringify(v);
  return one.length < 110 || ind.length >= 4 ? one : '{\n' + Object.keys(v).map((k) => `${ind}  ${JSON.stringify(k)}: ${pretty(v[k], ind + '  ')}`).join(',\n') + `\n${ind}}`;
};
/** 這套衣服的樣板：自己寫了 pieces 就用自己的零件位置，不用共用的那份。 */
const templateOf = (O) => O.pieces ? { ...T, parts: O.pieces } : T;
/** 零件圖上要找得到每個必要的零件。 */
const missingParts = (file, O) => { const list = []; if (O.parts && exists(O.parts)) findParts(sheet(O.parts), templateOf(O), list); return list.map((what) => `${file}：零件圖 ${O.parts} 裡找不到${what}`); };

function fit(who, id) {
  const file = `art/characters/${who}/puppet/outfits/${id}.json`, O = needs(file, '這套衣服的資料'), bad = [...outfitProblems(file, O, T, { exists, fitting: true, rig: needs(`art/characters/${who}/puppet/head.json`, '這位角色的頭和手').rig }), ...missingParts(file, O)];
  if (bad.length) stop(bad);
  const { fit, score } = fitParts(sheet(O.mother), sheet(O.parts), templateOf(O), O.fit);
  writeFileSync(join(root, file), pretty({ ...O, fit }) + '\n');
  console.log('對位分數（1 是完全吻合，被遮住的部分會拉低）', score);
  for (const [k, v] of Object.entries(score)) if (v < .3) console.log(`  要注意：「${k}」（${templateOf(O).parts[k].what}）只有 ${v}，檢查圖要特別看它`);
}
/** 新角色的頭：臉和頭髮對到第一套衣服的母圖上。 */
function fitFace(who) {
  const folder = `art/characters/${who}/puppet`, file = `${folder}/head.json`, C = needs(file, '這位角色的頭和手'), bad = headProblems(file, C, exists);
  if (bad.length) stop(bad);
  const text = readFileSync(join(root, file), 'utf8'), before = [C.face, ...C.hair].map((part) => JSON.stringify(part.fit));
  const score = fitHead(C, sheet(read(`${folder}/outfits/${readdirSync(join(root, folder, 'outfits')).sort()[0]}`).mother), sheet);
  // 只換數值，檔案其他地方原樣留著
  let rest = text, done = '';
  [C.face, ...C.hair].forEach((part, i) => { const key = `"fit": ${before[i]}`, at = rest.replaceAll('"fit":[', '"fit": [').indexOf(key); if (at < 0) throw Error(`${file} 裡找不到 ${key}`); const spaced = rest.replaceAll('"fit":[', '"fit": ['); done += spaced.slice(0, at) + `"fit": ${JSON.stringify(part.fit)}`; rest = spaced.slice(at + key.length); });
  writeFileSync(join(root, file), done + rest);
  console.log('頭的對位分數', score);
}
function character(who, only) {
  const folder = `art/characters/${who}/puppet`, headFile = `${folder}/head.json`, C = needs(headFile, '這位角色的頭和手');
  const ids = readdirSync(join(root, folder, 'outfits')).filter((f) => f.endsWith('.json')).map((f) => basename(f, '.json')).filter((id) => !only || id === only).sort();
  if (!ids.length) stop([`沒有 ${folder}/outfits/${only ?? '<衣服>'}.json（衣服的資料）`]);
  const outfits = ids.map((id) => [id, `${folder}/outfits/${id}.json`, read(`${folder}/outfits/${id}.json`)]);
  const bad = [...headProblems(headFile, C, exists), ...outfits.flatMap(([, file, O]) => [...outfitProblems(file, O, T, { exists, rig: C.rig }), ...missingParts(file, O)])];
  if (bad.length) stop(bad);
  const head = cutHead(C, sheet), { size, layers } = pack(`characters/${who}`, head, 1024), record = `art/characters/${who}/record.json`;
  register(`characters/${who}`, `${C.name}小人的頭和手`, size, record, {}, { name: C.name, grip: gripOf(C.hands.grip), ...C.rig ? { rig: C.rig } : {}, ...C.props ? { tools: toolsOf(C.props) } : {}, layers });
  for (const [id, file, O] of outfits) {
    const M = sheet(O.mother);
    if (M.w !== T.size[0] || M.h !== T.size[1]) stop([`${file}：母圖 ${O.mother} 要是 ${T.size.join('×')}，現在是 ${M.w}×${M.h}`]);
    const parts = (O.layers ? cutLayers : cutOutfit)(M, sheet(O.parts), O, templateOf(O)), name = `characters/${who}-${id}`;
    const packed = pack(name, Object.entries(parts).map(([slot, im]) => ({ slot, im, grid: 16 })), 1024);
    register(name, `${C.name}小人的衣服：${O.name}`, packed.size, record, {}, { name: O.name, layers: packed.layers });
    checkSheet(`${who}-${id}`, O, M, parts, head, C.rig);
  }
}
/** 劍的資料放 art/swords/<代號>/sword.json（正式的劍）或 art/characters/puppet/swords/<代號>.json（試作的三把）；同代號以前者為準。 */
function swords(only) {
  const all = new Map(), add = (folder, path) => { if (existsSync(join(root, folder))) for (const f of readdirSync(join(root, folder))) { const file = path(f); if (file && existsSync(join(root, file[1]))) all.set(...file); } };
  add('art/characters/puppet/swords', (f) => [basename(f, '.json'), `art/characters/puppet/swords/${f}`]);
  add('art/swords', (f) => [f, `art/swords/${f}/sword.json`]);
  const list = [...all].filter(([id]) => !only || id === only).map(([id, file]) => [id, file, read(file)]);
  if (!list.length) stop([`找不到劍「${only}」的資料，要放在 art/swords/${only}/sword.json`]);
  const bad = list.flatMap(([, file, W]) => swordProblems(file, W, exists));
  if (bad.length) stop(bad);
  for (const [id, file, W] of list) {
    const [x, y, w, h] = W.box, im = crop(sheet(W.sheet), ...W.box), k = W.scale, width = 800, height = Math.round(h * width / w / 2) * 2, scale = w / width, full = make(width, height);
    drawAffine(full, im, [scale, 0, 0, h / height, 0, 0], { ss: 2 });
    write(`swords/${id}`, full);
    register(`swords/${id}`, W.name, [width, height], existsSync(join(root, dirname(file), 'record.json')) ? `${dirname(file)}/record.json` : file, { sword: {
      name: W.name, box: [(x - W.grip[0]) * k, (y - W.grip[1]) * k, w * k, h * k].map((v) => round(v, 2)), tip: [(W.tip[0] - W.grip[0]) * k, (W.tip[1] - W.grip[1]) * k].map((v) => round(v, 2)), edge: round((W.edge - W.grip[0]) * k, 2), light: W.light, glow: W.glow } });
  }
}

const [command, ...rest] = args;
if (!command) stop(['要寫角色代號，例如 node scripts/art/puppet.mjs chidori']);
if (command === 'fit' && rest[1] === 'head') { fitFace(rest[0]); character(rest[0]); }
else if (command === 'fit') { if (rest.length < 2) stop(['fit 後面要寫角色和衣服，例如 fit chidori night']); fit(...rest); character(...rest); }
else if (command === 'swords') swords(rest[0]);
else character(command, rest[0]);
