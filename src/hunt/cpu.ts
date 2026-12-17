import { type CpuStyle } from './cpu-styles';
import { elementHit, elementMove, type WaveDamage } from './damage';
import { attackDamage, handColors, legalPairs, type BossBattle, type Encounter, type TacticField } from './encounter';
import { followUp, handMove, outsideDamage, type Hero } from './heroes';
import { type Weapon } from './rules';

type CpuSeat = {
  hero: Hero;
  health: number;
  defense: number;
  left: number;
  surge: boolean;
  weapon: Weapon;
  enraged: boolean;
  damageWave: WaveDamage;
  percent?: number;
  passive?: string | null;
  shellUsed?: boolean;
};

type Merit = { points: number; outside: number; tactic: number; removed: number; depth: number };
type Move = Merit & ({ type: 'pair'; steps: number[][] } | { type: 'follow' });
type Pursuit = { removed: readonly number[]; fixed?: number };

function score(style: CpuStyle, move: Move, life: number, hp: number, lastMove: boolean) {
  if (move.points >= life) return 100_000 + move.points;
  const { points, outside, tactic, removed, depth } = move;
  const fatal = lastMove && outside >= hp ? 1 : 0;
  const pursue = move.type === 'follow' ? 1 : 0;
  switch (style) {
    case 'assault': return 2 * points + depth + 2 * tactic;
    case 'guard': return 4 * removed + .25 * points - 8 * outside - 200 * fatal + 2 * tactic;
    case 'support': return 24 * tactic + points + 2 * removed - 3 * outside - 150 * fatal + pursue;
    default: return 10 * depth + removed + .18 * points - outside - 150 * fatal + 2 * tactic + 80 * pursue;
  }
}

// 只試算合法的出招，使用各排實際劍技和分色傷害，且不消耗隨機數或傷害餘額。
export function chooseCpuMove(style: CpuStyle, battle: BossBattle, ctx: Encounter, seat: number,
    player: CpuSeat, life: number, field: TacticField, pursuit?: Pursuit) {
  const row = handColors(ctx, seat);
  const outside = outsideDamage({ ...player, row });
  const canAttack = player.left > 0;
  const moves: Move[] = [];
  if (canAttack) {
    const damage = attackDamage(battle, ctx, seat, player.left === 2 ? 'first' : 'second', player.damageWave);
    for (const steps of legalPairs(ctx, seat, player.surge, player.weapon)) {
      const move = elementMove({ ...damage, carry: damage.carry.slice() },
        handMove(player.hero, row, steps, false, 0, player.enraged), { percent: player.percent });
      moves.push({
        type: 'pair', steps, points: move.power, depth: steps.length, removed: move.count,
        outside: Math.max(0, outside - move.count), tactic: battle.score?.(ctx, seat, steps, field) ?? 0,
      });
    }
  }
  if (pursuit) {
    const raw = followUp(player.hero, pursuit.removed, player.enraged);
    const damage = attackDamage(battle, ctx, seat, 'follow', player.damageWave);
    const hit = elementHit({ ...damage, carry: damage.carry.slice() }, raw,
      { fixed: pursuit.fixed, percent: player.percent });
    moves.push({ type: 'follow', points: hit.points, depth: 0, removed: 0,
      outside, tactic: battle.followScore?.(ctx, seat, field) ?? 0 });
  }
  let best: Move | undefined, bestScore = -Infinity;
  for (const move of moves) {
    const merit = score(style, move, life, player.health, player.left === 1);
    if (merit <= bestScore) continue;
    bestScore = merit;
    best = move;
  }
  return best;
}
