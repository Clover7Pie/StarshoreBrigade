// 進試劍前要看哪一把劍、哪一手；回工坊時停在哪一把。開遊戲時就可能載入，所以只放這幾行。
import type { Weapon } from '../../../hunt/rules';

export interface TrialRequest { readonly sword?: Weapon; readonly held?: boolean }
let wanted: TrialRequest = {};
export const requestTrial = (next: TrialRequest) => { wanted = next; };
export const requestedTrial = () => wanted;

let back: Weapon | null = null;
export const keepForgePick = (sword: Weapon) => { back = sword; };
/** 拿過一次就清掉。 */
export function takeForgePick() { const sword = back; back = null; return sword; }
