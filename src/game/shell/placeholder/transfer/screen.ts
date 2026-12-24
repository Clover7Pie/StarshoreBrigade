import { html, icon } from '../../../ui/dom';
import { panel } from '../../../ui/panel';
import type { ScreenDef } from '../../types';

// 暫代的面板，只能開關。內容由票27（設定與畫質，內含進度轉移）補上：
// 新增 src/game/screens/transfer/screen.ts 後，這一份會自動讓位，可以刪掉。
export default {
  id: 'transfer', name: '進度轉移', kind: 'panel', placeholder: true,
  open: ({ nav }) => ({ el: panel(nav, '進度轉移', html(`<div class="sheet-empty">${icon('transfer')}<p>還在準備，下次更新開放</p></div>`)) }),
} satisfies ScreenDef;
