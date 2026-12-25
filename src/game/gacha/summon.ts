// 一次召喚：先決定結果、寫進存檔，之後才輪到畫面。另外記下這一輪抽到什麼，演出中關掉遊戲也能再看。
import type { openCampaign } from '../campaign/store';
import { type Item, type Pool, pools } from './data';
import { itemKey, pull, type Pulled, type Random } from './rules';

export type Campaign = Pick<ReturnType<typeof openCampaign>, 'save' | 'update'>;
export type Keep = Pick<Storage, 'getItem' | 'setItem'>;
/** 最近一輪的結果。`seen` 是總覽看過了沒。 */
export interface Drawn { readonly pool: string; readonly results: readonly Pulled[]; readonly seen: boolean }

export const drawnKey = 'starshore.gacha.last';

export const findItem = (pool: Pool, key: string): Item | undefined => pool.items.find(item => itemKey(item) === key);

export function keepDrawn(keep: Keep, drawn: Drawn) {
  // 記不住只是關掉後沒有總覽可看，獎勵已經在存檔裡。
  try { keep.setItem(drawnKey, JSON.stringify(drawn)); } catch (cause) { console.warn('召喚紀錄沒存起來', cause); }
}

/** 讀回最近一輪。內容不對（例如卡池改過）就當作沒有。 */
export function readDrawn(keep: Keep): Drawn | null {
  try {
    const value = JSON.parse(keep.getItem(drawnKey) ?? 'null') as Drawn | null;
    const pool = pools.find(one => one.id === value?.pool);
    if (!value || !pool || !Array.isArray(value.results) || !value.results.length) return null;
    const sound = value.results.every(one => findItem(pool, one?.key)?.rarity === one.rarity && typeof one.fresh === 'boolean' && Number.isSafeInteger(one.tokens));
    return sound ? { pool: pool.id, results: value.results, seen: value.seen === true } : null;
  } catch { return null; }
}

/** 抽 times 次。回傳時結果已經在存檔裡；寫不進去時 problem 說明原因。 */
export function summonNow(campaign: Campaign, keep: Keep, pool: Pool, times: number, random: Random): { drawn: Drawn; problem: string | null } {
  const { result, problem } = campaign.update(save => pull(save, pool, times, random));
  const drawn: Drawn = { pool: pool.id, results: result.results, seen: false };
  // 獎勵沒寫進存檔就不留紀錄，不然重開後會看到其實沒拿到的東西。
  if (!problem) keepDrawn(keep, drawn);
  return { drawn, problem: problem?.message ?? null };
}
