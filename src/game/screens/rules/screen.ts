import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

// 只放登記；規則書本體打開時才下載。疊成面板，戰鬥上面打開就自然停住，返回只關規則書。
export default {
  id: 'rules', name: '圖解規則', kind: 'panel',
  async open(context) {
    const { openRules } = await import('./view').catch(cause => { throw new CodeMissing('規則書程式沒載到', { cause }); });
    return openRules(context);
  },
} satisfies ScreenDef;
