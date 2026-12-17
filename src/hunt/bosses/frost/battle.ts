import type { BossBattle, HandCard } from '../../encounter';

function countLocked(cards: readonly HandCard[]) {
  return cards.filter(card => card.mark?.locked).length;
}

export const frostBattle: BossBattle = {
  setup({ form, rows }, roll) {
    for (const row of rows) {
      const candidates = row.slice();
      for (let remaining = Math.min(form + 1, candidates.length); remaining > 0; remaining--) {
        const [card] = candidates.splice(Math.floor(roll() * candidates.length), 1);
        card.mark = { icon: '🔒', label: '冰封', locked: true };
      }
    }
  },
  score({ rows }, seat, steps) {
    const freed = steps.slice(1).flat().map(index => rows[seat][index]);
    return countLocked(freed) * 4;
  },
  lane({ rows }, seat) {
    const remaining = countLocked(rows[seat]);
    return remaining ? '冰封 ' + remaining + ' 張' : '';
  },
};
