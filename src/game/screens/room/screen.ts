import { CodeMissing } from '../../shell/collect';
import type { ScreenDef } from '../../shell/types';

/** 連線共鬥的大廳和房間。從碼頭走進來；戰鬥疊在上面，打完回到這裡。連線程式進場才下載。 */
export default {
  id: 'room', name: '連線共鬥', kind: 'scene',
  view: { set: 'formation', shot: 'crew' },
  async open(context) {
    const { openRoom } = await import('./view').catch(cause => { throw new CodeMissing('連線程式沒載到', { cause }); });
    return openRoom(context);
  },
} satisfies ScreenDef;
