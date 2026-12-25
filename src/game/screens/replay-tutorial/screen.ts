import { requestBattle } from '../../battle/request';
import { settings } from '../../shell/settings';
import type { ScreenDef } from '../../shell/types';
import { panel } from '../../ui/panel';
import { tutorialSetup } from '../../tutorial/setup';

/** 設定裡的「重看教學」：再打一次第一戰，從頭教。算練習，不動進度；打完或離開就回到設定。 */
export default {
  id: 'replay-tutorial', name: '重看教學', kind: 'panel',
  open({ nav }) {
    // 正在打的那一場不能被換掉。
    if (nav.path.includes('battle')) return { el: panel(nav, '重看教學', '<p>先打完這一場，再回來重看。</p>') };
    requestBattle({ setup: { ...tutorialSetup(), autoFollow: settings.autoFollow }, practice: true, tutorial: true });
    nav.replace('battle');
    return { el: document.createElement('div') };
  },
} satisfies ScreenDef;
