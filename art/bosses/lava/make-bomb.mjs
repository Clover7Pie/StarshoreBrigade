// 爆裂印記：把 bomb.svg 原樣放進素材資料夾。用法：node art/bosses/lava/make-bomb.mjs
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
const folder = new URL('../../../src/assets/bosses/lava-bomb/', import.meta.url);
mkdirSync(folder, { recursive: true });
copyFileSync(new URL('bomb.svg', import.meta.url), new URL('mark.svg', folder));
writeFileSync(new URL('asset.json', folder), JSON.stringify({
  id: 'bosses/lava-bomb', use: '手牌上的爆裂印記', scene: 'lava', boss: 'lava', kind: 'image',
  files: { full: { file: 'mark.svg', width: 248, height: 288 } },
  source: { kind: 'original', method: '以程式畫的向量圖', record: 'art/bosses/lava/bomb.svg' },
  license: { name: '專案自製', terms: '專案自行生成與加工，供本遊戲使用與散布' },
}, null, 2) + '\n');
