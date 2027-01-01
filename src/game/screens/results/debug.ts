// 檢視入口：`?debug&results=win|record|forge|lose|join|unlock`。真的開一場戰鬥，擺好歡呼或倒下的姿勢，再蓋上結算。
// 預設用記在記憶體的存檔，不動玩家的進度；加 `&save` 才寫進本機存檔。
import { bossIds } from '../../../hunt/roster';
import { defaultSetup, requestBattle } from '../../battle/request';
import type { BattleSession } from '../../battle/session';
import { openCampaign } from '../../campaign/store';
import type { BattleState, HuntReport } from '../../core';
import type { Navigator } from '../../shell/navigator';
import { owned, settleHunt } from './data';
import { type Campaign, markReplay, playEvents, practiceCampaign } from './flow';
import { showResults } from './view';

interface Exposed {
  session: BattleSession;
  actors: { fighters: { cheer(): void; hurt(dead: boolean): void }[]; foe: { defeat(): void }; hurry(): void; readonly opening: boolean; readonly bare: boolean };
}

/** 依要看的情況預先改存檔。 */
function prepare(campaign: Campaign, kind: string) {
  campaign.update(save => {
    const crab = { ...save.crab };
    if (kind === 'record') Object.assign(crab, { wins: 2, seen: true, best: 3, fastest: 9, ore: 0, core: 0, owned: true });
    if (kind === 'forge') Object.assign(crab, { wins: 1, seen: true, ore: 2, core: 0 });
    if (kind === 'win') Object.assign(crab, { owned: true });
    // 其他首領沒有素材，避免「去鍛造」跑出別把劍。
    const others = Object.fromEntries(bossIds.filter(id => id !== 'crab').map(id => [id, { ...save[id], ore: 0, core: 0 }]));
    const partners = kind === 'join' && !save.partners.includes('yukino') ? [...save.partners, 'yukino' as const] : save.partners;
    const pending = kind === 'join' ? ['join:yukino', 'unlock:stone'] : kind === 'unlock' ? ['unlock:lava', 'unlock:frost', 'unlock:sand'] : save.pending;
    return { save: { ...save, ...others, crab, pending, partners } };
  });
}

function stage(nav: Navigator, query: URLSearchParams, campaign: Campaign) {
  const kind = query.get('results')!, { session, actors } = (window as unknown as { battle: Exposed }).battle;
  const root = document.querySelector<HTMLElement>('.battle')!, won = kind !== 'lose';
  const setup = defaultSetup, shown = session.battle.state();
  session.hold('won');
  const state: BattleState = won ? { ...shown, boss: 0 } : { ...shown, boss: 188, aid: true,
    rows: shown.rows.map((row, seat) => seat ? row : { ...row, health: 0, ward: true, loss: 4, defense: 6, cards: [0, 1, 2, 3, 0, 1, 2, 3], marks: [] }) };
  const report: HuntReport = { event: 'progress', boss: setup.boss, manual: '', paid: won ? 3 : 1, won, peak: won ? 7 : 3, wave: won ? 6 : 4,
    flawless: kind === 'record' || kind === 'forge', opening: null, skip: false, dead: !won };
  const trip = { id: 'debug-' + kind, boss: setup.boss, paid: 0, won: false, skip: false };
  const { result, problem } = campaign.update(save => settleHunt(save, { trip, report, state, setup, me: 0 }));
  markReplay(campaign);
  if (won) { actors.foe.defeat(); for (const fighter of actors.fighters) fighter.cheer(); }
  else actors.fighters[0]!.hurt(true);
  showResults(root, owned(result.summary!, problem), { nav, setup, campaign, retry: () => { session.resume('won'); session.command({ kind: 'retry' }); } });
}

export function watchDebugEntry(query: URLSearchParams) {
  const kind = query.get('results')!, page = document.documentElement;
  const campaign: Campaign = query.has('save') ? openCampaign() : practiceCampaign();
  prepare(campaign, kind);
  let opened = false;
  const look = () => {
    const app = (window as unknown as { starshore?: { nav: Navigator } }).starshore;
    if (!app) return;
    const { screen } = page.dataset;
    if (screen === 'title' && !opened) {
      opened = true;
      if (kind === 'join' || kind === 'unlock') { app.nav.open('port'); return; }
      // 底下那場只是佈景，不另外記帳。
      requestBattle({ setup: defaultSetup, practice: true });
      app.nav.open('battle');
    } else if (screen === 'port') {
      watch.disconnect();
      void playEvents(app.nav, undefined, campaign);
    } else if (screen === 'battle') {
      watch.disconnect();
      // 首領登場不用看完，跳過之後再擺結果。
      const timer = setInterval(() => {
        const { actors } = (window as unknown as { battle: Exposed }).battle;
        actors.hurry();
        if (actors.opening || actors.bare) return;
        clearInterval(timer);
        setTimeout(() => stage(app.nav, query, campaign), 600);
      }, 50);
    }
  }, watch = new MutationObserver(look);
  watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  // 這支程式載得比標題畫面慢時，標題已經開好了。
  look();
}
