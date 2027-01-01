// 其他畫面從這裡接劇情。只有流程，演出的程式進到那一段才載入。
import { openCampaign } from '../campaign/store';
import { markPlayed } from '../campaign/hunt';
import type { CampaignSave } from '../campaign/save';
import { stories } from '../shell/catalog';
import type { Navigator } from '../shell/navigator';
import type { ScreenContext } from '../shell/types';
import { noteEnding } from './skipped';
import type { Script } from './types';
import type { Ending, Telling, TellOptions } from './view';

type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'>;

export const storyIds = () => [...stories.keys()];
export async function findStory(id: string): Promise<Script> {
  const load = stories.get(id);
  if (!load) throw Error('沒有這段劇情：' + id);
  return await (load() as Promise<unknown> as Promise<Script>);
}

/** 看過了沒。event 是劇本的事件名稱，例如 `before:crab`。 */
export const storySeen = (event: string, campaign: Campaign = openCampaign()) => campaign.save.story.includes(event);
/** 記下看過。已經看過就不再寫，重播多少次都一樣。 */
export function rememberStory(event: string, campaign: Campaign = openCampaign()) {
  if (!storySeen(event, campaign)) campaign.update(save => ({ save: markPlayed(save, event) }));
}

export interface StoryOptions extends Pick<TellOptions, 'start' | 'bare'> {
  /** 演完去哪裡。不寫是回到原本的畫面；寫畫面代號就換過去；也可以自己處理。 */
  readonly next?: string | ((nav: Navigator) => void);
  /** 換掉目前的畫面，不是疊上去。返回時就不會再經過它。 */
  readonly replace?: boolean;
  /** 打完接著演的：她早就在隊上的話，不演第一次見面。重看時不寫，看到的是原本那一版。 */
  readonly partners?: Acquainted;
  /** 已經開好的存檔。畫面自己留著一份時傳進來，兩邊才會同步。 */
  readonly campaign?: Campaign;
}

type Acquainted = Pick<CampaignSave, 'partners' | 'pending'>;
/** 剛打贏才加入的，加入那件事還排在後面，不算本來就認識。 */
const castFor = (script: Script, save?: Acquainted): Script => {
  const { known } = script;
  return known && save?.partners.includes(known.who) && !save.pending.includes('join:' + known.who) ? { ...script, lines: known.lines, recap: known.recap } : script;
};

/** 下一段要演什麼，給故事畫面讀。 */
export interface Booking { readonly script: Script; readonly options: StoryOptions }
let booking: Booking | null = null;
export const booked = () => booking;

/**
 * 用整個畫面演一段，演完自動離開。看完或略過都算看過；中途按系統返回離開不算。
 *
 *     await openStory(nav, 'prologue', { next: 'port' });
 */
export async function openStory(nav: Navigator, id: string, options: StoryOptions = {}) {
  const from = nav.path, script = castFor(await findStory(id), options.partners);
  // 載入時玩家自己去了別的畫面，就不要再蓋上來。去了又回來也算，那時已經是另一次進場。
  if (nav.path !== from) return;
  // 檢視入口的第幾句超過第一幕，就從下一幕算起。
  const { lines: { length }, then } = script, { start = 0 } = options;
  if (then && start >= length) return showAct(nav, then, { ...options, start: start - length });
  showAct(nav, script, options);
}
function showAct(nav: Navigator, script: Script, options: StoryOptions) {
  booking = { script, options };
  // 上一段演完直接接下一段時，換掉它，不能疊在同一個畫面上。
  if (options.replace || nav.path.at(-1) === 'story') nav.replace('story'); else nav.open('story');
}
/** 這一幕看完，還有下一幕就接著演；略過或演完了回傳 false。 */
export function nextAct(nav: Navigator, { script, options }: Booking, ending: Ending): boolean {
  if (!script.then || ending !== 'read') return false;
  showAct(nav, script.then, { ...options, start: 0 });
  return true;
}

/**
 * 在目前的畫面裡直接演一段，不換畫面。教學戰和戰鬥前後用這個，戰場不會重新載入。
 *
 *     const telling = await playStory(context, 'before-crab', { bare: true });
 *     root.append(telling.el); telling.start();
 *     await telling.done; telling.dispose();
 */
export const playStory = async (context: Place, id: string, options: PlayOptions = {}) => playScript(context, await findStory(id), options);
type Place = Pick<ScreenContext, 'stage' | 'scope' | 'layer'>;
type PlayOptions = TellOptions & { readonly campaign?: Campaign };
/** 同上，劇本已經在手上。後面還有一幕的，要看完最後一幕或略過才記成看過。 */
export async function playScript(context: Place, script: Script, { campaign, ...options }: PlayOptions = {}): Promise<Telling> {
  const { tellStory } = await import('./view');
  const book = campaign ?? openCampaign(), before = storySeen(script.event, book);
  const telling: Telling = await tellStory(context, script, { ...options, seen: () => {
    if (script.then && !telling.teller.skipped) return;
    rememberStory(script.event, book); options.seen?.();
  } });
  void telling.done.then(ending => {
    if (script.then && ending === 'read') return;
    if (noteEnding(book.save, script.event, ending, before) !== book.save) book.update(save => ({ save: noteEnding(save, script.event, ending, before) }));
  });
  return telling;
}
