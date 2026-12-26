// 鏡牌：把共用的第五種牌換成極光的薄荷青到深紫，中間是一面六角冰鏡。用法：node art/bosses/frost/make-card.mjs
// 冰牌是藍底、闇牌是紫底月亮；鏡牌是薄荷綠底，底座用直立的菱形，鏡面兩道斜光，縮到手機大小也分得開。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/frost-card/', import.meta.url);
const tones = { '#d3fff3': '#e9fff4', '#12b7a4': '#2cc99a', '#055a63': '#3d2a86' };
const socket = 'M44 8 78 46 44 84 10 46Z';
const aurora = '<path d="M4 30Q18 14 30 26T56 22 84 8V26Q70 40 56 36T30 42 4 48Z" fill="#c9ffe6" opacity=".55"/><path d="M4 78 18 70 30 80 46 72 60 82 74 72 84 78V100H4Z" fill="#6a3fd0" opacity=".75"/><path d="M4 88 20 82 36 90 52 83 68 91 84 85V100H4Z" fill="#c8b2ff" opacity=".8"/>';
const spikes = 'M32-5 37 6H27ZM62 11 55 21 50 12ZM62 49 50 48 55 39ZM32 65 27 54H37ZM2 49 9 39 14 48ZM2 11 14 12 9 21Z', frame = 'M32 2 55 15V45L32 58 9 45V15Z', glass = 'M32 12 46 20V40L32 48 18 40V20Z';
const inside = `<path fill="#fff" d="${spikes}${frame}"/><path fill="#4a2a9c" d="${glass}"/><path fill="#8f6bf0" d="M18 40 46 24V40L32 48Z"/><path fill="#fff" d="M20 37 39 16 44 19 22 42ZM28 45 46 26V31L32 47Z"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${aurora}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${spikes}${frame}"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/frost-card', use: '手牌牌面：鏡牌（九尾狐第四形態）', scene: 'frost', boss: 'frost', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/frost/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
