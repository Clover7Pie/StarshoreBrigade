import { expect, test } from 'vitest';
import { applyHit, beginEncounter, settleEncounter, takePending, type Encounter } from '../../src/hunt/encounter';
import { bindWeb } from '../../src/hunt/web-links';

const remove = (ctx: Encounter, seat: number, ids: readonly number[], life = 30) =>
  applyHit({}, ctx, { seat, kind: 'skill', depth: 1, ids }, life);

test('四條蛛絲依原始牌身分接續，移位後仍命中原牌，波初副本重播相同結果', () => {
  const start = beginEncounter({ setup(ctx) {
    bindWeb(ctx, 1, [0, 0], [1, 1]);
    bindWeb(ctx, 2, [1, 2], [2, 1]);
    bindWeb(ctx, 3, [2, 2], [3, 1]);
    bindWeb(ctx, 4, [3, 2], [0, 3]);
  } }, 3, 1, [[2, 2, 3, 3], [0, 2, 0, 1], [1, 2, 1, 3], [3, 2, 3, 0]]);
  const run = () => {
    const ctx = structuredClone(start);
    const id = ctx.rows[0][0].id;
    remove(ctx, 0, [id]);
    ctx.rows[1].unshift(ctx.rows[1].pop()!);
    const targets = [];
    for (let step = 0; step < 4; step++) {
      const { seat, index } = takePending(ctx)!;
      targets.push([seat, index, ctx.rows[seat][index].mark?.link]);
      // 單張被消掉，兩邊同色時實際後續合攏可接到下一條。
      const row = ctx.rows[seat];
      remove(ctx, seat, [row[index].id]);
      if (row[index - 1]?.color === row[index + 1]?.color) {
        remove(ctx, seat, [row[index - 1].id, row[index + 1].id]);
      }
    }
    expect(takePending(ctx)).toBeUndefined();
    return targets;
  };
  const expected = [[1, 2, 1], [2, 1, 2], [3, 1, 3], [0, 2, 4]];
  expect(run()).toEqual(expected);
  expect(run()).toEqual(expected);
  expect(start.rows.map(row => row.length)).toEqual([4, 4, 4, 4]);
});

test('兩端各自被消掉時取消原目標，可安全結算並保留補到同格的牌', () => {
  const ctx = beginEncounter({}, 0, 1, [[2, 2, 0], [1, 3, 3], [1, 1, 0]]);
  bindWeb(ctx, 1, [0, 0], [1, 0]);
  bindWeb(ctx, 2, [0, 1], [2, 0]);
  remove(ctx, 0, ctx.rows[0].slice(0, 2).map(c => c.id));
  expect(takePending(ctx, seat => seat === 1)).toEqual({ seat: 2, index: 0 });
  expect(takePending(ctx, seat => seat === 1)).toBeUndefined();
  const [target, replacement] = ctx.rows[1];
  remove(ctx, 1, [target.id]);
  expect(takePending(ctx)).toBeUndefined();
  expect(ctx.rows[1][0]).toEqual(replacement);
});

test('致命一擊取消還未處理的蛛絲和同一段新觸發', () => {
  const ctx = beginEncounter({}, 0, 1, [[0, 0, 1], [0, 0, 1]]);
  bindWeb(ctx, 1, [0, 0], [1, 0]);
  bindWeb(ctx, 2, [0, 1], [1, 1]);
  remove(ctx, 0, [ctx.rows[0][0].id]);
  expect(ctx.pending).toHaveLength(1);
  remove(ctx, 0, [ctx.rows[0][0].id], 0);
  expect(ctx.pending).toEqual([]);
  expect(ctx.rows[1]).toHaveLength(3);
  const players = ctx.rows.map((row, seat) => ({
    hero: 'yukino' as const, row: row.map(c => c.color), health: 1, defense: seat,
  }));
  expect(settleEncounter({}, ctx, players, 0)).toMatchObject({ won: true, dead: false, losses: [0, 0] });
});
