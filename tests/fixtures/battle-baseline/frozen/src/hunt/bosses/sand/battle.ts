import type { BossBattle, HandCard } from '../../encounter';

const zoneSizes = [4, 6, 8, 10];
const left = '←', right = '→';
const isSand = (card: HandCard) => card.mark?.icon === left || card.mark?.icon === right;

// 標記跟隨原牌。只移動仍在區域內的牌，區域外的牌不換位。
function shiftSand(row: readonly HandCard[]) {
  const zone = row.filter(isSand);
  if (zone.length < 2) return row.slice();
  if (zone[0].mark?.icon === left) zone.push(zone.shift()!);
  else zone.unshift(zone.pop()!);
  let index = 0;
  return row.map(card => isSand(card) ? zone[index++] : card);
}

export const sandBattle: BossBattle = {
  setup({ form, rows }, roll) {
    for (const row of rows) {
      const size = Math.min(row.length, zoneSizes[form]);
      const start = Math.floor(roll() * (row.length - size + 1));
      const icon = roll() < .5 ? left : right;
      const label = '流沙區，首對連消完向' + (icon === left ? '左' : '右') + '循環一格';
      for (const card of row.slice(start, start + size)) card.mark = { icon, label };
    }
  },
  afterPair(ctx, seat) {
    if (ctx.pairs[seat] !== 1) return;
    const shifted = shiftSand(ctx.rows[seat]);
    const survivors = shifted.filter(isSand).length;
    ctx.flags['sandShifted' + seat] = survivors > 1 ? survivors : 0;
    for (const card of shifted) if (isSand(card)) delete card.mark;
    ctx.rows[seat] = shifted;
  },
  score({ rows, pairs }, seat, steps) {
    if (pairs[seat]) return 0;
    const removed = new Set(steps.flat());
    if (removed.size + 2 > rows[seat].length) return 0;
    const row = shiftSand(rows[seat].filter((_, index) => !removed.has(index)));
    // 預先看移位後的短接縫。相鄰同色能起手，巢狀同色還能接成下一連。
    return row.reduce((score, card, i) => {
      if (card.color !== row[i + 1]?.color) return score;
      return Math.max(score, row[i - 1] && row[i - 1].color === row[i + 2]?.color ? 4 : 1);
    }, 0);
  },
  lane({ rows, pairs, flags }, seat) {
    if (pairs[seat]) {
      const shifted = flags['sandShifted' + seat];
      return shifted ? '流沙已移動 ' + shifted + ' 張' : '流沙已散';
    }
    const start = rows[seat].findIndex(isSand);
    if (start < 0) return '流沙區已清空';
    const count = rows[seat].filter(isSand).length;
    return '流沙 ' + rows[seat][start].mark!.icon + ' 第 ' + (start + 1) + '–' + (start + count) + ' 張';
  },
  hint: () => '第一對連消完，箭頭標記的剩牌沿同一方向循環一格。請依新牌序續配或收招追擊。',
};
