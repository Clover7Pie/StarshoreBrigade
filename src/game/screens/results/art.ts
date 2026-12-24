// 結算和公告卡共用的小圖。全部用現有素材。
import type { BossId } from '../../../hunt/roster';
import { type Hero, heroes } from '../../../hunt/heroes';
import { assets, assetUrl } from '../../shell/catalog';
import { faceSheet, faceStyle } from '../forge/face';

/** 素材拼圖上的排列順序（和工坊一致）。 */
const bossOrder: readonly BossId[] = ['crab', 'dragon', 'lava', 'frost', 'forest', 'thunder', 'sand', 'silk', 'stone', 'eclipse'];
export function oreStyle(boss: BossId, kind: 'ore' | 'core', size: 'full' | 'small') {
  const sheet = assets.get('scenes/forge-ores')!, i = bossOrder.indexOf(boss), row = Math.floor(i / 5) + (kind === 'core' ? 2 : 0);
  return `background-image:url('${assetUrl(sheet, size)}');background-position:${i % 5 * 25}% ${(row * 100 / 3).toFixed(3)}%`;
}

export const face = (hero: Hero, extra = '') => `<i class="results-face ${extra}" style="${faceStyle(hero)}" role="img" aria-label="${heroes[hero].name}"></i>`;

// 留著參照，瀏覽器才不會把解好的圖丟掉。
const kept = new Map<string, HTMLImageElement>();
/** 進戰鬥時先把結算要用的頭像和素材圖解開，出現那一刻才不會空一格。 */
export function preload(team: readonly Hero[], textures: 'full' | 'small') {
  if (typeof Image === 'undefined') return;
  for (const url of [...team.map(faceSheet), assetUrl(assets.get('scenes/forge-ores')!, textures)]) {
    if (!url || kept.has(url)) continue;
    const picture = new Image();
    picture.src = url;
    kept.set(url, picture);
    void picture.decode().catch(() => kept.delete(url));
  }
}
