import { type BattleSetup, type BattleState, describeMechanic } from '../core';
import { bossHealth, elements } from './facts';

/** 合力機制的一格：某一席完成了沒，或某一色消了幾張。 */
export type Part = { readonly kind: 'seat'; readonly seat: number; readonly done: boolean } | { readonly kind: 'card'; readonly color: number; readonly have: number; readonly goal: number };
/** 要全隊一起完成的事，橫條照這個畫，不管是哪一隻首領。 */
export interface Teamwork {
  /** ui 圖示的名稱。 */
  readonly icon: string;
  /** 還差什麼；完成後是結果。一句話，10 字左右。 */
  readonly text: string;
  readonly done: boolean;
  readonly parts: readonly Part[];
}

/**
 * 每一隻有合力機制的首領怎麼整理成橫條。沒列的首領沒有橫條，要加就在這裡加一條，畫面不用改。
 * `describeMechanic` 說得出來的一律用它；白龍的 `stage`、`lanes` 都是空的，誰打中月亮只有戰況的 `moonHits` 知道。
 */
const readers: Partial<Record<BattleSetup['boss'], (state: BattleState) => Teamwork | null>> = {
  // 咆哮的那一波，兩個人各打 4 連或追擊才能破月。一個人出戰時一次就破。
  dragon({ attack, moonHits, brokenBy, rows }) {
    if (attack.id !== 'moon') return null;
    const done = brokenBy !== '', short = Math.min(2, rows.length) - moonHits.length;
    return { icon: 'moon', done, text: done ? '破月成功！' : `${rows.length < 2 ? '' : short > 1 ? '要兩人' : '再一人'}打 4 連或追擊`,
      parts: rows.map((_, seat) => ({ kind: 'seat', seat, done: moonHits.includes(seat) })) };
  },
  // 全隊合起來消齊指定的顏色，不分是誰消的。張數寫在說明文字裡，例如「冰 1/2」。
  thunder(state) {
    const { stage, hint } = describeMechanic('thunder', state), done = stage === 'grounded';
    const parts = [...hint.matchAll(/(\S) (\d+)\/(\d+)/g)].map(([, label, have, goal]): Part =>
      ({ kind: 'card', color: elements.findIndex(name => name === label), have: Number(have), goal: Number(goal) }));
    return parts.length ? { icon: 'thunder', done, text: done ? '天鵬墜落！' : '消齊就墜落', parts } : null;
  },
};
export const teamwork = (boss: BattleSetup['boss'], state: BattleState): Teamwork | null => readers[boss]?.(state) ?? null;

/** 首領血量已經低於第四階門檻、但這一波還不是第四階的招：現在打倒就不用打第四階。 */
export const canSkipFinal = ({ boss, seats }: BattleSetup, state: BattleState): boolean =>
  state.phase === 'play' && state.boss > 0 && state.attack.form < 3 && state.boss <= bossHealth(boss, seats.length).gates[2]!;
