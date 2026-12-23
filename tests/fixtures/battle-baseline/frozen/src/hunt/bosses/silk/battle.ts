import type { BossBattle } from '../../encounter';
import { bindWeb } from '../../web-links';

export const silkBattle: BossBattle = {
  setup(ctx, roll) {
    const order: number[] = [];
    const seats = ctx.rows.map((_, seat) => seat);
    while (seats.length) {
      const [seat] = seats.splice(Math.floor(roll() * seats.length), 1);
      order.push(seat);
    }
    const free = ctx.rows.map(row => row.map((_, index) => index));
    for (let i = 0; i <= ctx.form; i++) {
      const a = order[i % order.length], b = order[(i + 1) % order.length];
      const [left] = free[a].splice(Math.floor(roll() * free[a].length), 1);
      const [right] = free[b].splice(Math.floor(roll() * free[b].length), 1);
      bindWeb(ctx, i + 1, [a, left], [b, right]);
    }
  },
  score(ctx, seat, steps) {
    // 一個人打時蛛絲兩端都在自己這排：另一端沒有同時被消掉，才算帶動連消。
    const gone = new Set(steps.flat());
    const links = new Set(ctx.rows.length === 1
      ? ctx.rows[0].flatMap((card, index) => gone.has(index) ? [] : [card.mark?.link])
      : ctx.rows.flatMap((row, other) => other === seat ? [] : row.map(card => card.mark?.link)));
    return steps.flat().reduce((score, index) => {
      const link = ctx.rows[seat][index].mark?.link;
      return score + (link != null && links.has(link) ? 2 : 0);
    }, 0);
  },
  hint(ctx) {
    const alone = ctx.rows.length === 1;
    return ctx.pending.length ? '蛛絲待連動 '+ctx.pending.length+' 張'+(alone ? '' : '・等對應隊友完成操作') :
      alone ? '消掉有編號的牌，同號蛛絲帶動另一端連消' : '消掉有編號的牌，同號蛛絲帶動隊友連消';
  },
};
