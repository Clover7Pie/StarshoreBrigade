import { CodeMissing } from '../shell/collect';
import type { Navigator } from '../shell/navigator';
import type { ScreenDef } from '../shell/types';
import { joiningOf, openSummon, replayJoining, summoning } from './flow';
import type { Show } from './types';

// 直接看演出：開發站或 VITE_STORY_VIEWER=1 的建置，開 game.html?debug&summon=yukino。
// 加 &t=3.4 停在第幾秒、&rarity=5 看星等、&only 只看召喚不接自我介紹。一般建置沒有這個入口。
const viewer = import.meta.env.DEV || import.meta.env.VITE_STORY_VIEWER === '1';
if (viewer && typeof location !== 'undefined') {
  const query = new URLSearchParams(location.search), page = document.documentElement, who = query.get('summon');
  if (query.has('debug') && who) {
    const watch = new MutationObserver(() => {
      const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore, joining = joiningOf(who);
      if (page.dataset.screen !== 'title' || !app || !joining) return;
      watch.disconnect();
      const rarity = Number(query.get('rarity')) as Show['rarity'] | 0, tone = (query.get('tone') ?? joining.tone) as Show['tone'];
      if (query.has('only') || rarity) openSummon(app.nav, { ...joining, tone, ...(rarity && { rarity }) }); else replayJoining(app.nav, who);
    });
    watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  }
}

/** 召喚演出：星光、魔法陣、角色現身。夥伴加入和抽卡共用。 */
export default {
  id: 'summon', name: '召喚', kind: 'scene',
  view: { set: 'summon', shot: 'rite' },
  get subject() { return summoning(); },
  async open(context) {
    const now = summoning();
    if (!now) { queueMicrotask(() => context.nav.back()); return { el: document.createElement('div') }; }
    const { openShow } = await import('./show').catch(cause => { throw new CodeMissing('召喚演出沒載到', { cause }); });
    const view = await openShow(context, now, viewer ? Number(new URLSearchParams(location.search).get('t')) || null : null);
    if (viewer) Object.assign(window, { summon: view });
    return view;
  },
} satisfies ScreenDef;
