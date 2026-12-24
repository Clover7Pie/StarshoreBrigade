import { panel } from '../../../ui/panel';
import type { ScreenDef } from '../../../shell/types';
import { moveView } from '../move';

// 標題的「進度轉移」直接開這一塊，內容和設定裡的「進度」相同。
export default {
  id: 'transfer', name: '進度轉移', kind: 'panel',
  open({ nav }) {
    const move = moveView(), el = panel(nav, '進度轉移', move.el);
    el.classList.add('moving');
    return { el, dispose: move.dispose };
  },
} satisfies ScreenDef;
