// 千鳥第二套衣服（夜間信使服）的六種表情：在專案根目錄執行 node art/characters/chidori/night.mjs，需要 ImageMagick。
// 半身圖是拿第一套改圖換衣服，頭沒有動，所以表情直接沿用第一套：對位、校色後，只把五官範圍羽化貼上，兩套衣服才是同一張臉。
// 原始大圖不進版控，從主專案的 .scratch 讀；輸出也放那裡，再由 art/story/portraits.mjs chidori-night 做成素材。
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, save } from '../../../scripts/art/lib/img.mjs';
import { mask } from '../../story/shapes.mjs';
import { align } from './cutin/align.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url)), main = dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const art = join(main, '.scratch/anime-overhaul/art-src/characters'), base = load(join(art, 'night/bust.png')), { w, h } = base;
const { '五官範圍_底圖座標': features } = JSON.parse(readFileSync(new URL('faces-align.json', import.meta.url), 'utf8'));
// 對位只看頭髮、耳朵和髮夾：五官每張不同，脖子以下換了衣服。
const inside = mask(w, h, [features], 0, [0, 0], 10), skip = (x, y) => y > 430 || x < 280 || x > 880 || inside[Math.floor(y) * w + Math.floor(x)] > 0;
const soft = mask(w, h, [features], 7), ring = mask(w, h, [features], 0, [0, 0], 14);

copyFileSync(join(art, 'night/bust.png'), join(art, 'final/chidori-night-bust-normal.png'));
for (const mood of ['happy', 'angry', 'surprised', 'sad', 'closed']) {
  const { im, before, after } = align(base, load(join(art, `final/chidori-bust-${mood}.png`)), skip);
  // 兩張圖的膚色深淺差一點：用五官外面那一圈皮膚的平均差校正。
  const off = [0, 0, 0]; let n = 0;
  for (let i = 0; i < w * h; i++) {
    if (!ring[i] || soft[i] > .1) continue;
    const p = i * 4;
    if (Math.min(base.d[p], im.d[p]) < 225 || Math.max(...[0, 1, 2].map(c => Math.abs(base.d[p + c] - im.d[p + c]))) > 30 || base.d[p + 2] < 170) continue;
    for (let c = 0; c < 3; c++) off[c] += base.d[p + c] - im.d[p + c];
    n++;
  }
  const out = { w, h, d: base.d.slice() };
  for (let i = 0; i < w * h; i++) if (soft[i]) for (let c = 0; c < 3; c++) out.d[i * 4 + c] += (im.d[i * 4 + c] + (n ? off[c] / n : 0) - out.d[i * 4 + c]) * soft[i];
  save(join(art, `final/chidori-night-bust-${mood}.png`), out);
  console.log(mood, `對位 ${after.blocks} 塊，中位 ${before.middle} → ${after.middle} 像素，95% ${after.most}；校色`, off.map(v => (v / Math.max(1, n)).toFixed(1)).join(' '), n);
}
