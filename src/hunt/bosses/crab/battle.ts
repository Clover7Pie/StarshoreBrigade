import type { BossBattle } from '../../encounter';

export const crabBattle: BossBattle = {
  hit(_, { depth, cut, follow }) {
    if (!cut && !follow && depth >= 4) return { scatter: 10 };
  },
};
