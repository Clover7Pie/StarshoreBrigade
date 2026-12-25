import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

// 只放登記；編成本體進場才下載。
export default {
  id: 'formation', name: '編成', kind: 'scene',
  view: { set: 'formation', shot: 'crew' },
  async open(context) {
    const { openFormation } = await import('./view').catch(cause => { throw new CodeMissing('編成程式沒載到', { cause }); });
    return openFormation(context);
  },
} satisfies ScreenDef;
