// 熔牌：把共用的第五種牌換成冷掉的黑岩，底下是一池亮橘色的熔岩，中間是冒煙的火山口。用法：node art/bosses/lava/make-card.mjs
// 火牌是整片紅加圓形底座，熔牌是黑底、橘色只在下緣，底座用六角形，縮到手機大小也不會看錯。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/lava-card/', import.meta.url);
const tones = { '#d3fff3': '#a89ab8', '#12b7a4': '#5a4a63', '#055a63': '#2a1f33' };
const socket = 'M44 12 73 28V62L44 79 15 62V28Z';
const pool = '<path d="M4 76 14 70 24 76 34 69 46 75 56 69 66 76 76 70 84 75V100H4Z" fill="#ff6a1f"/><path d="M4 83 15 78 26 84 38 77 50 83 62 78 73 84 84 79V100H4Z" fill="#ffc23a"/><path d="M4 92 20 87 36 92 52 87 68 92 84 88V100H4Z" fill="#fff0a0"/><path d="M6 24 18 34 14 46M82 24 71 33 75 46" fill="none" stroke="#ff7a2a" stroke-width="2.500" stroke-linejoin="round"/>';
// 火山：矮而寬、兩邊坡度不同，山口缺一角、熔岩從缺口流下來，上面飄著歪向一邊的煙。縮到手機大小也不會看成三角形的帳篷
const hill = 'M1 59C9 55 14 46 18 33L23 31 27 36 33 38 38 36 41 40C44 47 52 50 63 59Z';
const smoke = 'M27 27C21 28 16 24 18 19 13 16 15 8 22 8 24 1 34 0 37 5 43 1 52 5 50 12 57 13 57 22 50 23 46 28 40 25 37 24 35 28 30 29 27 27Z';
const inside = `<path fill="#fff" d="${hill}"/><path fill="#cdbfda" d="M38 36 41 40C44 47 52 50 63 59H43C44 51 40 44 38 36Z"/><path fill="#f1e8f6" d="${smoke}"/><path fill="#b7a6c8" d="M27 27C21 28 16 24 18 19 22 23 27 21 30 18 34 22 41 21 44 17 47 20 51 20 54 17 55 20 53 23 50 23 46 28 40 25 37 24 35 28 30 29 27 27Z"/><path fill="#ff6a1f" d="M21 32 23 31 27 36 33 38 38 36 40 39 36 43 38 49 34 57 29 50 30 45 25 42 22 48 19 41Z"/><path fill="#ffe27a" d="M26 37 33 40 34 44 33 50 31 47 32 43 27 40Z"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${pool}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${hill}${smoke}"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/lava-card', use: '手牌牌面：熔牌（炎蜥第四形態）', scene: 'lava', boss: 'lava', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/lava/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
