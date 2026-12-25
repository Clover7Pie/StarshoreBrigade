import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

// 只放登記；地圖本體進場才下載。和港口同一個 3D 場景，走進走出不必重新載入。
export default {
  id: 'map', name: '世界地圖', kind: 'scene',
  view: { set: 'harbor', shot: 'guild' },
  async open(context) {
    const { openMap } = await import('./view').catch(cause => { throw new CodeMissing('地圖程式沒載到', { cause }); });
    return openMap(context);
  },
} satisfies ScreenDef;
