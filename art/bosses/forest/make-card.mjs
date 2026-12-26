// 芽牌：把共用的第五種牌換成嫩綠色、水滴形的底座和一株雙葉嫩芽。用法：node art/bosses/forest/make-card.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/forest-card/', import.meta.url);
const tones = { '#d3fff3': '#f1ffc2', '#12b7a4': '#5fae1c', '#055a63': '#1d5220' };
const socket = 'M44 11C62 20 75 34 75 52 75 70 61 82 44 82S13 70 13 52C13 34 26 20 44 11Z';
// 四角長進來的草葉
const grass = '<path d="M4 98V70C10 76 13 82 14 88 16 80 21 76 27 74 25 82 26 88 30 92 34 88 39 86 44 86 49 86 54 88 58 92 62 88 63 82 61 74 67 76 72 80 74 88 75 82 78 76 84 70V98ZM4 6H20C18 14 13 19 4 21ZM84 6H68C70 14 75 19 84 21Z" fill="#f1ffc2" opacity=".42"/>';
// 一大一小兩片葉子：外形描粗邊，背光的半片偏綠
const sprout = 'M28 58C29 49 28 42 26 36 11 38 2 29 1 14 16 13 26 19 29 29 30 12 42 2 62 3 62 22 52 34 35 35 36 43 37 50 37 58Z', inside = `<path fill="#fff" d="${sprout}"/><path fill="#c9ec86" d="M62 3C62 22 52 34 35 35 40 22 48 12 62 3ZM1 14C2 29 11 38 26 36 21 26 13 19 1 14ZM33 36 35 35C36 43 37 50 37 58H32C33 50 33 43 33 36Z"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${grass}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${sprout}"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/forest-card', use: '手牌牌面：芽牌（巨鹿第四形態）', scene: 'forest', boss: 'forest', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/forest/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
