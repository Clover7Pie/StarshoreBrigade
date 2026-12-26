// 冰封牌：整張牌被一塊冰包住，下緣一把冰鎖。用法：node art/bosses/frost/make-ice.mjs
// 產生 ice.svg（冰封）、ice-crack.svg（這一對打下去會破的樣子）、ice-chip.svg（「破冰」旁邊的小圖），再原樣放進素材資料夾。
// 牌是 (0,0)～(100,121)，擺放：left -10%、top -13.22%、width 124%、height 119%，和爆裂印記相同。
// 冰牌是整片藍、圓滑；冰封是青到紫的厚冰框加尖角，輪廓比牌大一圈，縮到手機大小也不會看成冰牌。
import { mkdirSync, writeFileSync } from 'node:fs';
const outer = [[4, -6], [27, -10], [50, -5], [75, -11], [97, -5], [107, 12], [103, 36], [108, 60], [103, 84], [107, 106], [96, 121], [84, 124], [72, 121], [50, 122], [27, 121], [15, 124], [4, 120], [-6, 104], [-2, 82], [-7, 58], [-2, 34], [-7, 11]];
const inner = [[17, 11], [30, 8], [50, 11], [72, 8], [84, 12], [90, 24], [87, 40], [90, 60], [87, 80], [89, 94], [82, 106], [75, 109], [68, 107], [50, 109], [32, 107], [24, 109], [17, 105], [11, 94], [13, 80], [10, 60], [13, 40], [10, 24]];
const path = P => 'M' + P.map(p => p.join(' ')).join('L') + 'Z', n = outer.length;
// 冰框每一塊的亮暗：左上最亮，右下最深，中間跳一跳才像切面
const tone = [0, 1, 0, 1, 2, 3, 2, 4, 3, 4, 4, 3, 4, 3, 4, 3, 2, 3, 1, 2, 0, 1], ice = ['#ffffff', '#c9fbf6', '#7fe6e4', '#4db4d6', '#6f7fd6'];
const facets = outer.map((p, i) => `<path fill="${ice[tone[i]]}" d="${path([p, outer[(i + 1) % n], inner[(i + 1) % n], inner[i]])}"/>`).join('');
const frame = `<path fill="#161c46" fill-rule="evenodd" stroke="#161c46" stroke-width="6" stroke-linejoin="round" d="${path(outer)}${path(inner)}"/>${facets}
  <path fill="none" stroke="#fff" stroke-width="2.500" stroke-linejoin="round" d="${path(inner)}" opacity=".9"/>`;
// 冰裡面：淡淡一層青紫，兩道斜的反光，上緣垂下幾根小冰柱；中間的花色仍然看得清楚
const glaze = `<path d="${path(inner)}" fill="url(#z)"/><path d="M13 62 62 10H76L12 80ZM12 90 87 14 88 24 14 98Z" fill="#fff" opacity=".24"/>
  <path d="M17 11 30 8 50 11 72 8 84 12 80 15 77 27 73 14 66 13 62 22 58 13 44 13 40 26 35 13 28 13 24 34 20 15Z" fill="#fff" stroke="#8fdfe8" stroke-width="1.500" stroke-linejoin="round"/>`;
const lock = open => `<g stroke-linejoin="round" stroke-linecap="round"><path d="${open ? 'M38 99V90A12 12 0 0 1 61 85' : 'M38 100V91A12 12 0 0 1 62 91V100'}" fill="none" stroke="#161c46" stroke-width="15"/><path d="${open ? 'M38 99V90A12 12 0 0 1 61 85' : 'M38 100V91A12 12 0 0 1 62 91V100'}" fill="none" stroke="#e9fdff" stroke-width="7.500"/>
  <path d="M29 98 50 95 71 98 74 110 68 121 50 124 32 121 26 110Z" fill="#7a5be0" stroke="#161c46" stroke-width="4"/><path d="M31 100 50 97 47 122 34 119 29 110Z" fill="#b79dff"/><path d="M31 100 50 97 69 100 66 103 50 101 34 103Z" fill="#fff"/>
  <path d="M50 104.500A4.800 4.800 0 0 1 52.500 113.400L54 120H46L47.500 113.400A4.800 4.800 0 0 1 50 104.500Z" fill="#161c46"/></g>`;
// 會破：亮縫從四周的冰框往裡裂，鎖彈開；裂縫只壓到牌的邊緣，花色還看得見
const line = 'M-5 34 6 38 12 50 22 54M12 50 4 62-4 66M24-9 28 2 24 12 32 22M28 2 40 6M104 26 92 30 86 42 76 44M92 30 90 18M106 74 94 76 88 88 78 90M88 88 92 100 86 108M-3 96 8 92 14 82';
const cracks = `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${line}" stroke="#161c46" stroke-width="9.500"/><path d="${line}" stroke="#ffd23c" stroke-width="5.500"/><path d="${line}" stroke="#fffbe0" stroke-width="2"/></g>`;
const svg = (note, body, box = '-10 -16 124 144', w = 248, h = 288) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}">\n  <!-- ${note} -->\n  <defs><linearGradient id="z" x2=".5" y2="1"><stop stop-color="#e6ffff" stop-opacity=".34"/><stop offset=".55" stop-color="#8fe9ec" stop-opacity=".2"/><stop offset="1" stop-color="#7a6be0" stop-opacity=".42"/></linearGradient></defs>\n  ${body}\n</svg>\n`;
const chip = `<g stroke="#161c46" stroke-width="5" stroke-linejoin="round"><path d="M8 34 22 6 34 14 30 40 16 46Z" fill="#c9fbf6"/><path d="M36 22 52 10 60 30 46 42 34 38Z" fill="#6fdfe2"/><path d="M22 50 40 46 48 56 32 62Z" fill="#9b86f2"/></g><path d="M12 33 22 11 26 28 18 42ZM39 23 51 15 48 30Z" fill="#fff"/>`;
const put = (id, use, width, height, text, file) => {
  writeFileSync(new URL(file, import.meta.url), text);
  const folder = new URL(`../../../src/assets/bosses/${id}/`, import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('mark.svg', folder), text);
  writeFileSync(new URL('asset.json', folder), JSON.stringify({
    id: 'bosses/' + id, use, scene: 'frost', boss: 'frost', kind: 'image',
    files: { full: { file: 'mark.svg', width, height } },
    source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/frost/make-ice.mjs' },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
  }, null, 2) + '\n');
};
put('frost-ice', '手牌上的冰封：整張牌被冰包住', 248, 288, svg('冰封：蓋在整張牌上', glaze + frame + lock(false)), 'ice.svg');
put('frost-ice-crack', '冰封的牌，這一招打下去會破', 248, 288, svg('冰封，即將破開', glaze + frame + cracks + lock(true)), 'ice-crack.svg');
put('frost-ice-chip', '破冰的小圖：預覽和提示的數字旁邊', 132, 136, svg('碎冰', chip, '2 0 64 66', 132, 136), 'ice-chip.svg');
