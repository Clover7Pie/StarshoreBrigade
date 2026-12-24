// 產生 src/assets/icons：主動技與護符的徽章圖案。用法：node art/ui/make-icons.mjs
// 每個圖案 64×64，先鋪一層深色描邊，再疊白色與屬性色。放在圓徽裡用，所以不畫底。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const token = Object.fromEntries([...readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').matchAll(/(--[\w-]+):\s*(#[0-9a-f]+)/g)].map(m => [m[1], m[2]]));
const solid = text => text.replace(/var\((--[\w-]+)\)/g, (_, name) => token[name]);

// shape 會被描邊，detail 只疊在上面。
const icons = {
  // 爆炎斬：刀光劈開火焰
  'skill-homura': { use: '主動技圖示：爆炎斬', shape: [
    ['M35 3C37 15 54 22 54 41 54 54 44 62 32 62S10 54 10 41C10 32 16 27 18 17 22 21 25 26 25 31 32 25 36 15 35 3Z', '#fff'],
  ], detail: '<path fill="var(--thunder)" d="M33 27C35 35 45 39 45 49 45 56 39 60 32 60S19 56 19 48C19 43 22 40 24 36 26 38 28 40 28 43 31 39 33 33 33 27Z"/><path fill="var(--ink)" d="M62 12 3 53 0 61Z"/><path fill="#fff" d="M64 7 5 52 2 58Z"/>' },
  // 冰晶護盾：盾上一朵雪花
  'skill-yukino': { use: '主動技圖示：冰晶護盾', shape: [['M32 2 57 11V31C57 47 46 57 32 63 18 57 7 47 7 31V11Z', '#fff']],
    detail: '<path fill="var(--ice)" d="M32 8 51 15V31C51 43 43 51 32 56 21 51 13 43 13 31V15Z"/><g fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round">'
      + [0, 60, 120].map(turn => `<path transform="rotate(${turn} 32 31)" d="M32 15V47M27 18 32 23 37 18M27 44 32 39 37 44"/>`).join('') + '</g>' },
  // 迅雷斬：閃電，左邊拖出速度線
  'skill-chidori': { use: '主動技圖示：迅雷斬', shape: [['M44 1 16 35H31L24 63 60 24H42L54 1Z', '#fff'], ['M2 18H19L15 24H2ZM0 32H11L8 38H0ZM4 46H19L17 52H4Z', '#fff']],
    detail: '<path fill="var(--thunder)" d="M46 5 24 32H36L30 53 52 27H37L49 5Z"/>' },
  // 狂暴：血月與三道爪痕
  'skill-yozuki': { use: '主動技圖示：狂暴', shape: [['M36 2A30 30 0 1 0 62 41 25 25 0 0 1 36 2Z', '#fff']],
    detail: '<path fill="var(--hurt)" d="M29 9A24 24 0 1 0 53 47 30 30 0 0 1 29 9Z"/><path fill="var(--ink)" d="M37 14 61 34 65 42 42 24ZM29 22 53 45 56 53 33 32ZM22 32 42 52 44 60 25 42Z"/><path fill="#fff" d="M40 15 62 37 42 21ZM32 23 54 48 34 29ZM24 33 43 55 26 39Z"/>' },
  // 潮汐護符：貝殼御守，繩結打在上面
  ward: { use: '潮汐護符的圖示', shape: [['M32 17C50 19 61 32 60 45L47 62H17L4 45C3 32 14 19 32 17Z', '#fff'], ['M15 2H22C22 12 27 14 32 16 37 14 42 12 42 2H49C49 15 41 20 32 22 23 20 15 15 15 2Z', '#fff']],
    detail: '<path fill="var(--fifth)" d="M32 23C46 25 54 34 54 43L44 56H20L10 43C10 34 18 25 32 23Z"/><path fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" d="M32 28V54M21 32 26 54M43 32 38 54"/><circle cx="32" cy="18" r="5" fill="var(--hurt)"/>' },
};
for (const [name, { use, shape, detail }] of Object.entries(icons)) {
  const folder = new URL(`../../src/assets/icons/${name}/`, import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL('icon.svg', folder), solid(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 72 72" width="144" height="144"><g fill="var(--ink)" stroke="var(--ink)" stroke-width="7" stroke-linejoin="round">${
    shape.map(([d]) => `<path d="${d}"/>`).join('')}</g>${shape.map(([d, fill]) => `<path fill="${fill}" d="${d}"/>`).join('')}${detail}</svg>\n`));
  writeFileSync(new URL('asset.json', folder), JSON.stringify({
    id: 'icons/' + name, use, scene: 'crab', kind: 'image',
    files: { full: { file: 'icon.svg', width: 144, height: 144 } },
    source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/ui/make-icons.mjs' },
    license: { name: '專案自製', terms: '供本遊戲使用' },
  }, null, 2) + '\n');
}
