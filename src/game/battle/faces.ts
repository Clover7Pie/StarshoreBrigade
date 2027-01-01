import { type Hero, heroes } from '../../hunt/heroes';
import type { BossId } from '../../hunt/roster';
import { battleOf } from '../bosses/battle';
import { assets, assetUrl } from '../shell/catalog';
import { kinds } from './facts';
import { plainKnot } from './show/knots';

/** 角色的臉，填滿外層的框。圖是從大立繪裁的（scripts/art/faces.mjs）。 */
export const face = (hero: Hero) => `<img class="face-art" src="${assetUrl(assets.get('faces/' + hero)!, 'full')}" alt="" draggable="false">`;
/** 牌面的圖。第五種牌每隻首領可以有自己的一張。 */
export const cardImage = (boss: BossId, color: number) => assetUrl(assets.get((color === 4 && battleOf(boss).card) || 'cards/' + kinds[color])!, 'full');
/** 角色的代表色，值是 tokens.css 的顏色名稱。 */
export const tint = (hero: Hero) => ['fire', 'ice', 'thunder', 'dark'][heroes[hero].element]!;
/** 牌上的標記：首領有自己的圖就用圖，沒有就直接印規則給的圖示。 */
export const sealed = (boss: BossId, icon: string) => {
  const { marks, web } = battleOf(boss).mechanic ?? {}, art = marks?.[icon], link = web ? '①②③④'.indexOf(icon) + 1 : 0;
  if (web && link) return plainKnot(web, link);
  if (!art) return `<span class="seal" aria-hidden="true">${icon}</span>`;
  const [left, top, wide, tall] = art.box;
  return `<img class="seal drawn" style="left:${left}%;top:${top}%;width:${wide}%;height:${tall}%" src="${assetUrl(assets.get(art.image)!, 'full')}" alt="" draggable="false">`;
};
/** 自己畫的標記在牌的右上角，會探出去一點：有標記的牌疊高一層，兩張相鄰時左邊的再高一層。沒有這種標記的牌是 null。 */
export const layers = (boss: BossId, hand: readonly { readonly mark?: { readonly icon: string; readonly link?: number } | null }[]) => {
  const { marks, web } = battleOf(boss).mechanic ?? {}, drawn = hand.filter(({ mark }) => mark && (marks?.[mark.icon] || web && mark.link != null));
  return hand.map(card => { const at = drawn.indexOf(card); return at < 0 ? null : 6 + Math.min(4, drawn.length - at); });
};
/** 「＋N」標籤：這樣打首領會回幾血。who 是寫在前面的名字。 */
export const mendTag = (boss: BossId, points: number, who = '') => {
  const image = battleOf(boss).mechanic?.mend?.image;
  return `<span class="mend">${image ? `<img src="${assetUrl(assets.get(image)!, 'full')}" alt="">` : ''}${who}＋${points}</span>`;
};
