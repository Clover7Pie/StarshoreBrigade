import type { BossBattle, Encounter } from '../../encounter';
import { elements } from '../../roster';
import { thunderComboPerSeat } from '../../balance';

const colorCounts = [2, 3, 3, 4];
const requiredCounts = [1, 1, 2, 2];

function targets(ctx: Encounter) {
  const goal = requiredCounts[ctx.form];
  return elements.flatMap((label, color) => {
    if (!(ctx.flags.resonanceMask & (1 << color))) return [];
    return [{ color, label, collected: ctx.counts[color], goal }];
  });
}

export const thunderBattle: BossBattle = {
  setup(ctx, roll) {
    const pool = [0, 1, 2, 3];
    let mask = 0;
    for (let i = 0; i < colorCounts[ctx.form]; i++) {
      const [color] = pool.splice(Math.floor(roll() * pool.length), 1);
      mask |= 1 << color;
    }
    ctx.flags.resonanceMask = mask;
    ctx.flags.grounded = 0;
  },
  hit(ctx) {
    if (!ctx.flags.grounded && targets(ctx).every(goal => goal.collected >= goal.goal)) {
      ctx.flags.grounded = 1;
    }
  },
  score(ctx, seat, steps) {
    if (ctx.flags.grounded) return 0;
    const removed = [0, 0, 0, 0, 0];
    for (const step of steps) for (const index of step) removed[ctx.rows[seat][index].color]++;
    const remaining = targets(ctx).map(goal => ({
      missing: Math.max(0, goal.goal - goal.collected), removed: removed[goal.color],
    }));
    const collected = remaining.reduce((total, goal) => total + Math.min(goal.missing, goal.removed), 0);
    return 3 * collected + (remaining.every(goal => goal.removed >= goal.missing) ? 12 : 0);
  },
  stageState: ctx => ctx.flags.grounded ? 'grounded' : 'airborne',
  hint(ctx) {
    const counts = targets(ctx).map(({ label, collected, goal }) =>
      label + ' ' + Math.min(collected, goal) + '/' + goal).join('　');
    return (ctx.flags.grounded ? '天鵬墜落・收招合擊　' : '雷電共鳴　') + counts;
  },
  finish: ctx => ({ teamHit: ctx.flags.grounded ? ctx.rows.length * thunderComboPerSeat : 0 }),
};
