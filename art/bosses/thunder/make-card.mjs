// 羽牌：共用的第五種牌換成高山的青綠，下半是雲海，中間是一根天鵬的大羽毛。用法：node art/bosses/thunder/make-card.mjs
// 火紅、冰藍、雷黃、闇紫都用掉了。羽毛是斜的一整片，缺口和羽軸都畫大，縮到手機大小也不會和雷牌、冰牌混。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/thunder-card/', import.meta.url);
const tones = { '#d3fff3': '#d2ffe4', '#12b7a4': '#16a583', '#055a63': '#0a4c50' };
const socket = 'M44 12L76 46 44 80 12 46Z';
const clouds = '<path d="M4 82Q8 71 18 74 23 64 34 70 42 62 52 70 62 63 69 72 80 69 85 80V100H4Z" fill="#ffd9b0"/><path d="M4 90Q12 80 22 86 32 78 42 86 54 79 62 87 74 81 85 90V100H4Z" fill="#fff4e0"/>';
// 羽片（左下的羽根到右上的尖）、右下緣兩個缺口
const vane = 'M60-3C62 12 60 26 52 36L44 35 46 42C41 47 36 50 30 52L25 49 25 54C22 55 19 55 16 54 9 45 11 31 20 20 30 8 45 0 60-3Z', quill = 'M3 68L18 50', tip = 'M60-3C61 6 61 14 58.500 22L52 17 50 24 43 17 39 22 34 9C42 3 51-1 60-3Z', rib = 'M12 58C24 42 36 26 49 11';
const inside = `<g transform="translate(2.5 6) scale(.88)"><path d="${quill}" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/><path fill="#fff" d="${vane}"/><path fill="#c9d2f6" d="M12 58C24 42 36 26 49 11L60-3C62 12 60 26 52 36L44 35 46 42C41 47 36 50 30 52L25 49 25 54C22 55 19 55 16 54Z"/><path fill="#2347e0" d="${tip}"/><path d="${rib}" stroke="#161c46" stroke-width="3" stroke-linecap="round" fill="none"/></g>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${clouds}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<g transform="translate(2.5 6) scale(.88)"><path fill="#161c46" d="${vane}"/><path d="${quill}" fill="none" stroke-width="14" stroke-linecap="round"/></g></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/thunder-card', use: '手牌牌面：羽牌（天鵬第四形態）', scene: 'thunder', boss: 'thunder', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/thunder/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
