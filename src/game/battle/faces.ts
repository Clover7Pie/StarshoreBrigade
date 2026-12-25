import { type Hero, heroes } from '../../hunt/heroes';
import { assets, assetUrl } from '../shell/catalog';

/** 角色的臉，填滿外層的框。圖是從大立繪裁的（scripts/art/faces.mjs）。 */
export const face = (hero: Hero) => `<img class="face-art" src="${assetUrl(assets.get('faces/' + hero)!, 'full')}" alt="" draggable="false">`;
/** 角色的代表色，值是 tokens.css 的顏色名稱。 */
export const tint = (hero: Hero) => ['fire', 'ice', 'thunder', 'dark'][heroes[hero].element]!;
