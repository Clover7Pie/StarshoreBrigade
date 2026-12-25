import { CodeMissing } from '../../../shell/collect';
import type { ScreenDef } from '../../../shell/types';

export default {
  id: 'presets', name: '編成預設', kind: 'panel',
  async open(context) {
    const { openPresets } = await import('./view').catch(cause => { throw new CodeMissing('編成預設程式沒載到', { cause }); });
    return openPresets(context);
  },
} satisfies ScreenDef;
