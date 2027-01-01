// 星牌和小月亮標記。用法：node art/bosses/dragon/make-card.mjs
// 星牌：共用的第五種牌換成白龍翅膀的暮青色，中間一顆胖胖的五角星拖著兩道尾巴，下半是海面和月光。暗牌已經有月亮，這張不畫月亮。
// 小月亮：完整、裂一半、碎掉三個樣子，畫在牌角、橫條、頭像旁和「會扣幾血」旁邊，縮到 13px 也分得出來，所以只有大塊和粗邊。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../../../src/assets/cards/fifth/card.svg', import.meta.url), 'utf8'), out = name => new URL(`../../../src/assets/bosses/${name}/`, import.meta.url);
const ink = '#161c46', tones = { '#d3fff3': '#fff3cf', '#12b7a4': '#1b7f8c', '#055a63': '#0c3350' };
const frame = 'M12 46A32 32 0 0 1 76 46 32 32 0 0 1 12 46Z';
const sea = '<path d="M0 74H88V104H0Z" fill="#0b2a4a"/><path d="M34 74H54L62 104H26Z" fill="#ffe9a8" opacity=".9"/><path d="M0 82H30M58 82H88M0 92H24M64 92H88" stroke="#3d9aa6" stroke-width="3" stroke-linecap="round"/>';
// 五角星：外圈 25、內圈 13，圓角靠描邊
const star = 'M' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5 - .12, r = i % 2 ? 13.5 : 26.5; return `${(28 + Math.cos(a) * r).toFixed(1)} ${(34 + Math.sin(a) * r).toFixed(1)}`; }).join('L') + 'Z';
const tail = 'M45 17L59 4M53 29L65 18';
const inside = `<path d="${tail}" stroke="#ffe08a" stroke-width="5" stroke-linecap="round"/><path fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round" d="${star}"/><path fill="#ffe08a" d="M28 38L46 29 40 40 44 55 28 47 13 55 15 46Z"/>`;
let card = base.replace(/<g clip-path="url\(#f\)">.*?<\/g>/s, `<g clip-path="url(#f)">${sea}</g>`).replaceAll('M10 46C18 26 30 16 44 16S70 26 78 46C70 66 58 77 44 77S18 66 10 46Z', frame)
  .replace(/(<g transform[^>]*stroke="#161c46"[^>]*>).*?<\/g>(<g transform[^>]*>).*?<\/g>/s, `$1<path fill="${ink}" d="${star}"/><path d="${tail}" fill="none" stroke-width="13" stroke-linecap="round"/></g>$2${inside}</g>`);
for (const [from, to] of Object.entries(tones)) card = card.replaceAll(from, to);
const save = (name, svg, use, width, height) => { mkdirSync(out(name), { recursive: true }); writeFileSync(new URL('card.svg', out(name)), svg);
  writeFileSync(new URL('asset.json', out(name)), JSON.stringify({ id: 'bosses/' + name, use, scene: 'dragon', boss: 'dragon', kind: 'image', files: { full: { file: 'card.svg', width, height } },
    source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/dragon/make-card.mjs' }, license: { name: '專案自製', terms: '供本遊戲使用' } }, null, 2) + '\n'); };
save('dragon-card', card, '手牌牌面：星牌（白龍第四形態）', 172, 210);
const moon = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="120" height="120" stroke-linejoin="round" stroke-linecap="round">${body}</svg>\n`;
const seas = '<path d="M22 8q9 1 9 7t-9 5-6-6 6-6Z" fill="#f0c36a"/><circle cx="13" cy="25" r="4.500" fill="#f0c36a"/><circle cx="25" cy="29" r="3" fill="#f0c36a"/>';
save('dragon-moon', moon(`<circle cx="20" cy="20" r="16" fill="#fff6d2" stroke="${ink}" stroke-width="5"/>${seas}<circle cx="20" cy="20" r="16" fill="none" stroke="#fff" stroke-width="1.500"/>`), '小月亮標記：還沒破', 120, 120);
const right = 'M22 4A16 16 0 0 1 22 36L17 29 23 22 16 15 22 10Z', left = 'M15 5A16 16 0 0 0 13 35L9 28 15 21 8 14 15 10Z';
save('dragon-moon-half', moon(`<g stroke="${ink}" stroke-width="5"><path d="${right}" fill="#fff6d2"/><path d="${left}" fill="#fff6d2" transform="translate(-1 0)"/></g><path d="${right}" fill="#fff6d2"/><path d="${left}" fill="#ffc21f" transform="translate(-1 0)"/><circle cx="29" cy="16" r="3.500" fill="#f0c36a"/><circle cx="27" cy="27" r="2.500" fill="#f0c36a"/>`), '小月亮標記：裂了一半', 120, 120);
const bits = ['M3 13L12 5 16 13 9 19Z', 'M23 4L35 8 32 17 22 14Z', 'M5 25L14 23 17 33 9 36Z', 'M24 21L36 23 33 34 23 32Z'], ray = 'M20 13L22 18 27 20 22 22 20 27 18 22 13 20 18 18Z';
save('dragon-moon-broken', moon(`<g stroke="${ink}" stroke-width="5">${bits.map(d => `<path d="${d}"/>`).join('')}</g>${bits.map((d, i) => `<path d="${d}" fill="${i % 3 ? '#fff6d2' : '#ffc21f'}"/>`).join('')}<path d="${ray}" fill="#fff" stroke="${ink}" stroke-width="2"/>`), '小月亮標記：碎了', 120, 120);
