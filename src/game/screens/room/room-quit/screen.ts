import { CodeMissing } from '../../../shell/collect';
import type { ScreenDef } from '../../../shell/types';

/** 在房間裡按返回時先問一聲。 */
export default {
  id: 'room-quit', name: '退出房間', kind: 'panel',
  async open(context) {
    const { openQuit } = await import('../panels').catch(cause => { throw new CodeMissing('連線程式沒載到', { cause }); });
    return openQuit(context);
  },
} satisfies ScreenDef;
