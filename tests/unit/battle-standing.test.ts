import { describe, expect, test } from 'vitest';
import { createBattle, type BattleSetup } from '../../src/game/core';
import { bossHealth, nextMove, standing } from '../../src/game/battle/facts';
import { heroIds } from '../../src/hunt/heroes';
import { passiveIds } from '../../src/hunt/passives';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { swords } from '../../src/hunt/rules';

// 戰鬥畫面自己問的「就這樣收招會怎樣」，要和核心的預覽、實際結算一致。
const pick = <T>(list: readonly T[], n: number) => list[n % list.length]!;
const setupFor = (boss: BossId, crew: number, seed: number): BattleSetup => ({
  boss, seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({
    hero: pick(heroIds, seed + i), weapon: pick(Object.keys(swords), seed * 3 + i), passive: pick([null, ...passiveIds], seed * 5 + i * 7), cpu: false,
  })),
});

/** 每席輪流配對、收招，打幾波。 */
function play(setup: BattleSetup, waves: number, check: (kind: 'pair' | 'end', got: ReturnType<typeof standing>, want: { loss: number; outside: number; safe: boolean; markLoss: number }) => void) {
  const battle = createBattle(setup), crew = setup.seats.length;
  for (let guard = 0; guard < 4000; guard++) {
    const state = battle.state();
    if (state.phase === 'end') {
      if (state.wave >= waves || !battle.command({ kind: 'next' }).accepted) return;
      continue;
    }
    let acted = false;
    for (let seat = 0; seat < crew && !acted; seat++) {
      const { hand } = battle.state().rows[seat]!;
      const pairs = hand.flatMap((_, a) => hand.flatMap((_, b) => b > a && !battle.refusal({ kind: 'pair', seat, indices: [a, b] }) ? [[a, b] as const] : []));
      if (pairs.length) {
        const [a, b] = pick(pairs, guard * 7 + seat), plan = battle.previewPair(seat, a, b)!;
        acted = battle.command({ kind: 'pair', seat, indices: [a, b] }).accepted;
        check('pair', standing(setup, battle.state(), seat), plan);
      } else for (const kind of ['finish', 'settle'] as const) {
        if (acted || battle.refusal({ kind, seat })) continue;
        const now = standing(setup, battle.state(), seat);
        acted = battle.command({ kind, seat }).accepted;
        const after = battle.state().rows[seat]!;
        // 只有自己一席、沒有追擊再消牌時，收招前寫的扣血就是最後扣的血。
        if (crew === 1 && setup.boss === 'crab' && battle.state().boss && after.hand.length === hand.length) {
          while (battle.state().phase !== 'end') battle.advance();
          check('end', now, { ...now, loss: battle.state().rows[seat]!.loss });
        }
      }
    }
    if (!acted) battle.advance();
  }
  throw Error('打太久了');
}

describe('現在收招會扣多少', () => {
  test.each(bossIds)('配完一對後的扣血、差幾張、守住與否，和核心預覽相同：%s', boss => {
    let pairs = 0;
    for (const crew of [1, 3]) for (let seed = 1; seed <= 4; seed++) play(setupFor(boss, crew, seed), 4, (kind, got, want) => {
      if (kind !== 'pair') return;
      pairs++;
      expect(got).toEqual({ safe: want.safe, outside: want.outside, loss: want.loss, markLoss: want.markLoss });
    });
    expect(pairs).toBeGreaterThan(20);
  });
  test('單人打巨蟹，收招前寫的扣血就是實際扣的血', () => {
    let hurt = 0;
    for (let seed = 1; seed <= 24; seed++) play(setupFor('crab', 1, seed), 4, (kind, got, want) => {
      if (kind !== 'end') return;
      expect(got.loss + got.markLoss).toBe(want.loss);
      if (want.loss) hurt++;
    });
    expect(hurt).toBeGreaterThan(5);
  });
});

test('首領下一招的張數和核心相同，血量門檻由高到低', () => {
  for (const boss of bossIds) for (const crew of [1, 4]) {
    const battle = createBattle(setupFor(boss, crew, 3)), state = battle.state();
    expect(state.next.size - nextMove(boss, state, crew).bonus).toBe(18 + 2 * state.next.form);
    const { full, gates } = bossHealth(boss, crew);
    expect(full).toBe(state.boss);
    expect([full, ...gates, 0]).toEqual([full, ...gates, 0].sort((a, b) => b - a));
  }
});
