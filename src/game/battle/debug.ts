import type { BossId } from '../../hunt/roster';
import type { Navigator } from '../shell/navigator';
import { defaultSetup, requestBattle } from './request';

const read = () => new URLSearchParams(location.search);
export const debugging = () => typeof location !== 'undefined' && read().has('debug');
let pending: MutationObserver | null = null;

/** 從網址直接進戰場時，取消原來等標題的入口，免得返回標題又自動開戰。 */
export function takeDebugBattle() {
  if (!pending) return false;
  pending.disconnect();
  pending = null;
  return true;
}

/**
 * 測試用入口：`?debug&battle=crab&seed=7` 載入完直接開戰，加 `&follow=ask` 改成自己選追擊或繼續配對，`&crew=2` 只上前兩席，`&sword=dragon` 換 1P 的劍。結果不記進存檔，加 `&save` 才記。正式流程由戰役那邊呼叫 requestBattle。
 * 沒有 ?debug 時什麼都不做。
 */
export function watchDebugEntry() {
  if (!debugging()) return;
  const params = read(), boss = params.get('battle');
  if (boss === null) return;
  const crew = Number(params.get('crew')) || defaultSetup.seats.length, weapon = params.get('sword'), seats = defaultSetup.seats.slice(0, crew).map((seat, i) => i || !weapon ? seat : { ...seat, weapon });
  requestBattle({ setup: { ...defaultSetup, seats, boss: (boss || defaultSetup.boss) as BossId, seed: Number(params.get('seed') ?? defaultSetup.seed), autoFollow: params.get('follow') !== 'ask' }, practice: !params.has('save'), pinFollow: params.has('follow') });
  const page = document.documentElement;
  pending = new MutationObserver(() => {
    const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore;
    if (page.dataset.screen !== 'title' || !app || !takeDebugBattle()) return;
    app.nav.open('battle');
  });
  pending.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
}
