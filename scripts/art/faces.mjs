// 戰鬥介面用的頭像：從大立繪的拼圖裁出臉和頭髮，縮成正方形小圖。用法：node scripts/art/faces.mjs
// 立繪重畫之後重跑一次就好。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { magick } from './lib/img.mjs';

const people = { chidori: '千鳥', homura: '焰華', yukino: '雪乃', yozuki: '夜月' };
/** 在拼圖上抓多大一塊，髮型才看得出是誰。 */
const side = 460;
const sizes = { full: 224 };

for (const [who, name] of Object.entries(people)) {
  const from = `src/assets/portraits/${who}`, to = `src/assets/faces/${who}`, { body, face: { box: [x, y, w, h] } } = JSON.parse(readFileSync(`${from}/layout.json`, 'utf8'));
  const left = Math.round(x + w / 2 - body.box[0] + body.at[0] - side / 2), top = Math.max(body.at[1], Math.round(y + h * .45 - body.box[1] + body.at[1] - side / 2));
  mkdirSync(to, { recursive: true });
  const files = {};
  for (const [size, wide] of Object.entries(sizes)) {
    magick([`${from}/full.webp`, '-crop', `${side}x${side}+${left}+${top}`, '+repage', '-filter', 'Lanczos', '-resize', `${wide}x${wide}`, '-quality', '88', '-define', 'webp:method=6', '-define', 'webp:alpha-quality=90', `${to}/${size}.webp`]);
    files[size] = { file: `${size}.webp`, width: wide, height: wide };
  }
  writeFileSync(`${to}/asset.json`, JSON.stringify({
    id: `faces/${who}`, use: `${name}的頭像：戰鬥介面的隊友牌、自己的席位和提示`, scene: 'battle', kind: 'image', files,
    source: { kind: 'original', method: '從大立繪裁切縮小', record: 'scripts/art/faces.mjs' },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
  }, null, 2) + '\n');
}
