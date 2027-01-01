import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

/** 製作名單：像片尾一樣自己往上捲。結局後自動播，標題和設定也能打開。 */
export default {
  id: 'credits', name: '製作名單', kind: 'panel',
  async open(context) {
    const { openCredits } = await import('./view').catch(cause => { throw new CodeMissing('製作名單沒載到', { cause }); });
    return openCredits(context);
  },
} satisfies ScreenDef;
