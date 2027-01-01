// 結算之後接什麼：戰後對話、夥伴加入、解鎖，再回到玩家選的地方。每播完一件就記下，關掉頁面也接得回來。
import { requestBattle, requestedBattle } from '../../battle/request';
import { openCampaign } from '../../campaign/store';
import type { BattleSetup } from '../../core';
import type { Weapon } from '../../../hunt/rules';
import type { Navigator } from '../../shell/navigator';
import { expedition } from '../../port/depart';
import { openStory } from '../../story/flow';
import { joiningOf, playJoining } from '../../summon/flow';
import { type CampaignEvent, events } from '../../campaign/road';
import { rollCredits } from '../credits/request';
import { keepForgePick } from '../trial/request';
import { nextEvent } from './data';

export type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'> & {
  /** 不是玩家的存檔（檢視入口用）：不碰本機的補播記號。 */
  readonly detached?: boolean;
};
/** 練習和檢視用的存檔：只放在記憶體，不讀也不寫玩家的進度。 */
export function practiceCampaign(): Campaign {
  const disk = new Map<string, string>();
  const memory = openCampaign(() => ({ getItem: key => disk.get(key) ?? null, setItem: (key, value) => void disk.set(key, value) }));
  return Object.assign(memory, { detached: true });
}
export type Then = (nav: Navigator) => void;

/** 這一頁已經自動接過的事件。中途按返回離開就不再自己跳出來，下次開遊戲才補播。 */
export const tried = new Set<string>();

// 記號：有一批事件正等著播。關掉頁面後靠它知道要接著播；存檔裡本來就有的待播事件（例如測試資料）不會自己跳出來。
const marker = 'starshore.hunt.results.replay';
export function markReplay({ save, detached }: Campaign) {
  if (detached) return;
  try { if (save.pending.length) localStorage.setItem(marker, '1'); else localStorage.removeItem(marker); } catch { /* 存不進去就只是不補播 */ }
}
export function replayWanted() {
  try { return localStorage.getItem(marker) !== null; } catch { return false; }
}

export const goHome: Then = nav => nav.backTo('port');
/** 先回到港口，走到了再打開下一個畫面。 */
function viaPort(nav: Navigator, id: string) {
  const page = document.documentElement;
  const watch = new MutationObserver(() => {
    if (page.dataset.screen !== 'port') return;
    stop();
    nav.open(id);
  });
  // 還沒走到港口玩家就去了別處，後面那一步作廢，不能之後才突然跳出來。
  const off = nav.onChange(() => { if (nav.path.at(-1) !== 'port') stop(); });
  const stop = () => { watch.disconnect(); off(); };
  watch.observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  goHome(nav);
}
/** 去工坊，停在剛打贏、可以打造的那一把。 */
export const goForge = (sword: Weapon): Then => nav => {
  keepForgePick(sword);
  if (nav.path.at(-1) === 'port') nav.open('forge');
  // 第一戰是從標題直接開始的，底下還沒有港口。
  else if (nav.path.includes('port')) nav.backTo('forge');
  else viaPort(nav, 'forge');
};

/**
 * 同一隻首領、同一批人再打一場。平常換一副牌；教學戰的牌是挑過的，same 就照原本那副。
 * 中間的公告卡可能剛帶了新夥伴出戰，這時整隊改照存檔排。
 */
export const goAgain = (setup: BattleSetup, same = false, campaign?: Campaign): Then => nav => {
  const { practice } = requestedBattle(), seed = Math.floor(Math.random() * 2 ** 31), fresh = campaign && !practice ? expedition(campaign.save, seed).seats : setup.seats;
  const joined = fresh.some(({ hero }) => !setup.seats.some(seat => seat.hero === hero));
  requestBattle({ setup: same ? setup : { ...setup, seed, seats: joined ? fresh : setup.seats }, practice });
  const top = nav.path.at(-1);
  if (top === 'port') return nav.open('battle');
  if (top !== 'battle') return nav.replace('battle');
  // 戰鬥換成戰鬥不會重新進場，先回港口再出發。
  viaPort(nav, 'battle');
};

export interface CardBooking { readonly campaign: Campaign; readonly then: Then }
let card: CardBooking | null = null;
export const bookedCard = () => card;

/** 這件事要演哪一段劇本；用公告卡說的是 null。 */
export function storyOf(event: CampaignEvent): string | null {
  return event.type === 'after' || event.type === 'before' ? `${event.type}-${event.boss}` : event.type === 'chapter' ? `chapter-${event.chapter}` : event.type === 'ending' ? 'ending' : null;
}

/** 加入的夥伴有沒有專屬的召喚演出；沒有就直接用公告卡。 */
export const summonOf = (event: CampaignEvent) => event.type === 'join' ? joiningOf(event.hero) : null;
/** 這件事要換到整個畫面演，不是在公告卡的面板上接著換。 */
export const staged = (event: CampaignEvent) => storyOf(event) !== null || summonOf(event) !== null;

/** 下一件要演的事。章節過場和結局先演，再公布新開放的首領：故事說完才知道為什麼要去。 */
export function upNext({ save }: Pick<Campaign, 'save'>): CampaignEvent | null {
  const event = nextEvent(save);
  if (event?.type !== 'unlock') return event;
  return save.pending.flatMap(id => events.get(id) ?? []).find(other => (other.type === 'chapter' || other.type === 'ending') && storyOf(other)) ?? event;
}

/** 接下一件事失敗時給玩家看的一句話。事件還記著，按鈕可以再按。 */
export const retryText = '劇情沒載到，再按一次；還是不行就重新整理頁面。';

/**
 * 依序播完待播事件，再做 `then`。有劇本的演劇情，有召喚演出的夥伴先演召喚和自我介紹，其他的用公告卡。
 * 戰鬥畫面上呼叫時會換掉戰鬥，返回不會回到打完的那一場。
 */
export async function playEvents(nav: Navigator, then: Then = goHome, campaign: Campaign = openCampaign()): Promise<void> {
  const event = upNext(campaign);
  markReplay(campaign);
  if (!event) return then(nav);
  for (const id of campaign.save.pending) tried.add(id);
  // 港口和標題是底層畫面，疊上去；打完的戰鬥、上一段劇情或公告則換掉。
  const top = nav.path.at(-1)!, stack = top === 'port' || top === 'title';
  const story = storyOf(event);
  if (story) {
    const onward: Then = nav => void playEvents(nav, then, campaign).catch(cause => { console.warn('下一段沒接上', cause); goHome(nav); });
    // 結局演完接製作名單，看完或略過再往下走。
    return openStory(nav, story, { replace: !stack, partners: campaign.save, campaign: campaign as ReturnType<typeof openCampaign>, next: event.type === 'ending' ? nav => rollCredits(nav, onward) : onward });
  }
  const summon = summonOf(event);
  // 按下最後那張卡才記下來。演到一半關掉，下次整段從頭補播。
  if (summon) return playJoining(nav, summon, { replace: !stack, next: nav => openCard(nav, { campaign, then }) });
  openCard(nav, { campaign, then });
}
function openCard(nav: Navigator, booking: CardBooking) {
  card = booking;
  const top = nav.path.at(-1)!;
  if (top === 'port' || top === 'title') return nav.open('results');
  // 公告卡底下一定是港口。第一戰底下只有標題，先把港口墊進去。
  if (!nav.path.includes('port') && nav.has('port')) { nav.replace('port'); return nav.open('results'); }
  if (nav.path.at(-2) === 'port' || !nav.has('port')) return nav.replace('results');
  // 從地圖、編成或工坊出發的先退回港口，不然地圖會在卡片後面把「新的討伐開放了」演完。
  // 一退到就疊上去，不等港口走完進場；途中去了別處就算了。
  const off = nav.onChange(() => { off(); if (nav.path.at(-1) === 'port') nav.open('results'); });
  goHome(nav);
}
