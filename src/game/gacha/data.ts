// 抽卡的全部數值與卡池。機率、保底、代幣都是暫定值，開放前由使用者決定。
// 新增卡池：在 pools 加一筆。新增造型：素材放進 characters/ 和 portraits/，立繪加 portrait/people，再寫一個項目。
import type { Hero } from '../../hunt/heroes';

export type Rarity = 3 | 4 | 5;

/** 每個星等的基本出現率（加起來是 1），和重複獲得時換成的代幣。 */
export const rarities: Readonly<Record<Rarity, { readonly rate: number; readonly tokens: number }>> = {
  5: { rate: .03, tokens: 50 },
  4: { rate: .17, tokens: 10 },
  3: { rate: .80, tokens: 2 },
};

/** 保底：連續 top－1 次沒出 5 星，第 top 次必出；連續 high－1 次沒出 4 星以上，第 high 次必出。每個卡池分開算。 */
export const pity = { top: 60, high: 10 } as const;

export interface Item {
  readonly hero: Hero;
  /** 有寫是造型，代號是 `src/assets/characters/<角色>-<造型>` 的後半；沒寫是角色本人。 */
  readonly costume?: string;
  readonly rarity: Rarity;
  /** 現身時說的話。 */
  readonly line: string;
}

export interface Pool {
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  readonly items: readonly Item[];
}

const yozuki = { hero: 'yozuki', line: '……叫我？只幫一下。' } as const;
const night = { hero: 'chidori', costume: 'night', line: '夜裡的信，也交給我送！' } as const;
const homura = { hero: 'homura', line: '哈哈哈！打鐵的來啦！' } as const;
const yukino = { hero: 'yukino', line: '守護騎士雪乃，前來報到！' } as const;
const chidori = { hero: 'chidori', line: '千鳥到！包裹和首領都交給我！' } as const;

export const pools: readonly Pool[] = [
  {
    id: 'harbor', name: '星岸召喚', blurb: '夥伴與造型都會出現',
    items: [{ ...yozuki, rarity: 5 }, { ...night, rarity: 5 }, { ...homura, rarity: 4 }, { ...yukino, rarity: 4 }, { ...chidori, rarity: 3 }],
  },
  {
    id: 'night', name: '夜間信使', blurb: '5 星只出夜間信使服',
    items: [{ ...night, rarity: 5 }, { ...homura, rarity: 4 }, { ...yukino, rarity: 4 }, { ...chidori, rarity: 3 }],
  },
];

/**
 * 開放時依過去戰績補發的召喚券。現在只計算、不發放，存檔也還沒有放召喚券的欄位。
 * 每隻首領分開算：打贏過給 first，每勝一場再給 perWin（最多算 winCap 場）；
 * 有過無傷給 flawless；最快波數在 quickWaves 以內給 quick。
 */
export const backpayRates = { first: 5, perWin: 1, winCap: 20, flawless: 3, quick: 2, quickWaves: 6 } as const;
