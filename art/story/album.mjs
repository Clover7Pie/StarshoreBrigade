// 片尾相片的背景：把各首領戰場和放晴港口的現成圖裁切、縮小，拼成一張，不另外生圖。
// 用法：node art/story/album.mjs　需要 ImageMagick。港口用的是劇情圖的背景原圖，不進版控。
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = path => fileURLToPath(new URL(path, import.meta.url)), root = at('../../');
const main = dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
const source = process.env.STORY_SOURCE ?? join(main, '.scratch/anime-overhaul/art-src/story/');
const scene = name => join(root, 'src/assets/scenes', name, 'full.webp'), out = at('../../src/assets/story/album/');
/** 一格多大、一排幾格。 */
const cell = [560, 350], across = 4;
// 稍微放亮、放柔，主角才會從背景跳出來。
const soft = ['-blur', '0x.9', '-modulate', '104,92'];
const cut = (file, box, look = soft) => ['(', file, '-crop', box, '+repage', '-resize', `${cell.join('x')}!`, ...look, ')'];
const plate = (name, x = 83) => cut(scene(name + '-plate'), `1506x941+${x}+0`);
/** 蒼岩的戰場是一塊塊疊起來的，照同樣的順序疊成一格。 */
const piece = (file, box, wide, x, y) => ['(', scene(file), '-crop', box, '+repage', '-resize', wide + 'x', ')', '-geometry', `+${x}+${y}`, '-composite'];
const stone = ['(', '(', scene('stone-sky-fair'), '-gravity', 'north', '-crop', '900x562+0+0', '+repage', '-gravity', 'northwest', '-resize', `${cell.join('x')}!`, ')',
  ...piece('stone-clouds', '2048x160+0+100', 760, -60, 190), ...piece('stone-rocks', '770x540+0+0', 330, -14, 8), ...piece('stone-rocks', '430x380+780+0', 170, 388, 26),
  ...piece('stone-clouds', '2048x210+0+260', 900, -120, 210),
  '(', '-size', '560x96', 'gradient:#a9c75f-#8bb04c', ')', '-geometry', '+0+262', '-composite',
  ...piece('stone-rocks', '440x265+0+550', 190, -8, 158), ...piece('stone-rocks', '440x265+450+550', 190, 378, 158), ...soft, ')'];

/** 順序就是格子的順序。巨蟹那格用序章的圖：牠正趴在外海替小鎮擋浪，海鷗也在。 */
const cells = {
  crab: cut(source + 'town.png', '1120x700+552+20', []), stone, forest: cut(scene('forest-clearing'), '1506x941+83+0'), lava: plate('lava', 0), frost: plate('frost'), sand: plate('sand', 0), thunder: plate('thunder'), silk: plate('silk'), dragon: plate('dragon', 0), eclipse: plate('eclipse', 0),
  chidori: cut(source + 'team-plate.png', '800x500+20+60'), homura: cut(source + 'team-plate.png', '800x500+860+60'), yukino: cut(source + 'town-plate.png', '800x500+0+60'), yozuki: cut(source + 'team-plate.png', '800x500+330+60'),
};
const names = Object.keys(cells), down = Math.ceil(names.length / across), size = [cell[0] * across, cell[1] * down], small = size.map(n => n * .7);
mkdirSync(out, { recursive: true });
const sheet = ['-size', size.join('x'), 'xc:#8fb9ef', ...names.flatMap((id, i) => [...cells[id], '-geometry', `+${i % across * cell[0]}+${Math.floor(i / across) * cell[1]}`, '-composite'])];
execFileSync('magick', [...sheet, '-define', 'webp:method=6', '-quality', '80', out + 'full.webp']);
execFileSync('magick', [...sheet, '-resize', small.join('x') + '!', '-define', 'webp:method=6', '-quality', '78', out + 'small.webp']);
writeFileSync(out + 'layout.json', JSON.stringify({ across, down, cells: names }) + '\n');
writeFileSync(out + 'asset.json', JSON.stringify({ id: 'story/album', use: '片尾相片的背景：十隻首領的戰場和放晴的港口', scene: 'credits', kind: 'image',
  files: { full: { file: 'full.webp', width: size[0], height: size[1] }, small: { file: 'small.webp', width: small[0], height: small[1] }, layout: { file: 'layout.json' } },
  source: { kind: 'original', method: '現成的戰場與劇情圖裁切、縮小後拼成一張（art/story/album.mjs）', record: 'art/story/README.md' }, license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' } }, null, 2) + '\n');
console.log(names.length, '格', size.join('x'), readFileSync(out + 'layout.json', 'utf8').trim(), statSync(out + 'full.webp').size, statSync(out + 'small.webp').size);
