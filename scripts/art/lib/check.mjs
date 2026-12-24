// 對位資料的檢查：缺什麼、在哪個檔案，用中文列出來。不讀圖的內容，單元測試也直接用這份。
import { sharedRig } from '../../../src/game/puppet/rig.ts';

const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const color = (v) => /^#[0-9a-f]{6}$/i.test(v ?? '');
const slots = new Set(sharedRig.layers.map(({ slot }) => slot));

/** need(條件, 說明)：不成立就記一筆，前面加上檔名。 */
const book = (file) => { const list = []; return { list, need: (ok, what) => { if (!ok) list.push(`${file}：${what}`); return ok; } }; };
const picture = (need, exists, key, what, path) => { if (need(path, `沒有填 ${key}（${what}的圖檔路徑）`)) need(exists(path), `${key}（${what}）找不到圖檔 ${path}`); };

/** 頭和手：`art/characters/<角色>/puppet/head.json`。 */
export function headProblems(file, C, exists = () => true) {
  const { list, need } = book(file);
  need(C.name, '沒有填 name（角色名字）');
  picture(need, exists, 'sheet', '頭和手', C.sheet);
  const F = C.face ?? {};
  for (const k of ['normal', 'closed', 'shout', 'hurt']) need(numbers(F.boxes?.[k], 4), `face.boxes.${k} 要有 [x, y, 寬, 高]（這個表情在圖上的位置）`);
  need(numbers(F.fit, 4), 'face.fit 要有 [中心x, 中心y, 旋轉度, 縮放]');
  need(F.neck?.length >= 3 && F.neck.every((p) => numbers(p, 2)), 'face.neck 要有至少 3 個點（脖子和臉的分界）');
  need(F.eyes?.list?.length && F.eyes.list.every((e) => numbers(e, 4)) && Number.isFinite(F.eyes.tilt), 'face.eyes 要有 list（每隻眼睛 [中心x, 中心y, 半寬, 半高]）和 tilt（歪幾度），用來做半閉眼');
  need(C.hair?.length, '沒有 hair（前髮、後髮）');
  for (const h of C.hair ?? []) { need(slots.has(h.slot), `hair 的 slot「${h.slot}」不是骨架裡的圖層`); need(numbers(h.box, 4) && numbers(h.fit, 4), `hair「${h.slot}」要有 box 和 fit 各 4 個數字`); }
  for (const s of C.strips ?? []) { need(sharedRig.chains[s.slot] ?? C.rig?.chains?.[s.slot], `strips 的「${s.slot}」沒有同名的擺動鏈`); need(numbers(s.box, 4) && s.along > 0 && s.across > 0, `strips「${s.slot}」要有 box、along、across`); }
  for (const k of ['grip', 'relax', 'claw', 'fist']) need(C.hands?.[k], `hands 缺「${k}」這隻手`);
  for (const [k, h] of Object.entries(C.hands ?? {})) if (h) {
    if (h.sheet) picture(need, exists, `hands.${k}.sheet`, '手', h.sheet);
    need(numbers(h.box, 4) && numbers(h.wrist, 2) && Number.isFinite(h.dir) && h.scale > 0, `hands.${k} 要有 box、wrist（手腕點）、dir（手腕到指尖的角度）、scale`);
  }
  const g = C.hands?.grip;
  if (g) need(numbers(g.at, 2) && Number.isFinite(g.sword) && g.fingers?.length >= 3, 'hands.grip 還要有 at（握點）、sword（劍的角度）、fingers（四根手指的範圍）');
  return list;
}

/** 一套衣服：`art/characters/<角色>/puppet/outfits/<衣服>.json`。fitting 為真時還沒對位也可以。 */
export function outfitProblems(file, O, T, { exists = () => true, fitting = false } = {}) {
  const { list, need } = book(file);
  need(O.name, '沒有填 name（衣服名字）');
  picture(need, exists, 'mother', '穿好衣服的母圖', O.mother);
  picture(need, exists, 'parts', '零件圖', O.parts);
  for (const k of ['cuffN', 'guardF', 'collar']) need(O.open?.[k]?.length === 3 && O.open[k].every((p) => numbers(p, 2)), `open 缺「${k}」的三個點（${{ cuffN: '近側袖口', guardF: '遠側護臂口', collar: '領口' }[k]}的左端、右端、最凸點，零件圖座標），開口會看穿`);
  for (const [k, line] of Object.entries(O.cuts ?? {})) need((T.lines[k] || /^coat[NF]$/.test(k)) && line.every((p) => numbers(p, 2)), `cuts 的「${k}」不是樣板裡的切線，或有不完整的點`);
  if (!fitting) for (const [k, t] of Object.entries(T.parts)) if (!t.unused && !t.optional || O.fit?.[k]) need(numbers(O.fit?.[k], 5), `fit 缺「${k}」（${t.what}）的對位值，先跑 fit`);
  return list;
}

/** 一把劍：`swords/<代號>.json`。 */
export function swordProblems(file, W, exists = () => true) {
  const { list, need } = book(file);
  need(W.name, '沒有填 name（劍的名字）');
  picture(need, exists, 'sheet', '劍', W.sheet);
  need(numbers(W.box, 4), '缺 box（劍在圖上的位置 [x, y, 寬, 高]）');
  need(numbers(W.grip, 2), '缺 grip（握點，劍柄中間的 [x, y]）');
  need(numbers(W.tip, 2), '缺 tip（劍尖的 [x, y]）');
  need(Number.isFinite(W.edge), '缺 edge（刃從哪個 x 開始）');
  need(W.scale > 0, '缺 scale（縮放，讓握點到劍尖約 500 像素）');
  need(W.light?.length === 3 && W.light.every(color), '缺 light（劍光由亮到暗三個色碼）');
  need(color(W.glow), '缺 glow（劍身發光的色碼）');
  if (numbers(W.grip, 2) && numbers(W.tip, 2) && Number.isFinite(W.edge)) need(W.grip[0] < W.edge && W.edge < W.tip[0], '劍尖要朝右，順序是握點、刃的起點、劍尖');
  return list;
}
