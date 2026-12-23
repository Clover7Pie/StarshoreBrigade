import type { BossBattle, HandCard } from '../../encounter';

const seed = { icon: '🌱', label: '寄生種子，消除後讓巨鹿回復 2 血' };
const seeded = (card: HandCard) => card.mark?.icon === seed.icon;
const seedCount = (cards: readonly HandCard[]) => cards.filter(seeded).length;
const markKey = (seat: number) => 'wilted' + seat;

export const forestBattle: BossBattle = {
  setup({ form, rows }, roll) {
    for (const row of rows) {
      const candidates = row.slice();
      const count = Math.min(form + 1, candidates.length);
      for (let i = 0; i < count; i++) {
        const [card] = candidates.splice(Math.floor(roll() * candidates.length), 1);
        card.mark = { ...seed };
      }
    }
  },
  hit(_, { cards }) {
    return { heal: 2 * seedCount(cards) };
  },
  score({ rows }, seat, steps) {
    return -3 * steps.flat().filter(index => seeded(rows[seat][index])).length;
  },
  lane({ rows, flags }, seat) {
    const sown = seedCount(rows[seat]);
    if (sown) return '寄生種子 ' + sown + ' 顆・消除每顆回復 2 血';
    const wilted = flags[markKey(seat)];
    return wilted ? wilted + ' 顆種子自然枯萎' : '牌列無種子';
  },
  hint: () => '寄生種子留至收招會自然枯萎。消除每顆讓巨鹿回復 2 血，擊倒後不回復。',
  finish({ rows, flags }) {
    rows.forEach((row, seat) => {
      const remaining = row.filter(seeded);
      if (remaining.length) flags[markKey(seat)] = remaining.length;
      for (const card of remaining) delete card.mark;
    });
    return {};
  },
};
