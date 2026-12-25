import { CodeMissing } from '../shell/collect';
import type { ScreenDef } from '../shell/types';
import { watchDebugEntry } from './debug';
import { battleOf } from '../bosses/battle';
import { requestedBattle } from './request';

watchDebugEntry();

// 這一份開遊戲時就會載入，只放登記；戰鬥本體進場才下載。
export default {
  id: 'battle', name: '戰鬥', kind: 'scene',
  // 每隻首領有自己的戰場，進場那一刻才知道要打誰。
  get view() { const { online, setup } = requestedBattle(); return { set: battleOf((online?.match.setup ?? setup).boss).set, shot: 'battle' }; },
  // 連線打完再戰時畫面還是戰鬥，換一場就要重新進場。單人的下一場一律先回港口。
  get subject() { return requestedBattle().online; },
  async open(context) {
    const { openBattle } = await import('./view').catch(cause => { throw new CodeMissing('戰鬥程式沒載到', { cause }); });
    return openBattle(context);
  },
} satisfies ScreenDef;
