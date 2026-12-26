// 全隊一起湊顏色的首領（天鵬的雷電共鳴）：牌角落的小標記、預覽的標籤、說明文字。補幾張、會不會墜落一律讀核心預覽的 `gathered`。
import type { BossId } from '../../../hunt/roster';
import { battleOf } from '../../bosses/battle';
import type { Gather } from '../../bosses/battle';
import { icon } from '../../ui/dom';

export const gatherOf = (boss: BossId): Gather | undefined => battleOf(boss).mechanic?.gather;
/** 核心預覽給的：這道指令替全隊補了幾張、會不會因此湊滿。 */
export type Gathered = { readonly cards: number; readonly full: boolean };
/** 牌右上角的小標記：小圖加數字，會湊滿的寫「墜落！」。 */
export const gatherMark = (way: Gather, { cards, full }: Gathered) => `<span class="gather ${full ? 'full' : ''}">${full ? `${way.fall}！` : icon(way.icon) + cards}</span>`;
/** 預覽列上的標籤。small 是最窄的手機。 */
export const gatherTag = (way: Gather, { cards, full }: Gathered, small = false) => `<span class="gather tag ${full ? 'full' : ''}">${icon(way.icon)}${full ? `${way.fall}！` : `${small ? '' : '補 '}${cards}`}</span>`;
export const gatherSaid = (way: Gather, { cards, full }: Gathered) => full ? `湊滿${way.name}，會${way.fall}` : `補 ${cards} 張${way.name}`;
/** 用來比對要不要重畫。 */
export const gatherKey = (one: Gathered | undefined) => one?.cards ? one.cards + (one.full ? '!' : '') : '';
