// 爆裂印記：bomb.svg 原樣放進素材資料夾，再從裡面剪出只有炸彈的小圖，點著的和熄掉的各一張。用法：node art/bosses/lava/make-bomb.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const whole = readFileSync(new URL('bomb.svg', import.meta.url), 'utf8'), bomb = whole.slice(whole.indexOf('<g '), whole.indexOf('</g>') + 4);
const small = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="50 -18 66 74" width="132" height="148">\n  ${body}\n</svg>\n`;
// 熄掉：外圈和肚子的火光變灰，引信剪短，火花換成一縷煙
const spent = `<g stroke-linejoin="round" stroke-linecap="round">
    <path d="M86 6 88 1" fill="none" stroke="#161c46" stroke-width="13"/>
    <circle cx="79" cy="28" r="24.500" fill="#7f86a3" stroke="#fff" stroke-width="3.500"/><circle cx="79" cy="28" r="20.500" fill="#2a2740"/>
    <path d="M59.500 34A20.500 20.500 0 0 0 98.500 34C92 42 85 44 79 44S66 42 59.500 34Z" fill="#454a68"/>
    <path d="M65 26C65 19 70 14 77 13.500" fill="none" stroke="#c9cfe2" stroke-width="5.500"/>
    <path d="M86 8 88 2" fill="none" stroke="#b9b2a6" stroke-width="6"/>
    <path d="M90-3C97-5 91-10 98-13" fill="none" stroke="#161c46" stroke-width="8"/><path d="M90-3C97-5 91-10 98-13" fill="none" stroke="#eef1fa" stroke-width="4"/>
  </g>`;
const put = (id, use, width, height, text) => {
  const folder = new URL(`../../../src/assets/bosses/${id}/`, import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('mark.svg', folder), text);
  writeFileSync(new URL('asset.json', folder), JSON.stringify({
    id: 'bosses/' + id, use, scene: 'lava', boss: 'lava', kind: 'image',
    files: { full: { file: 'mark.svg', width, height } },
    source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/lava/bomb.svg' },
    license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
  }, null, 2) + '\n');
};
put('lava-bomb', '手牌上的爆裂印記', 248, 288, whole);
put('lava-bomb-lit', '爆裂印記的小圖：預覽、扣血的數字旁邊', 132, 148, small(bomb));
put('lava-bomb-spent', '拆掉的爆裂印記：熄滅、掉落', 132, 148, small(spent));
