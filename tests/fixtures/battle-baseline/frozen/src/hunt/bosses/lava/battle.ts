import type { BossBattle, HandCard } from '../../encounter';

const bomb = { icon: '💣', label: '爆裂印記，收招每顆扣 1 血，每排最多 2 血' };
const marked = (card: HandCard) => card.mark?.icon === bomb.icon;
const bombCount = (cards: readonly HandCard[]) => cards.filter(marked).length;
const danger = (cards: readonly HandCard[]) => Math.min(2, bombCount(cards));

export const lavaBattle: BossBattle = {
  setup({ form, rows }, roll) {
    for (const row of rows) {
      const unmarked = row.slice();
      const count = Math.min(form + 1, row.length);
      for (let i = 0; i < count; i++) {
        const chosen = Math.floor(roll() * unmarked.length);
        const [card] = unmarked.splice(chosen, 1);
        card.mark = { ...bomb };
      }
    }
  },
  danger,
  score({ rows }, seat, steps) {
    const row = rows[seat];
    const removed = new Set(steps.flat());
    const left = row.filter((_, index) => !removed.has(index));
    const disarmed = bombCount(row) - bombCount(left);
    return 2 * (danger(row) - danger(left)) + disarmed / 2;
  },
  lane({ rows }, seat) {
    const row = rows[seat], count = bombCount(row);
    return count ? '炸彈 ' + count + ' 顆・收招另扣 ' + danger(row) + ' 血' : '爆裂印記已清除';
  },
  hint: () => '消除💣爆裂印記可拆彈。每顆殘留另扣 1 血，每排最多扣 2 血。',
  finish: ({ rows }) => ({ losses: rows.map(danger) }),
};
