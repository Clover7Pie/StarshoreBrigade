import { CodeMissing } from '../shell/collect';
import type { ScreenDef } from '../shell/types';
import { trip } from './trip';

// 這一份開遊戲時就會載入，只放登記；港口本體進場才下載。
export default {
  id: 'port', name: '星岸港', kind: 'scene',
  // 從建築裡或戰鬥回來時，先回到那棟建築前面，再由港口自己把鏡頭拉回來。
  get view() { return { set: 'harbor', shot: trip.away ?? 'port' }; },
  async open(context) {
    const { openPort } = await import('./view').catch(cause => { throw new CodeMissing('港口程式沒載到', { cause }); });
    return openPort(context);
  },
} satisfies ScreenDef;
