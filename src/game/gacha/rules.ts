// 抽卡規則：純函式，不碰畫面和存檔位置。亂數由呼叫端給。
import { bossIds, type BossId } from '../../hunt/roster';
import type { CampaignSave } from '../campaign/save';
import { backpayRates, type Item, type Pool, pity, pools, rarities, type Rarity } from './data';

/** 回傳 [0, 1) 的數。 */
export type Random = () => number;

/** 測試和截圖用的固定亂數（mulberry32）。 */
export function seeded(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = state + 0x6d2b79f5 >>> 0;
    let t = Math.imul(state ^ state >>> 15, state | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/** 遊戲裡用的亂數。 */
export const fair: Random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296;

export const itemKey = ({ hero, costume }: Pick<Item, 'hero' | 'costume'>) => costume ? `${hero}-${costume}` : hero;
export const poolOf = (id: string): Pool => pools.find(pool => pool.id === id) ?? pools[0]!;
export const itemsOf = (pool: Pool, rarity: Rarity) => pool.items.filter(item => item.rarity === rarity);

/** 距離上次出 5 星、4 星以上各抽了幾次。 */
export interface Counters { readonly top: number; readonly high: number }
const keys = (pool: Pool) => ({ top: pool.id, high: pool.id + ':4' });
export const countersOf = (save: Pick<CampaignSave, 'gacha'>, pool: Pool): Counters =>
  ({ top: save.gacha.pity[keys(pool).top] ?? 0, high: save.gacha.pity[keys(pool).high] ?? 0 });
/** 最慢再抽幾次一定出。 */
export const untilTop = (counters: Counters) => Math.max(1, pity.top - counters.top);
export const untilHigh = (counters: Counters) => Math.max(1, pity.high - counters.high);

/** 這一抽各星等的機率。保底到了就是 1。 */
function chances({ top, high }: Counters): Record<Rarity, number> {
  const five = top + 1 >= pity.top ? 1 : rarities[5].rate;
  const four = high + 1 >= pity.high ? 1 - five : Math.min(rarities[4].rate, 1 - five);
  return { 5: five, 4: four, 3: 1 - five - four };
}
const after = ({ top, high }: Counters, rarity: Rarity): Counters =>
  ({ top: rarity === 5 ? 0 : top + 1, high: rarity >= 4 ? 0 : high + 1 });

/** 抽一次：先決定星等，再從同星等的項目裡平均挑一個。 */
export function roll(pool: Pool, counters: Counters, random: Random): { item: Item; counters: Counters } {
  const chance = chances(counters), at = random();
  const rarity: Rarity = at < chance[5] ? 5 : at < chance[5] + chance[4] ? 4 : 3;
  const list = itemsOf(pool, rarity);
  return { item: list[Math.floor(random() * list.length)]!, counters: after(counters, rarity) };
}

/** 含保底的長期平均出現率：把「已經幾抽沒出」的所有狀況推到穩定為止。 */
export function averageRates(): Record<Rarity, number> {
  let states = new Float64Array(pity.top * pity.high);
  states[0] = 1;
  const rates: Record<Rarity, number> = { 3: 0, 4: 0, 5: 0 };
  for (let turn = 0; turn < 1500; turn++) {
    const next = new Float64Array(states.length);
    rates[3] = rates[4] = rates[5] = 0;
    states.forEach((share, i) => {
      if (!share) return;
      const counters = { top: Math.floor(i / pity.high), high: i % pity.high }, chance = chances(counters);
      for (const rarity of [3, 4, 5] as const) {
        if (!chance[rarity]) continue;
        const to = after(counters, rarity);
        next[to.top * pity.high + Math.min(to.high, pity.high - 1)]! += share * chance[rarity];
        rates[rarity] += share * chance[rarity];
      }
    });
    states = next;
  }
  return rates;
}

export interface Pulled {
  /** 項目代號：`yukino` 或 `chidori-night`。 */
  readonly key: string;
  readonly rarity: Rarity;
  /** 第一次拿到。 */
  readonly fresh: boolean;
  /** 重複時換到的代幣，第一次拿到是 0。 */
  readonly tokens: number;
}

const has = (save: CampaignSave, { hero, costume }: Item) =>
  costume ? save.costumes.owned[hero].includes(costume) : save.partners.includes(hero);

/** 把一個項目交給玩家；已經有的換成代幣。 */
function grant(save: CampaignSave, item: Item): { save: CampaignSave; pulled: Pulled } {
  const fresh = !has(save, item), tokens = fresh ? 0 : rarities[item.rarity].tokens;
  const pulled = { key: itemKey(item), rarity: item.rarity, fresh, tokens };
  if (!fresh) return { pulled, save: { ...save, gacha: { ...save.gacha, tokens: save.gacha.tokens + tokens } } };
  const { hero, costume } = item;
  if (!costume) return { pulled, save: { ...save, partners: [...save.partners, hero] } };
  const { owned } = save.costumes;
  return { pulled, save: { ...save, costumes: { ...save.costumes, owned: { ...owned, [hero]: [...owned[hero], costume] } } } };
}

/** 連抽 times 次，回傳抽完的存檔。同一輪裡第二次抽到的也算重複。 */
export function pull(save: CampaignSave, pool: Pool, times: number, random: Random): { save: CampaignSave; results: Pulled[] } {
  let next = save, counters = countersOf(save, pool);
  const results: Pulled[] = [];
  for (let i = 0; i < times; i++) {
    const rolled = roll(pool, counters, random), given = grant(next, rolled.item);
    counters = rolled.counters;
    next = given.save;
    results.push(given.pulled);
  }
  const key = keys(pool);
  return { results, save: { ...next, gacha: { ...next.gacha, pity: { ...next.gacha.pity, [key.top]: counters.top, [key.high]: counters.high } } } };
}

/** 依既有戰績該補發多少召喚券。只計算，不改存檔。 */
export function backpay(save: Pick<CampaignSave, BossId>): { total: number; bosses: { boss: BossId; tickets: number }[] } {
  const { first, perWin, winCap, flawless, quick, quickWaves } = backpayRates;
  const bosses = bossIds.flatMap(boss => {
    const record = save[boss];
    if (!record.wins) return [];
    const tickets = first + perWin * Math.min(record.wins, winCap) + (record.flawless ? flawless : 0) +
      (record.fastest !== null && record.fastest <= quickWaves ? quick : 0);
    return [{ boss, tickets }];
  });
  return { total: bosses.reduce((sum, one) => sum + one.tickets, 0), bosses };
}
