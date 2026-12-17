import { expect, it } from 'vitest';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { restoreProgress } from '../../src/hunt/progress';
import { beginEncounter, type BossBattle } from '../../src/hunt/encounter';
import { commissions } from '../../src/hunt/commissions';
import { waveDamage } from '../../src/hunt/damage';
import { bosses } from '../../src/hunt/roster';

const row = [0, 1, 2, 0, 0, 1, 1, 2, 2, 2, 3, 1];
const field = { rivalCount: 146 };
const player = { hero: 'homura' as const, health: 6, defense: 6, left: 1, enraged: false,
  weapon: 'basic' as const, surge: false, damageWave: waveDamage(bosses.crab) };

it('本機進度與舊存檔逐席還原四種作戰風格，縮隊席位仍保留設定', () => {
  const data = restoreProgress({ team: 2, cpuStyles: ['support', 'assault', 'invalid', 'guard'] }, ['crab']);
  expect(data.cpuStyles).toEqual(['balanced', 'assault', 'balanced', 'guard']);
  expect(data.presets[0]?.cpuStyles).toEqual(data.cpuStyles);
  expect(data.presets[0]?.cpuStyles).not.toBe(data.cpuStyles);
  expect(restoreProgress({}, ['crab']).cpuStyles).toEqual(Array(4).fill('balanced'));
});

it('強攻選傷害、防守選減傷、支援看首領目標，均衡考慮剩餘生命', () => {
  const hand = [1, 3, 0, 3, 1, 1, 1, 3, 2, 1, 1, 0, 3, 3, 1, 3];
  const battle: BossBattle = { score: (_, __, steps) => steps[0].includes(15) ? 5 : 0 };
  const ctx = beginEncounter(battle, 1, 2, [hand, hand]);
  const decide = (style: 'balanced' | 'assault' | 'guard' | 'support', health = 12) =>
    chooseCpuMove(style, battle, ctx, 0, { ...player, health }, 100, field);
  const assault = decide('assault')!, guard = decide('guard')!, support = decide('support')!;
  expect(assault).toMatchObject({ points: 19, outside: 2, tactic: 0 });
  expect(guard).toMatchObject({ points: 18, outside: 1, tactic: 0 });
  expect(support).toMatchObject({ type: 'pair', tactic: 5, outside: 8 });
  expect(decide('balanced', 2)?.outside).toBe(1);
  expect(player.damageWave.carry).toEqual([0, 0, 0, 0, 0]);
});

it('巨蟹的震碎與白龍的破月都有戰術分數，白龍更優先補第二道裂痕', () => {
  const long = [[0, 1], [2, 3], [4, 5], [6, 7]];
  const short = [[0, 1], [2, 3], [4, 5]];
  const crab = commissions.get('crab')!.battle;
  const dragon = commissions.get('dragon')!.battle;
  const c = beginEncounter(crab, 2, 1, [row, row]);
  const d = beginEncounter(dragon, 2, 1, [row, row]);
  expect(crab.score?.(c, 0, short, field)).toBe(0);
  expect(crab.score?.(c, 0, long, field)).toBeGreaterThan(0);
  expect(crab.score?.(c, 0, long, { rivalCount: 0 })).toBe(0);
  const crabHand = [1, 3, 0, 3, 1, 2, 1, 2, 2, 2, 0, 2, 1, 3, 3, 3, 1, 2];
  const crabFight = beginEncounter(crab, 2, 1, [crabHand, crabHand]);
  expect(chooseCpuMove('assault', crab, crabFight, 0, player, 100, field))
    .toMatchObject({ points: 29, depth: 3, tactic: 0 });
  expect(chooseCpuMove('support', crab, crabFight, 0, player, 100, field))
    .toMatchObject({ points: 22, depth: 4, tactic: 3 });
  const first = dragon.score?.(d, 0, long, field) ?? 0;
  d.flags.cracks = 2;
  expect(dragon.score?.(d, 0, long, field)).toBeGreaterThan(first);
  expect(dragon.score?.(d, 1, long, field)).toBe(0);
  expect(dragon.followScore?.(d, 0)).toBeGreaterThan(first);
  const follow = chooseCpuMove('support', dragon, d, 0, { ...player, defense: row.length }, 100,
    field, { removed: [0, 0] });
  expect(follow).toMatchObject({ type: 'follow' });
});

it('四風格遵守凍牌、引雷、配劍和沒有合法目標的限制', () => {
  const battle: BossBattle = {
    setup(ctx) {
      ctx.rows[0][0].mark = { icon: '❄', label: '冰封', locked: true };
    },
  };
  const ctx = beginEncounter(battle, 1, 1, [[2, 1, 1, 3], [0, 1, 2, 3]]);
  for (const style of ['balanced', 'assault', 'guard', 'support'] as const) {
    expect(chooseCpuMove(style, battle, ctx, 0, { ...player, surge: true }, 100, field))
      .toMatchObject({ type: 'pair', steps: [[1, 2]] });
    expect(chooseCpuMove(style, battle, ctx, 1, player, 100, field)).toBeUndefined();
    expect(chooseCpuMove(style, battle, ctx, 1, { ...player, weapon: 'crab' }, 100, field))
      .toMatchObject({ type: 'pair', steps: [[0, 1]] });
  }
});
