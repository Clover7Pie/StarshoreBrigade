// 岩牌：把共用的第五種牌換成岩色、岩甲形狀的底座和岩石圖案。用法：node art/bosses/stone/make-card.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/stone-card/', import.meta.url);
const tones = { '#d3fff3': '#eceaff', '#12b7a4': '#7f83ad', '#055a63': '#373459' };
const socket = 'M44 12 66 22 74 46 66 70 44 81 22 70 14 46 22 22Z';
const cracks = '<path d="M4 72 18 78 24 90 40 86 52 96 64 88 84 92V100H4ZM84 6 70 12 74 24 84 28ZM4 10 14 18 8 30H4Z" fill="#eceaff" opacity=".42"/>';
// 一大一小兩塊有稜角的岩石：外形描粗邊，背光面偏紫，大的那塊有一道琥珀色裂縫
const rock = 'M2 54 6 38 15 31 23 34 27 16 40 6 53 20 61 54Z', inside = `<path fill="#fff" d="${rock}"/><path fill="#bcbde0" d="M40 6 42 24 36 36 44 54H61L53 20ZM15 31 17 42 24 54H30L23 34Z"/><path fill="none" stroke="#ff9d1c" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round" d="M33 21 37 29 31 38 36 47"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${cracks}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${rock}"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/stone-card', use: '手牌牌面：岩牌（玄龜第四形態）', scene: 'stone', boss: 'stone', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/stone/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
