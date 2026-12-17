import { bonusAt, type BossBattle } from '../../encounter';

export const crabBattle: BossBattle = {
  score({ rows }, _, steps, field) {
    const strength = Math.max(0, steps.length - 3);
    if (!field) return strength;
    const count = Math.min(field.rivalCount, strength * 10);
    const drop = bonusAt(field.rivalCount, rows.length) - bonusAt(field.rivalCount - count, rows.length);
    return count / 10 + drop;
  },
  hit(_, { depth, cut, follow }) {
    if (!cut && !follow && depth >= 4) return { scatter: 10 };
  },
};
