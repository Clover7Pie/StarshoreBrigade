import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

// 只放登記；圖鑑館本體進場才下載。首領站在赤礁淺灘上，所以借戰場的場景。
export default {
  id: 'codex', name: '圖鑑館', kind: 'scene',
  view: { set: 'reef', shot: 'battle' },
  async open(context) {
    const { openCodex } = await import('./view').catch(cause => { throw new CodeMissing('圖鑑館程式沒載到', { cause }); });
    return openCodex(context);
  },
} satisfies ScreenDef;
