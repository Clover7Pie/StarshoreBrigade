import { type Hero, heroes } from '../../hunt/heroes';
import type { BossId } from '../../hunt/roster';
import { battleOf } from '../bosses/battle';
import { assets, assetUrl } from '../shell/catalog';
import { kinds } from './facts';

/** 角色的臉，填滿外層的框。圖是從大立繪裁的（scripts/art/faces.mjs）。 */
export const face = (hero: Hero) => `<img class="face-art" src="${assetUrl(assets.get('faces/' + hero)!, 'full')}" alt="" draggable="false">`;
/** 牌面的圖。第五種牌每隻首領可以有自己的一張。 */
export const cardImage = (boss: BossId, color: number) => assetUrl(assets.get((color === 4 && battleOf(boss).card) || 'cards/' + kinds[color])!, 'full');
/** 角色的代表色，值是 tokens.css 的顏色名稱。 */
export const tint = (hero: Hero) => ['fire', 'ice', 'thunder', 'dark'][heroes[hero].element]!;
