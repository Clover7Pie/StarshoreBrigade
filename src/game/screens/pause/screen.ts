import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

/** 戰鬥的暫停選單。內容在 battle/pause-menu.ts；這裡只登記成疊上去的面板，返回鍵和上一頁才會把它關掉。 */
export default {
  id: 'pause', name: '暫停', kind: 'panel',
  async open(context) {
    const { openPauseMenu } = await import('../../battle/pause-menu').catch(cause => { throw new CodeMissing('暫停選單沒載到', { cause }); });
    return openPauseMenu(context);
  },
} satisfies ScreenDef;
