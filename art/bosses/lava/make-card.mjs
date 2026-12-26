// 熔牌：把共用的第五種牌換成冷掉的黑岩，底下是一池亮橘色的熔岩，中間是噴發的火山。用法：node art/bosses/lava/make-card.mjs
// 火牌是整片紅加圓形底座，熔牌是黑底、橘色只在下緣，底座用六角形，縮到手機大小也不會看錯。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/lava-card/', import.meta.url);
const tones = { '#d3fff3': '#a89ab8', '#12b7a4': '#5a4a63', '#055a63': '#2a1f33' };
const socket = 'M44 12 73 28V62L44 79 15 62V28Z';
const pool = '<path d="M4 76 14 70 24 76 34 69 46 75 56 69 66 76 76 70 84 75V100H4Z" fill="#ff6a1f"/><path d="M4 83 15 78 26 84 38 77 50 83 62 78 73 84 84 79V100H4Z" fill="#ffc23a"/><path d="M4 92 20 87 36 92 52 87 68 92 84 88V100H4Z" fill="#fff0a0"/><path d="M6 24 18 34 14 46M82 24 71 33 75 46" fill="none" stroke="#ff7a2a" stroke-width="2.500" stroke-linejoin="round"/>';
// 火山：山身白色，熔岩和噴出來的兩滴是橘色
const hill = 'M22 25 42 25 61 58H3Z', jet = 'M32 1C35 8 43 11 42 19 41 25 23 25 22 19 21 11 29 8 32 1Z', drops = 'M11 12C15 14 17 18 14 20 11 22 7 18 11 12ZM53 12C49 14 47 18 50 20 53 22 57 18 53 12Z';
const inside = `<path fill="#fff" d="${hill}"/><path fill="#d7cbe2" d="M42 25 61 58H44L38 42Z"/><path fill="#ff6a1f" d="M22 25H42L40 34 45 46 41 53 35 42 32 50 28 40 21 48 24 35Z"/><path fill="#ff8a24" d="${jet}${drops}"/><path fill="#ffe27a" d="M32 11C34 15 37 17 36 21 35 24 29 24 28 21 27 17 30 15 32 11Z"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${pool}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${hill}${jet}${drops}"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/lava-card', use: '手牌牌面：熔牌（炎蜥第四形態）', scene: 'lava', boss: 'lava', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/lava/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
