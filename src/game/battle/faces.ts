import { type Hero, heroes } from '../../hunt/heroes';
import { portraits } from '../../hunt/portraits';

/** 舊版向量圖上，每個人臉部的範圍。 */
const heads: Record<Hero, string> = {
  chidori: '224 124 96 50', homura: '211 122 96 50', yukino: '199 124 96 50', yozuki: '214 124 96 50',
};
/** 角色的臉，填滿外層的框。現在是暫代圖，之後有正式的頭像時只改這裡，回傳 `<img>` 就好。 */
export const face = (hero: Hero) => `<svg class="face-art" viewBox="${heads[hero]}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${portraits[hero]}</svg>`;
/** 角色的代表色，值是 tokens.css 的顏色名稱。 */
export const tint = (hero: Hero) => ['fire', 'ice', 'thunder', 'dark'][heroes[hero].element]!;
