import { CodeMissing } from '../../../shell/collect';
import type { ScreenDef } from '../../../shell/types';

/** 房主選這次要討伐的首領。 */
export default {
  id: 'room-foe', name: '選首領', kind: 'panel',
  async open(context) {
    const { openFoe } = await import('../panels').catch(cause => { throw new CodeMissing('連線程式沒載到', { cause }); });
    return openFoe(context);
  },
} satisfies ScreenDef;
