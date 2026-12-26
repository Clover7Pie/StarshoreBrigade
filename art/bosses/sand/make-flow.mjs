// 流沙：蓋在牌上緣的一條沙帶，每張牌一個大箭頭，相鄰的牌接成一整條，像輸送帶。用法：node art/bosses/sand/make-flow.mjs
// 產生 flow-left.svg、flow-right.svg（沙帶）、pit.svg（沙帶兩端的沙坑：從這頭被吞下去，從另一頭冒出來）、sand-chip.svg（文字旁邊的小圖）。
// 牌是 (0,0)～(100,121)。沙帶的畫布是 (-7,-17)～(107,25)，擺放：left -7%、top -14%、width 114%、height 34.7%；左右各多 7 才會和隔壁接起來。
// 只壓在牌的上緣，花色在中間、連數在下緣，都不會被蓋到。
// 每張寫兩份：這個資料夾一份原稿，src/assets/bosses/sand-*/mark.svg 是遊戲用的。
import { mkdirSync, writeFileSync } from 'node:fs';
const put = (id, use, width, height, text, file) => {
  writeFileSync(new URL(file, import.meta.url), text);
  const folder = new URL(`../../../src/assets/bosses/${id}/`, import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('mark.svg', folder), text);
  writeFileSync(new URL('asset.json', folder), JSON.stringify({
    id: 'bosses/' + id, use, scene: 'sand', boss: 'sand', kind: 'image',
    files: { full: { file: 'mark.svg', width, height } },
    source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/sand/make-flow.mjs' },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
  }, null, 2) + '\n');
};
const ink = '#3a1a3c', band = 'M-8-6Q6-11 20-7T50-7 80-7 108-6V12Q94 17 80 12T50 12 20 12-8 12Z';
const flow = way => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-7 -17 114 42" width="228" height="84"><g${way < 0 ? ' transform="matrix(-1 0 0 1 100 0)"' : ''}>
  <path d="${band}" fill="#f2b23e"/><path d="M-8-6Q6-11 20-7T50-7 80-7 108-6V-1Q94 1 80-2T50-2 20-2-8-1Z" fill="#fff0b0"/><path d="M-8 12V7Q6 9 20 7T50 7 80 7 108 7V12Q94 17 80 12T50 12 20 12-8 12Z" fill="#b5642a"/>
  <path d="M-8-6Q6-11 20-7T50-7 80-7 108-6M-8 12Q6 17 20 12T50 12 80 12 108 12" fill="none" stroke="${ink}" stroke-width="4"/>
  <path d="M-3-2 7 3-3 8M97-2 107 3 97 8" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>
  <path d="M22-3H52V-12L80 3 52 18V9H22L29 3Z" fill="#fff" stroke="${ink}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/></g></svg>\n`;
put('sand-flow-right', '流沙：往右移一格的牌', 228, 84, flow(1), 'flow-right.svg'); put('sand-flow-left', '流沙：往左移一格的牌', 228, 84, flow(-1), 'flow-left.svg');
const pit = `<ellipse cx="20" cy="17" rx="17" ry="13" fill="#f2b23e" stroke="${ink}" stroke-width="3.500"/><path d="M4 15A16 11 0 0 1 34 11Q24 7 16 10T4 15Z" fill="#fff0b0"/><ellipse cx="20" cy="18" rx="11" ry="7.500" fill="#b5642a"/><ellipse cx="20" cy="19" rx="7" ry="4.500" fill="${ink}"/>`;
put('sand-pit', '流沙兩端的沙坑：牌從這裡沉下去、從另一頭冒出來', 120, 102, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 34" width="120" height="102">${pit}</svg>\n`, 'pit.svg');
put('sand-chip', '流沙的小圖：預覽的「流沙後」旁邊', 120, 102, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 34" width="120" height="102"><path d="M3 28Q8 14 17 12 14 6 22 4 34 3 36 13 34 9 29 11 34 16 37 28 20 34 3 28Z" fill="#f2b23e" stroke="${ink}" stroke-width="3.500" stroke-linejoin="round"/><path d="M8 25Q13 16 22 15 19 20 24 26 15 28 8 25Z" fill="#fff0b0"/></svg>\n`, 'sand-chip.svg');
