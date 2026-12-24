import { CodeMissing } from '../shell/collect';
import type { ScreenDef } from '../shell/types';
import { watchDebugEntry } from './debug';

watchDebugEntry();

// 這一份開遊戲時就會載入，只放登記；戰鬥本體進場才下載。
export default {
  id: 'battle', name: '戰鬥', kind: 'scene',
  // 票 13 的赤礁淺灘完成後，把場景換過去。
  view: { set: 'harbor', shot: 'port' },
  async open(context) {
    const { openBattle } = await import('./view').catch(cause => { throw new CodeMissing('戰鬥程式沒載到', { cause }); });
    return openBattle(context);
  },
} satisfies ScreenDef;
