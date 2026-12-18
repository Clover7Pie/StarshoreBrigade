import type { BossBattle } from '../../encounter';

const armorRate = [10, 20, 30, 40];

export const stoneBattle: BossBattle = {
  bonus({ form, pairs }, seat, kind) {
    const percent = armorRate[form];
    if (kind === 'first' && pairs[seat] === 0) return { percent: -percent };
    if (pairs[seat] === 1 && (kind === 'second' || kind === 'follow')) return { percent };
    return {};
  },
  score({ form, rows, pairs }, seat, steps) {
    if (pairs[seat]) return 0;
    // 把首對消牌後的最長同色牌段當作下一刀的機會，和立即追擊比較。
    const removed = new Set(steps.flat());
    let longest = 0, run = 0, color = -1;
    for (const [i, card] of rows[seat].entries()) {
      if (removed.has(i)) continue;
      run = card.color === color ? run + 1 : 1;
      color = card.color;
      longest = Math.max(longest, run);
    }
    const second = longest >= 4 ? 2 * longest - 2 : longest >= 2 ? 2 : 0;
    const follow = rows[seat].length - removed.size <= 6 ? removed.size : 0;
    // 同一刀從減傷的首對留到增傷的次對，倍率差是兩倍岩甲幅度。
    return Math.max(0, second - follow) * (2 * armorRate[form]) / 100;
  },
  stageState: ({ pairs }) => pairs.some(count => count > 0) ? 'armor-broken' : 'armored',
  lane({ form, pairs }, seat) {
    const percent = armorRate[form];
    return pairs[seat] === 0 ? '岩甲完整・首對 −' + percent + '%' :
      pairs[seat] === 1 ? '岩甲已破・次對／追擊 ＋' + percent + '%' : '岩甲已破・本波配對已用完';
  },
  hint: () => '每排第一對先破甲，第二對或追擊增加威力。下一波各排的岩甲會復原。',
};
