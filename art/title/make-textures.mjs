// 把定稿原圖壓成標題用的網頁尺寸。用法：node art/title/make-textures.mjs <千鳥立繪去背圖> <海灘背景圖>
// 需要 ImageMagick。原始大圖不進版控；去背圖來自 characters/final/chidori-portrait.png。
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [portrait, beach] = process.argv.slice(2);
if (!portrait || !beach) throw Error('請指定兩張原圖');
const out = name => fileURLToPath(new URL('../../src/assets/title/' + name, import.meta.url));
const webp = (args, name, quality) => execFileSync('magick', [...args, '-quality', String(quality),
  '-define', 'webp:method=6', '-define', 'webp:alpha-quality=95', '-strip', out(name)]);

// 邊緣往內收一點再柔化，亮底和暗底都不會有灰邊。四周留 8 像素透明，取樣時不會沾到邊。
const cut = ['-channel', 'A', '-blur', '0x1.4', '-level', '42%,78%', '+channel', '-trim', '+repage', '-bordercolor', 'none', '-border', '8'];
webp([portrait, ...cut], 'chidori/full.webp', 88);
webp([portrait, ...cut, '-resize', 'x960'], 'chidori/small.webp', 86);
// 只取海平線（第 416 列）以上的天空。
const sky = ['-crop', '1672x415+0+0', '+repage'];
webp([beach, ...sky], 'sky/full.webp', 88);
webp([beach, ...sky, '-resize', '1280x'], 'sky/small.webp', 84);
