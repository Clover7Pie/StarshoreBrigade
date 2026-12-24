import type { Hero } from '../../hunt/heroes';
import { assets, assetUrl } from '../shell/catalog';

/** 主動技與護符給玩家看的一句話，不寫算式。數字以 `heroes.ts` 為準，改規則時一起改。 */
export const skillText: Record<Hero, string> = {
  homura: '燒掉首領的火牌，燒越多越痛',
  yukino: '手上每張冰牌，多守一張',
  chidori: '斬掉一張雷牌，能連消就連消',
  yozuki: '付 2 血，這波暗牌傷害加倍',
};
/** 還有第二對可配時，用完護符仍能繼續；配完了才用會直接收招。 */
export const wardText = (more: boolean) => more ? '一場一次，多守 3 張' : '一場一次，多守 3 張並收招';

export const badge = (name: string) => `<img class="badge" src="${assetUrl(assets.get('icons/' + name)!, 'full')}" alt="" draggable="false">`;
