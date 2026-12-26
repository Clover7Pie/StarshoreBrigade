// 砂牌：把共用的第五種牌換成古城釉磚的青綠，下半是沙丘，中間是一只沙漏。用法：node art/bosses/sand/make-card.mjs
// 火紅、冰藍、雷黃、闇紫都用掉了，所以砂牌底色不用黃，沙只放在下緣和沙漏裡；沙漏上下寬中間細，縮到手機大小也不會和別張混。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), folder = new URL('../../../src/assets/bosses/sand-card/', import.meta.url);
const tones = { '#d3fff3': '#c8ffe2', '#12b7a4': '#0fa088', '#055a63': '#0b4a56' };
const socket = 'M30 14H58L74 30V62L58 78H30L14 62V30Z';
const dunes = '<path d="M4 76Q22 62 42 73T84 66V100H4Z" fill="#f6bc4c"/><path d="M4 76Q22 62 42 73T84 66V71Q62 72 46 79T4 82Z" fill="#fff0b4"/><path d="M4 91Q30 79 52 88T84 82V100H4Z" fill="#c4752e"/>';
const caps = 'M7-2H57V10H7ZM7 54H57V66H7Z', glass = 'M13 10H51V17C51 26 40 28 40 32S51 38 51 47V54H13V47C13 38 24 36 24 32S13 26 13 17Z';
const inside = `<path fill="#fff" d="${caps}${glass}"/><path fill="#0d5a60" d="M19 14H45V17C45 23 34 26 34 32S45 41 45 47V50H19V47C19 41 30 38 30 32S19 23 19 17Z"/><path fill="#ffb92e" d="M22 20H42C40 24 34 27 33.500 32V40Q44 44 45 50H19Q20 44 30.500 40V32C30 27 24 24 22 20Z"/><path fill="#fff" d="M22 14H27V20Q24 18 22 14Z" opacity=".9"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${dunes}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', socket)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="#161c46" d="${caps}${glass}"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
mkdirSync(folder, { recursive: true });
writeFileSync(new URL('card.svg', folder), card);
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/sand-card', use: '手牌牌面：砂牌（帝蠍第四形態）', scene: 'sand', boss: 'sand', kind: 'image',
  files: { full: { file: 'card.svg', width: 172, height: 210 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/sand/make-card.mjs' },
  license: { name: '專案自製', terms: '供本遊戲使用' },
}, null, 2) + '\n');
