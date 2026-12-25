import { type BattleSetup, type BattleState, describeMechanic } from '../core';
import type { Part, Teamwork } from '../bosses/battle';
import { bossHealth, elements } from './facts';

export type { Part, Teamwork };

/**
 * 白龍和天鵬的橫條。其他首領要橫條，寫在自己資料夾 `battle.ts` 的 `mechanic.progress`；兩邊都有時用資料夾的。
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
