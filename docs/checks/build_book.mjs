// 四份分章為唯一編輯來源。從任意工作目錄重建，--check 不寫檔。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const docs = new URL('../', import.meta.url);
const target = new URL('../StarshoreBrigade.md', docs);
const read = url => readFileSync(url, 'utf8').replace(/\r\n/g, '\n');
const files = ['01-game.md', '02-tools.md', '03-development.md', '04-replay.md'];
const chapters = files.map(file => read(new URL(file, docs)).trimEnd());
const title = '# 星岸破魔團　Starshore Brigade';
const header = [
  title, '',
  '**3D 網頁遊戲企劃與開發指南**　｜　Prototype 0.1　｜　Q1～Q120　｜　2026 年 12 月 13 日', '',
  '電腦與手機瀏覽器直接橫向遊玩，免安裝。首場單人挑戰月冠白龍，後續支援 1～4 人合作。預設填滿費用後點發光的招式名出招，設定可改為自動。', '',
  '[線上試玩](https://clover7pie.github.io/StarshoreBrigade/)　·　[離線出招示意](docs/payment.html)　·　[專案入口與概念圖](README.md)', '',
  '> 本合本由四份分章產生。編修分章後執行 `node docs/checks/build_book.mjs` 更新。本機版可完成單人首戰與戰報回放。完整 3D 戰鬥和多人連線仍在規劃階段。', '',
  ...chapters.map(c => '- [' + c.split('\n')[0].slice(2) + '](#chapter-' + c.slice(2,4) + ')'),
].join('\n');

const book = [header, ...chapters.map(c => {
  const adjusted = c.replace(/^(#{1,5}) /gm, '#$1 ')
    .replace(/\]\((?![a-z]+:|#)([^)]+)\)/gi, '](docs/$1)');
  return '<a id="chapter-' + c.slice(2,4) + '"></a>\n\n' + adjusted;
})].join('\n\n---\n\n') + '\n';

for (const [,path] of book.matchAll(/\]\((?![a-z]+:|#)([^)]+)\)/gi)) {
  if (!existsSync(new URL(path, target))) throw Error('找不到連結目標 ' + path);
}
if (process.argv.includes('--check')) {
  if (read(target) !== book) throw Error('合本與分章不一致，請執行 node docs/checks/build_book.mjs');
  console.log('PASS 合本與四章同步，合本的本地檔案連結有效');
} else {
  writeFileSync(target, book);
  console.log('已更新 StarshoreBrigade.md');
}
