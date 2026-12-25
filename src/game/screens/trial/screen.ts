import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

// 只放登記；本體進場才下載。和工坊用同一間房間。
export default {
  id: 'trial', name: '試劍', kind: 'scene',
  view: { set: 'forge', shot: 'forge' },
  async open(context) {
    const { openTrial } = await import('./view').catch(cause => { throw new CodeMissing('試劍程式沒載到', { cause }); });
    return openTrial(context);
  },
} satisfies ScreenDef;
