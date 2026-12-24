import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

// 只放登記；工坊本體進場才下載。
export default {
  id: 'forge', name: '工坊', kind: 'scene',
  view: { set: 'forge', shot: 'forge' },
  async open(context) {
    const { openForge } = await import('./view').catch(cause => { throw new CodeMissing('工坊程式沒載到', { cause }); });
    return openForge(context);
  },
} satisfies ScreenDef;
