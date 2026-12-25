// 從首領頁去編成：編成畫面用這裡知道玩家正在看哪一隻首領。離開地圖和編成後清掉。
import type { BossId } from '../../../hunt/roster';

let wanted: { readonly boss: BossId } | null = null;
export const requestFormation = (request: { readonly boss: BossId } | null) => { wanted = request; };
/** 不是從首領頁進編成時是 null。 */
export const formationRequest = () => wanted;
