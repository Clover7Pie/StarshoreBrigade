import { describe, expect, it } from 'vitest';
import { cascade, deal, resolveMove, validPair } from '../../src/hunt/rules';

describe('公會討伐和試劍共用的出招規則', () => {
  it('旅劍配同色，赤潮配相鄰，月華隔一張。第二對只保留同色及引雷', () => {
    const row = [0, 1, 2, 3, 0];
    expect(validPair(row, 0, 0)).toBe(false);
    expect(validPair(row, -1, 0, false, 'crab')).toBe(false);
    expect(validPair(row, 0, 4)).toBe(true);
    expect(validPair(row, 0, 1)).toBe(false);
    expect(validPair(row, 1, 0, false, 'crab')).toBe(true);
    expect(validPair(row, 1, 3, false, 'crab')).toBe(false);
    expect(validPair(row, 1, 3, false, 'dragon')).toBe(true);
    expect(validPair(row, 0, 1, true, 'crab')).toBe(false);
    expect(validPair(row, 1, 3, true, 'dragon')).toBe(false);
    expect(validPair(row, 2, 4, true)).toBe(true);
  });

  it('只消新接縫。兩處接起來算同一連，重疊的牌不重複消', () => {
    expect(cascade([1, 1, 2, 0, 0, 3, 3], 3, 4)).toEqual([[3, 4]]);
    expect(cascade([1, 0, 1, 2, 0, 2], 1, 4)).toEqual([[1, 4], [0, 2, 3, 5]]);
    expect(cascade([1, 0, 1, 0, 1], 1, 3)).toEqual([[1, 3], [0, 2, 4]]);
  });

  it('一般發牌只含四種屬性。終階屬性可以連消，技能首刀只打 1 點', () => {
    expect(deal(256).every(color => color >= 0 && color < 4)).toBe(true);
    const row = [4, 4, 0, 4];
    const move = resolveMove(row, cascade(row, 2), true, 3);
    expect(move.hits.map(h => h.points)).toEqual([1, 12]);
    expect(move.hits[1].damage).toEqual([0, 0, 0, 0, 12]);
  });

  it.each([[3, 10, 3, 18], [4, 5, 5, 30], [11, 13, 5, 33]])(
    '第 21 版示範牌索引 %i、%i 可打 %i 連、%i 點，不含追擊',
    (a, b, count, power) => {
      const row = [0, 3, 1, 2, 0, 3, 2, 1, 3, 0, 2, 0, 3, 3, 3, 2, 2, 0, 3, 2];
      const move = resolveMove(row, cascade(row, a, b));
      expect(move.hits).toHaveLength(count);
      expect(move.power).toBe(power);
    });
});
