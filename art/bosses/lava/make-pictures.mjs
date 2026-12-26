// 炎蜥的兩張小圖：港口、地圖、公告卡用的探頭圖，和戰後對話裡平靜的炎蜥。用法：node art/bosses/lava/make-pictures.mjs <放炎蜥原始大圖的資料夾>
// 需要 ImageMagick。原始大圖不進版控，放 .scratch/anime-overhaul/art-src/bosses/lava/。
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2], root = fileURLToPath(new URL('../../../src/assets/', import.meta.url));
if (!source) throw Error('請指定放炎蜥原始大圖的資料夾');
const magick = args => execFileSync('magick', args, { maxBuffer: 1 << 28 }).toString();
function make(id, use, from, sizes, { scene, boss, trim, tilt }) {
  const files = {};
  mkdirSync(join(root, id), { recursive: true });
  for (const [name, width] of Object.entries(sizes)) {
    const out = join(root, id, name + '.webp');
    magick([join(source, from), '-channel', 'A', '-level', '4%,100%', '+channel', '-background', 'none', ...tilt ? ['-rotate', String(tilt)] : [], ...trim ? ['-trim', '+repage'] : [], '-alpha', 'background', '-resize', width + 'x', '-quality', '86', '-define', 'webp:method=6', '-define', 'webp:alpha-quality=92', '-strip', out]);
    const [w, h] = magick(['identify', '-format', '%w %h', out]).split(' ').map(Number);
    files[name] = { file: name + '.webp', width: w, height: h };
    console.log(id, name, `${w}x${h}`, (statSync(out).size / 1024).toFixed(0) + ' KB');
  }
  writeFileSync(join(root, id, 'asset.json'), JSON.stringify({ id, use, scene, ...boss ? { boss } : {}, kind: 'image', files,
    source: { kind: 'original', method: `炎蜥定稿圖${tilt ? '轉成抬頭的角度、' : ''}縮小後壓縮`, record: 'art/bosses/lava/record.json' }, license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' } }, null, 2) + '\n');
}
// 炎蜥又長又扁，直接縮小會整隻藏在出發按鈕後面；轉成抬頭往上撲，高度才和其他首領差不多。
make('scenes/harbor-foe-lava', '出發討伐按鈕、地圖和公告卡上的炎蜥', 'final/stage-1.png', { full: 480 }, { scene: 'port', trim: true, tilt: 17 });
make('bosses/lava-calm', '戰後對話：恢復平靜的炎蜥', 'final/lava-calm-soft.png', { full: 1000, small: 640 }, { scene: 'story', boss: 'lava' });
