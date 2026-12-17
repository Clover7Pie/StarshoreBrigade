import { describe, expect, it } from 'vitest';
import { cascade, validPair } from '../../src/hunt/rules';

describe('十劍起手', () => {
  it('並斬、穿月、破砂按整排牌序算距離，鏡花從兩端數相同張數', () => {
    // 在第九張與第十張之間換行。
    const row = [0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1];
    for (const [id, end] of [['crab', 9], ['dragon', 10], ['sand', 11]] as const) {
      for (const b of [9, 10, 11]) {
        expect(validPair(row, 8, b, false, id)).toBe(b === end);
        expect(validPair(row, b, 8, false, id)).toBe(b === end);
      }
    }
    expect(validPair(row, 0, 17, false, 'frost')).toBe(true);
    expect(validPair(row, 9, 8, false, 'frost')).toBe(true);
    expect(validPair(row, 8, 10, false, 'frost')).toBe(false);
    const odd = [4, 0, 1, 2, 3];
    expect(validPair(odd, 4, 0, false, 'frost')).toBe(true);
    expect(validPair(odd, 2, 2, false, 'frost')).toBe(false);
    expect(validPair(odd, 1, 3, false, 'frost')).toBe(true);
  });

  it.each([
    ['lava', 0, 3], ['forest', 1, 3], ['thunder', 0, 2],
    ['silk', 2, 3], ['stone', 1, 2], ['eclipse', 0, 1],
  ] as const)('%s 只在首對接受指定兩色，次序和距離不限', (blade, first, second) => {
    const row = [0, 1, 2, 3, 4];
    for (let a = 0; a < row.length; a++) {
      for (let b = a + 1; b < row.length; b++) {
        const allowed = a === first && b === second;
        expect(validPair(row, a, b, false, blade)).toBe(allowed);
        expect(validPair(row, b, a, false, blade)).toBe(allowed);
      }
    }
    expect(validPair([first, 4, 4, 4, second], 0, 4, false, blade)).toBe(true);
  });

  it('所有劍保留同色，第二次只剩千鳥引雷能配異色，合攏不沿用劍技', () => {
    for (const blade of ['basic','crab','dragon','lava','frost','forest','thunder','sand','silk','stone','eclipse'] as const) {
      const row = [0, 3, 2, 4, 4, 0];
      expect(validPair(row, 0, 5, false, blade)).toBe(true);
      expect(validPair(row, 3, 4, false, blade)).toBe(true);
      expect(validPair(row, 0, 1, true, blade)).toBe(false);
      expect(validPair(row, 0, 2, true, blade)).toBe(true);
    }
    expect(cascade([0, 0, 3, 3], 1, 2)).toEqual([[1,2]]);
    expect(cascade([0, 0, 3, 0], 1, 2)).toEqual([[1,2], [0,3]]);
  });
});
