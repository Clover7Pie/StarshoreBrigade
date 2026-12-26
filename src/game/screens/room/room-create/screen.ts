import { CodeMissing } from '../../../shell/collect';
import type { ScreenDef } from '../../../shell/types';

/** 建房的表單。 */
export default {
  id: 'room-create', name: '建立房間', kind: 'panel',
  async open(context) {
    const { openCreate } = await import('../panels').catch(cause => { throw new CodeMissing('連線程式沒載到', { cause }); });
    return openCreate(context);
  },
} satisfies ScreenDef;
