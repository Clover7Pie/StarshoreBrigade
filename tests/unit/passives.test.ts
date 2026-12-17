import { expect, test } from 'vitest';
import { defenseResult } from '../../src/hunt/heroes';

test('堅硬甲殼各排第一次擋下至多 2 點框外傷害，咆哮仍全額扣血', () => {
  const party = [1, 2, 3].map(extra => ({
    hero: 'chidori' as const, health: 12, row: Array(6 + extra).fill(0), defense: 6,
    passive: 'crab', shellUsed: false,
  }));
  expect(defenseResult(party, 50, 0).losses).toEqual([0, 0, 1]);
  expect(defenseResult(party, 50, 3).losses).toEqual([3, 3, 4]);
  expect(defenseResult(party.map(p => ({ ...p, shellUsed: true })), 50, 0).losses).toEqual([1, 2, 3]);
});
