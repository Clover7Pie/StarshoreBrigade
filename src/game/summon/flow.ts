// 其他畫面從這裡接召喚。只有流程，演出的程式進到畫面才載入。
import type { Navigator } from '../shell/navigator';
import type { Joining, Show } from './types';

/** 加入時有專屬演出的夥伴。加人只要新增 `people/<角色>.ts`。 */
const people: ReadonlyMap<string, Joining> = new Map(Object.values(import.meta.glob<Joining>('./people/*.ts', { eager: true, import: 'default' })).map(one => [one.who, one]));
/** 這位夥伴有沒有加入演出；沒有就是 null（用公告卡）。 */
export const joiningOf = (who: string): Joining | null => people.get(who) ?? null;

export interface SummonOptions {
  /** 演完去哪裡。不寫是回到原本的畫面。 */
  readonly next?: (nav: Navigator) => void;
  /** 換掉目前的畫面，不是疊上去。 */
  readonly replace?: boolean;
}
export interface Summoning { readonly show: Show; readonly options: SummonOptions }
let booking: Summoning | null = null;
export const summoning = () => booking;

/**
 * 用整個畫面演一次召喚，不動存檔。夥伴加入和抽卡共用。
 *
 *     openSummon(nav, { who: 'yukino', title: '守護騎士', line: '前來報到！', tone: 'ice', rarity: 5 }, { next: nav => nav.back() });
 */
export function openSummon(nav: Navigator, show: Show, options: SummonOptions = {}) {
  booking = { show, options };
  if (options.replace || nav.path.at(-1) === 'summon') nav.replace('summon'); else nav.open('summon');
}

/** 召喚接自我介紹。自我介紹沒載到就直接往下走，不會卡住。 */
export function playJoining(nav: Navigator, joining: Joining, { replace, next = nav => nav.back() }: SummonOptions = {}) {
  openSummon(nav, joining, { replace, next: nav => void introduce(nav, joining, next) });
}
async function introduce(nav: Navigator, { story }: Joining, next: (nav: Navigator) => void) {
  const from = nav.path;
  try {
    const { openStory } = await import('../story/flow');
    // 看過了沒由叫它的人記，這裡只演。
    await openStory(nav, story, { replace: true, next, campaign: unrecorded });
  } catch (cause) {
    console.warn('自我介紹沒載到', cause);
    if (nav.path === from) next(nav);
  }
}
/** 不寫存檔的紀錄本。 */
const unrecorded = { save: { story: [] as string[], hints: [] as string[] }, update: () => ({ result: null, problem: null }) } as never;

/**
 * 重看某位夥伴的加入：召喚加自我介紹，演完回到原本的畫面，不動存檔。沒有專屬演出就回傳 false，什麼都不做。
 *
 *     replayJoining(nav, 'yukino');
 */
export function replayJoining(nav: Navigator, who: string, next?: (nav: Navigator) => void): boolean {
  const joining = joiningOf(who);
  if (!joining) return false;
  playJoining(nav, joining, { next });
  return true;
}
