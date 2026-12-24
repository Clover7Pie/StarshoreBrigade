// 雪乃、夜月暫代的平面小人：把 Q 版定稿圖去背、縮小成戰場用的圖。票 29、30 做好會動的小人後，連同成品一起刪掉。
//   node art/effects/make-flat-actors.mjs
// 需要 ImageMagick。原始大圖不進版控，從主專案的 .scratch/anime-overhaul/art-src/characters/final/ 讀。
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean } from '../../scripts/art/lib/clean.mjs';
import { clone, drawAffine, load, make, saveWebp } from '../../scripts/art/lib/img.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const main = dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
// 四邊留白，腳底和頭頂才不會被圖的邊緣切到。座標和共用骨架相同（1172×1342）。
const W = 1172, H = 1342, pad = 14;
/**
 * 握劍的那隻手臂切下來放在圖的右邊，揮劍時才轉得動。line 是整條手臂的範圍，joint 是肩關節：
 * 關節周圍的圓兩邊都留，轉動時才不會露出缺口。
 * 尺寸和位置要和 src/game/battle/show/flat.ts 相同。
 */
const arm = { box: [270, 390, 340, 400], x: W + pad * 2 };
const cut = {
  yukino: { line: [[462, 416], [552, 416], [558, 482], [506, 566], [448, 680], [400, 790], [270, 790], [270, 640], [400, 520]], joint: [512, 440] },
  yozuki: { line: [[506, 410], [590, 410], [592, 500], [486, 590], [462, 690], [400, 790], [270, 790], [270, 640], [370, 582], [474, 500]], joint: [548, 444] },
};
const inside = (list, x, y) => { let hit = false; for (let i = 0, j = list.length - 1; i < list.length; j = i++) { const [a, b] = list[i], [c, d] = list[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) hit = !hit; } return hit; };
for (const [id, name] of [['yukino', '雪乃'], ['yozuki', '夜月']]) {
  const art = clean(load(join(main, `.scratch/anime-overhaul/art-src/characters/final/${id}-q.png`))), folder = join(root, 'src/assets/characters', id), files = {};
  const body = clone(art), limb = clone(art), { line, joint } = cut[id];
  for (let y = 0; y < art.h; y++) for (let x = 0; x < art.w; x++) { const on = inside(line, x, y), at = (y * art.w + x) * 4 + 3, far = Math.hypot(x - joint[0], y - joint[1]) > 46; if (on && far && y >= joint[1]) body.d[at] = 0; if (!on || far && y < joint[1]) limb.d[at] = 0; }
  mkdirSync(folder, { recursive: true });
  for (const [size, width] of [['full', 776], ['small', 414]]) {
    const whole = arm.x + arm.box[2], step = whole / width, height = Math.round((H + pad * 2) / step), out = make(width, height);
    drawAffine(out, body, [step, 0, 0, step, -pad, -pad], { ss: 3, box: [0, 0, Math.floor(arm.x / step), height] });
    drawAffine(out, limb, [step, 0, 0, step, arm.box[0] - arm.x, arm.box[1]], { ss: 3, box: [Math.ceil(arm.x / step), 0, width, Math.ceil(arm.box[3] / step)] });
    saveWebp(join(folder, size + '.webp'), out, 90);
    files[size] = { file: size + '.webp', width, height };
  }
  writeFileSync(join(folder, 'asset.json'), JSON.stringify({
    id: 'characters/' + id, use: `${name}在戰場上暫代的平面小人`, scene: 'battle', kind: 'image', files,
    source: { kind: 'original', method: '本機 Codex 內建生圖的定稿，用 art/effects/make-flat-actors.mjs 去背、縮小後壓縮', record: `art/characters/${id}/record.json` },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
  }, null, 2) + '\n');
}
