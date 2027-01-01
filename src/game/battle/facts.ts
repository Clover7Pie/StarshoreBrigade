import { commissions } from '../../hunt/commissions';
import { formHP, spellAt } from '../../hunt/encounter';
import { heroes, outside, outsideDamage } from '../../hunt/heroes';
import { bosses, type BossId, elements } from '../../hunt/roster';
import { type BattleSetup, type BattleState, chasing, roarOf } from '../core';

// 核心的查詢還沒回答的三件事，集中在這裡直接呼叫規則本身的函式（和核心結算用的是同一份），介面其他地方不碰規則。
// 核心補上對應查詢後，只要改這個檔案。

export type Standing = { safe: boolean; outside: number; loss: number; markLoss: number; /** 沒破的月亮砸下來先扣幾血。沒有就不給。 */ roar?: number };
/** 就這樣收招，一共扣幾血、各是哪裡來的。順序和結算相同：先月亮，再框外的牌，最後是留著的標記。 */
export function bill({ loss, markLoss, roar = 0 }: Pick<Standing, 'loss' | 'markLoss' | 'roar'>, health: number) {
  const moon = Math.min(roar, health), cards = Math.min(loss, health - moon), mark = Math.min(markLoss, health - moon - cards);
  return { moon, cards, mark, total: moon + cards + mark };
}
/** 就這樣收招會怎樣。算法和 `previewPair` 回報的欄位相同，只是對象是現在的手牌。 */
export function standing(setup: BattleSetup, state: BattleState, seat: number): Standing {
  const row = state.rows[seat]!, { hero, passive } = setup.seats[seat]!;
  const defender = { ...row, hero, passive, row: row.cards }, out = outside(defender);
  const loss = Math.min(row.health, outsideDamage(defender));
  const left = row.hand.map(({ mark, ...card }) => mark ? { ...card, mark } : card);
  // 首領已經倒下就不再反擊。
  if (!state.boss) return { safe: out === 0, outside: out, loss: 0, markLoss: 0 };
  const roar = Math.min(row.health, roarOf(setup.boss, state, chasing(row, out === 0) ? seat : undefined));
  return { safe: out === 0, outside: out, loss, ...roar ? { roar } : {},
    markLoss: Math.min(row.health - loss, commissions.get(setup.boss)!.battle.danger?.(left) ?? 0) };
}

/** 首領滿血與各階開始的血量。 */
export function bossHealth(boss: BossId, crew: number) {
  return { full: formHP(0, crew, boss), gates: [1, 2, 3].map(form => formHP(form, crew, boss)) };
}

/** 首領下一招。bonus 是牌陣存夠牌時每人多給的張數。 */
export function nextMove(boss: BossId, state: BattleState, crew: number) {
  const { id, form, size } = state.next;
  return { id, title: bosses[boss].moves[form]!.title, size, bonus: spellAt(boss, form, crew, state.rival).bonus };
}

/** 五種牌的代號，順序就是核心的牌色編號。 */
export const kinds = ['fire', 'ice', 'thunder', 'dark', 'fifth'] as const;
export type Kind = typeof kinds[number];
export const kindIcon = { fire: 'fire', ice: 'ice', thunder: 'thunder', dark: 'dark', fifth: 'tide' } as const satisfies Record<Kind, string>;
export const cardName = (boss: BossId, color: number) => (['火', '冰', '雷', '暗'][color] ?? bosses[boss].fifth) + '牌';
export { bosses, elements, heroes };
export const beast = (boss: BossId, form: number) => commissions.bossPortrait(boss, form);
