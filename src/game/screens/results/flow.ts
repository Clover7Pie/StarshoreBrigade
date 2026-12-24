// 結算之後接什麼：戰後對話、夥伴加入、解鎖，再回到玩家選的地方。每播完一件就記下，關掉頁面也接得回來。
import { requestBattle } from '../../battle/request';
import { openCampaign } from '../../campaign/store';
import type { BattleSetup } from '../../core';
import type { Navigator } from '../../shell/navigator';
import { openStory, storyIds } from '../../story/flow';
import { nextEvent } from './data';

export type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'>;
export type Then = (nav: Navigator) => void;

/** 這一頁已經自動接過的事件。中途按返回離開就不再自己跳出來，下次開遊戲才補播。 */
export const tried = new Set<string>();

// 記號：有一批事件正等著播。關掉頁面後靠它知道要接著播；存檔裡本來就有的待播事件（例如測試資料）不會自己跳出來。
const marker = 'starshore.hunt.results.replay';
export function markReplay(save: Campaign['save']) {
  try { if (save.pending.length) localStorage.setItem(marker, '1'); else localStorage.removeItem(marker); } catch { /* 存不進去就只是不補播 */ }
}
export function replayWanted() {
  try { return localStorage.getItem(marker) !== null; } catch { return false; }
}

export const goHome: Then = nav => nav.backTo('port');
export const goForge: Then = nav => { if (nav.path.at(-1) === 'port') nav.open('forge'); else nav.backTo('forge'); };

/** 同一隻首領、同一批人，換一副牌再打一場。 */
export const goAgain = (setup: BattleSetup): Then => nav => {
  requestBattle({ setup: { ...setup, seed: Math.floor(Math.random() * 2 ** 31) } });
  const top = nav.path.at(-1);
  if (top === 'port') return nav.open('battle');
  if (top !== 'battle') return nav.replace('battle');
  // 戰鬥換成戰鬥不會重新進場，先回港口再出發。
  const page = document.documentElement;
  const watch = new MutationObserver(() => {
    if (page.dataset.screen !== 'port') return;
    watch.disconnect();
    nav.open('battle');
  });
  watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  nav.backTo('port');
};

export interface CardBooking { readonly campaign: Campaign; readonly then: Then }
let card: CardBooking | null = null;
export const bookedCard = () => card;

/**
 * 依序播完待播事件，再做 `then`。有劇本的演劇情，其他的用公告卡。
 * 戰鬥畫面上呼叫時會換掉戰鬥，返回不會回到打完的那一場。
 */
export async function playEvents(nav: Navigator, then: Then = goHome, campaign: Campaign = openCampaign()): Promise<void> {
  const event = nextEvent(campaign.save);
  markReplay(campaign.save);
  if (!event) return then(nav);
  for (const id of campaign.save.pending) tried.add(id);
  // 港口和標題是底層畫面，疊上去；打完的戰鬥、上一段劇情或公告則換掉。
  const top = nav.path.at(-1)!, stack = top === 'port' || top === 'title';
  const story = event.type === 'after' || event.type === 'before' ? `${event.type}-${event.boss}` : null;
  if (story && storyIds().includes(story)) {
    return openStory(nav, story, { replace: !stack, campaign: campaign as ReturnType<typeof openCampaign>, next: () => void playEvents(nav, then, campaign) });
  }
  card = { campaign, then };
  if (stack) nav.open('results'); else nav.replace('results');
}
