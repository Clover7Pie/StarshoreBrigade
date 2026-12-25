// 抽卡畫面現在演到哪。這一份開遊戲時就會載入，所以不放任何文字和資料。
import type { Navigator } from '../shell/navigator';

export type Step = { readonly at: 'lobby' } | { readonly at: 'show'; readonly index: number } | { readonly at: 'result' };
let step: Step = { at: 'lobby' };
export const currentStep = () => step;
/** 換一步。畫面已經開著就原地換掉，返回時不會一格一格倒退。 */
export function goStep(nav: Navigator, next: Step) {
  step = next;
  nav.replace('gacha');
}
export const resetStep = () => { step = { at: 'lobby' }; };
