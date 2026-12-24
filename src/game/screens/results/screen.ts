import { CodeMissing } from '../../shell/collect';
import type { Navigator } from '../../shell/navigator';
import type { ScreenDef } from '../../shell/types';

// 開遊戲時就載入的只有這一點。公告卡和檢視入口用到才下載。
if (typeof document !== 'undefined') {
  const page = document.documentElement, query = new URLSearchParams(location.search);
  const app = () => (window as unknown as { starshore?: { nav: Navigator } }).starshore;
  if (query.has('debug') && query.has('results')) void import('./debug').then(({ watchDebugEntry }) => watchDebugEntry(query));
  // 上次沒播完的事，走進港口時接著播。看檢視入口又沒加 &save 時不接，免得動到玩家真正的進度。
  if (!(query.has('debug') && query.has('results') && !query.has('save'))) new MutationObserver(() => {
    const nav = app()?.nav;
    if (page.dataset.screen !== 'port' || !nav) return;
    void import('./resume').then(({ resume }) => resume(nav)).catch(cause => console.warn('補播沒接上', cause));
  }).observe(page, { attributes: true, attributeFilter: ['data-screen'] });
}

/** 公告卡：夥伴加入、解鎖和還沒有劇本的事件。結算本身疊在戰場上，不是獨立畫面。 */
export default {
  id: 'results', name: '公告', kind: 'panel',
  async open(context) {
    const { openCards } = await import('./card').catch(cause => { throw new CodeMissing('公告程式沒載到', { cause }); });
    return openCards(context);
  },
} satisfies ScreenDef;
