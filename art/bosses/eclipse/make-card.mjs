// 蝕牌、天象小圖、日光／月光牌框。用法：node art/bosses/eclipse/make-card.mjs
// 蝕牌是銀灰底配黑日，跟暗牌的紫底月亮分得開；牌框只加在被天象強化的牌上：亮邊、上緣的光和一個小日輪或月牙，不蓋花色。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const assets = new URL('../../../src/assets/', import.meta.url), base = readFileSync(new URL('cards/fifth/card.svg', assets), 'utf8'), ink = '#161c46';
const n = v => +v.toFixed(1), polar = (x, y, r, a) => `${n(x + Math.cos(a) * r)} ${n(y + Math.sin(a) * r)}`;
/** 一圈彎彎的火舌：長短交錯 */
const corona = (x, y, r, long, short, count, bend = .34, from = 0, to = count) => Array.from({ length: count }, (_, i) => i).filter(i => i >= from && i < to).map(i => { const a = i / count * Math.PI * 2 - Math.PI / 2, w = Math.PI / count, tip = i % 2 ? short : long; return `M${polar(x, y, r - 1.5, a - w)}Q${polar(x, y, r + (tip - r) * .5, a - w * .3)} ${polar(x, y, tip, a + bend)}Q${polar(x, y, r + (tip - r) * .35, a + w * .9)} ${polar(x, y, r - 1.5, a + w)}Z`; }).join('');
const write = (id, use, file, body, width, height) => { const folder = new URL(`bosses/${id}/`, assets); mkdirSync(folder, { recursive: true }); writeFileSync(new URL(file, folder), body);
  writeFileSync(new URL('asset.json', folder), JSON.stringify({ id: `bosses/${id}`, use, scene: 'eclipse', boss: 'eclipse', kind: 'image', files: { full: { file, width, height } }, source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/eclipse/make-card.mjs' }, license: { name: '專案自製', terms: '供本遊戲使用' } }, null, 2) + '\n'); };

// ── 蝕牌：左半金、右半銀的光冕圍著黑日
{
  const tones = { '#d3fff3': '#f4f6ff', '#12b7a4': '#8088a8', '#055a63': '#33364f' }, frame = 'M44 12L55 21 69 19 71 33 81 46 71 59 69 74 55 72 44 81 33 72 19 74 17 59 7 46 17 33 19 19 33 21Z';
  const rays = corona(44, 46, 20, 33.5, 27.5, 12), all = rays + 'M44 24a22 22 0 1 0 .01 0Z';
  const symbol = `<path d="${all}" fill="${ink}" stroke="${ink}" stroke-width="7.500" stroke-linejoin="round"/><clipPath id="lh"><path d="M0 0H44V100H0Z"/></clipPath><clipPath id="rh"><path d="M44 0H90V100H44Z"/></clipPath><g clip-path="url(#lh)"><path d="${all}" fill="#ffd257"/></g><g clip-path="url(#rh)"><path d="${all}" fill="#cfe6ff"/></g><circle cx="44" cy="46" r="21" fill="#fff"/><circle cx="44" cy="46" r="15.500" fill="${ink}"/>`;
  let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)"><path d="M4 84Q24 74 44 82T84 78V100H4Z" fill="#f4f6ff" opacity=".28"/><path d="M4 92Q24 84 44 91T84 88V100H4Z" fill="#33364f" opacity=".5"/></g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', frame)
    .replace(/<g transform[^>]*stroke="#161c46"[^>]*>.*?<\/g><g transform[^>]*>.*?<\/g>/s, symbol);
  for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
  write('eclipse-card', '手牌牌面：蝕牌（魔狼第四形態）', 'card.svg', card, 172, 210);
}
// ── 天象小圖：日蝕＝黑日外面一圈金焰；月蝕＝銀藍月牙。兩個外形不同，不靠顏色也分得出來
{
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128">`, rays = corona(32, 32, 18, 30, 24.5, 12), disc = 'M32 13a19 19 0 1 0 .01 0Z';
  write('eclipse-sun', '天象小圖：日蝕（橫條、預覽）', 'icon.svg', `${open}<path d="${rays}${disc}" fill="${ink}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/><path d="${rays}${disc}" fill="#ffb524"/><circle cx="32" cy="32" r="18.500" fill="#fff3b8"/><circle cx="32" cy="32" r="13" fill="${ink}"/></svg>\n`, 128, 128);
  const moon = 'M40 5A27.500 27.500 0 1 0 59 41 23 23 0 1 1 40 5Z';
  write('eclipse-moon', '天象小圖：月蝕（橫條、預覽）', 'icon.svg', `${open}<path d="${moon}" fill="${ink}" stroke="${ink}" stroke-width="5.500" stroke-linejoin="round"/><path d="${moon}" fill="#a9d2ff"/><path d="M40 5A27.500 27.500 0 0 0 9.500 47 30 30 0 0 1 40 5Z" fill="#fff"/><path d="M47 14l2.500 6.500 6.500 2.500-6.500 2.500L47 32l-2.500-6.500L38 23l6.500-2.500Z" fill="#fff" stroke="${ink}" stroke-width="2.500" stroke-linejoin="round" paint-order="stroke"/></svg>\n`, 128, 128);
}
// ── 牌框：跟牌同一個座標（viewBox 1 1 86 105），疊在牌面上
{
  const inner = 'M13 6H75L82 13V88L75 95H13L6 88V13Z';
  const frame = (hi, mid, lo, glow, badge) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1 1 86 105" width="172" height="210"><defs><linearGradient id="e" x2="0" y2="1"><stop stop-color="${hi}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient><radialGradient id="t" gradientUnits="userSpaceOnUse" cx="44" cy="52" r="56" gradientTransform="matrix(.86 0 0 1 6 0)"><stop offset=".56" stop-color="${glow}" stop-opacity="0"/><stop offset="1" stop-color="${glow}" stop-opacity=".95"/></radialGradient></defs><path d="${inner}" fill="url(#t)"/><path d="M11.500 4.500H76.500L83.500 11.500V90.500L76.500 97.500H11.500L4.500 90.500V11.500Z" fill="none" stroke="url(#e)" stroke-width="5"/><g transform="translate(73 15)">${badge}</g></svg>\n`;
  const rays = corona(0, 0, 7, 13.5, 11, 10, .2), sun = `<path d="${rays}M0 -7a7 7 0 1 0 .01 0Z" fill="${ink}" stroke="${ink}" stroke-width="4.500" stroke-linejoin="round"/><path d="${rays}" fill="#ffb524"/><circle r="7.500" fill="#fff6c4"/>`;
  const crescent = 'M3 -11.5A11.500 11.500 0 1 0 11.500 4 9.500 9.500 0 0 1 3 -11.5Z', moon = `<path d="${crescent}" fill="${ink}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="${crescent}" fill="#d6ebff"/><path d="M3 -11.5A11.500 11.500 0 0 0 -10 5.500 13 13 0 0 1 3 -11.5Z" fill="#fff"/>`;
  write('eclipse-sunlight', '被日蝕強化的牌：日光牌框，疊在牌面上', 'frame.svg', frame('#fffbe0', '#ffd76a', '#ff9d2e', '#fff0a8', sun), 172, 210);
  write('eclipse-moonlight', '被月蝕強化的牌：月光牌框，疊在牌面上', 'frame.svg', frame('#ffffff', '#cfe8ff', '#7db4ff', '#eaf6ff', moon), 172, 210);
}
