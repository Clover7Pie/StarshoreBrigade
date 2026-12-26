// 寄生種子的兩張圖：蓋在牌上的標記（seed.svg 原樣），和「＋N」標籤、回血演出用的種莢。用法：node art/bosses/forest/make-seed.mjs <放巨鹿原始大圖的資料夾>
// 需要 ImageMagick。原始大圖不進版控，放 .scratch/anime-overhaul/art-src/bosses/forest/。
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2], root = fileURLToPath(new URL('../../../src/assets/bosses/', import.meta.url));
if (!source) throw Error('請指定放巨鹿原始大圖的資料夾');
function save(id, use, file, width, height, method, record) {
  writeFileSync(join(root, id, 'asset.json'), JSON.stringify({ id: 'bosses/' + id, use, scene: 'forest', boss: 'forest', kind: 'image', files: { full: { file, width, height } },
    source: { kind: 'original', method, record }, license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' } }, null, 2) + '\n');
  console.log(id, `${width}x${height}`, (statSync(join(root, id, file)).size / 1024).toFixed(0) + ' KB');
}
for (const id of ['forest-seed', 'forest-pod']) mkdirSync(join(root, id), { recursive: true });
copyFileSync(fileURLToPath(new URL('seed.svg', import.meta.url)), join(root, 'forest-seed/mark.svg'));
save('forest-seed', '手牌上的寄生種子標記', 'mark.svg', 248, 288, '以程式畫的向量圖', 'art/bosses/forest/seed.svg');
const pod = join(root, 'forest-pod/full.webp');
execFileSync('magick', [join(source, 'final/pod.png'), '-trim', '+repage', '-background', 'none', '-alpha', 'background', '-resize', '110x', '-quality', '88', '-define', 'webp:method=6', '-define', 'webp:alpha-quality=95', '-strip', pod]);
const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', pod]).toString().split(' ').map(Number);
save('forest-pod', '回血的「＋N」標籤，和種子飛回巨鹿身上的演出', 'full.webp', w, h, '從附加零件那張圖剪下來縮小', 'art/bosses/forest/record.json');
