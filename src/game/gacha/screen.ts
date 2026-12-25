import { CodeMissing } from '../shell/collect';
import type { Navigator } from '../shell/navigator';
import type { ScreenDef } from '../shell/types';
import { currentStep } from './step';

// 還沒開放：只有開發站或 VITE_GACHA=1 的建置才有內容，一般建置連程式都不打包。
const built = import.meta.env.DEV || import.meta.env.VITE_GACHA === '1';

// 檢視入口：game.html?debug&gacha。用記在記憶體的存檔，不動玩家的進度；
// 加 &save 才讀寫本機存檔，加 &seed=7 固定抽出的結果。
if (built && typeof location !== 'undefined') {
  const query = new URLSearchParams(location.search), page = document.documentElement;
  if (query.has('debug') && query.has('gacha')) {
    const watch = new MutationObserver(() => {
      const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore;
      if (page.dataset.screen !== 'title' || !app) return;
      watch.disconnect();
      app.nav.open('gacha');
    });
    watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  }
}

export default {
  id: 'gacha', name: '召喚', kind: 'scene',
  view: { set: 'summon', shot: 'rite' },
  get subject() { return currentStep(); },
  async open(context) {
    const viewing = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
    if (built && viewing) {
      const { openGacha } = await import('./view').catch(cause => { throw new CodeMissing('召喚程式沒載到', { cause }); });
      return openGacha(context);
    }
    queueMicrotask(() => context.nav.back());
    return { el: document.createElement('div') };
  },
} satisfies ScreenDef;
