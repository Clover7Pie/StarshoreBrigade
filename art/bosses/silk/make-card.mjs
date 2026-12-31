// 絲牌：共用的第五種牌換成洞窟的翡翠綠，下半是發光菌菇，中間是一球蛛絲。用法：node art/bosses/silk/make-card.mjs
// 不畫蜘蛛網：縮小以後和冰牌的雪花分不出來。絲球是一整塊圓的，三道粗絲和一條線尾都畫大。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/silk-card/', import.meta.url);
const tones = { '#d3fff3': '#d9ffe0', '#12b7a4': '#12a37c', '#055a63': '#0b4a4c' };
const frame = 'M44 13L73 29V63L44 79 15 63V29Z';
const cap = (x, y, w, h, c, d) => `<path d="M${x - w * .16} ${y}h${w * .32}l${w * .06} 30h-${w * .44}Z" fill="${d}"/><path d="M${x - w / 2} ${y}Q${x - w * .42} ${y - h} ${x} ${y - h}T${x + w / 2} ${y}Q${x} ${y + h * .32} ${x - w / 2} ${y}Z" fill="${c}"/>`;
const caves = cap(17, 82, 30, 15, '#ffb4d6', '#c25a92') + cap(72, 80, 32, 16, '#ffb4d6', '#c25a92') + cap(45, 91, 34, 12, '#ffe3ef', '#e58ab6');
// 絲球：圓、右下的線尾、三道弧
const ball = 'M31 5A25 25 0 1 1 30.900 5Z', tail = 'M46 50C52 58 60 58 63 51', wraps = 'M9 22C21 14 37 14 52 22M7 34C22 24 42 25 55 36M14 47C26 36 38 37 47 48';
const inside = `<path d="${tail}" fill="none" stroke="#fff" stroke-width="5.500" stroke-linecap="round"/><path fill="#fff" d="${ball}"/><path fill="#f0c6dc" d="M52 16A25 25 0 0 1 12 46 27 27 0 0 0 52 16Z"/><path d="${wraps}" fill="none" stroke="#c22a78" stroke-width="4" stroke-linecap="round"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${caves}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', frame)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${ball}"/><path d="${tail}" fill="none" stroke-width="13.500" stroke-linecap="round"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/silk-card', use: '手牌牌面：絲牌（蛛后第四形態）', scene: 'silk', boss: 'silk', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/silk/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
