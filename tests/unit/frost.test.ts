import { expect, test } from 'vitest';
import { frostBattle } from '../../src/hunt/bosses/frost/battle';
import { chooseCpuMove } from '../../src/hunt/cpu';
import { elementHit, waveDamage } from '../../src/hunt/damage';
import { applyHit, beginEncounter, canPair, handColors, legalPairs, planTurn, selectable } from '../../src/hunt/encounter';
import { activeReady, chargeAfter, selectThunder } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';

test('霜鏡九尾狐實際出招四階各凍結一到四張，終階只轉換落到手上的牌', () => {
  const saved = Array(72).fill(2);
  for (const form of [0, 1, 2, 3]) {
    let roll = 0;
    const plan = planTurn('frost', form, 2, saved, () => [0, .1999, .2, .4, .8][roll++ % 5]);
    const board = beginEncounter(frostBattle, form, 1, plan.hands, () => .4);
    expect(board.rows.map(row => row.filter(card => card.mark?.locked).length)).toEqual([form + 1, form + 1]);
    expect(legalPairs(board, 0).length).toBeGreaterThan(0);
    expect(legalPairs(board, 1).length).toBeGreaterThan(0);
    expect(plan.hands.flat().filter(value => value === 4)).toHaveLength(form === 3 ? 20 : 0);
    expect(plan.left).not.toContain(4);
  }
  const carry = waveDamage(bosses.frost);
  expect(elementHit(carry, { damage: [4, 4, 0, 0, 4] }).damage).toEqual([5, 3, 0, 0, 4]);
  expect(chargeAfter(12, [4, 4, 4], 'chidori')).toBe(12);
});

test('冰封限制一般、劍技、引雷與迅雷斬，連消及援護可移除冰封；重試原牌仍在', () => {
  const frost = beginEncounter(frostBattle, 0, 1, [[2, 1, 1, 2, 3, 3], [2, 1, 1, 3, 0, 3]], () => 0);
  const player = { hero: 'chidori' as const, row: handColors(frost, 1), health: 12, charge: 20 };
  const locked = (index: number) => selectable(frost, 1, index);
  expect(locked(0)).toBe(false);
  expect(canPair(frost, 0, 0, 3)).toBe(false);
  expect(canPair(frost, 0, 0, 1, false, 'crab')).toBe(false);
  expect(canPair(frost, 0, 0, 4, true)).toBe(false);
  expect(activeReady(player, [], locked)).toBe(false);
  expect(selectThunder(player.row, () => 0, locked)).toBe(-1);
  expect(selectThunder(handColors(frost, 0), () => 0, i => selectable(frost, 0, i))).toBe(3);
  const target = { ...player, left: 2, defense: 6, weapon: 'basic' as const, surge: false, enraged: false,
    damageWave: waveDamage(bosses.frost) };
  expect(chooseCpuMove('support', frostBattle, frost, 0, target, 408, { rivalCount: 0 }))
    .toMatchObject({ type: 'pair', steps: [[1, 2], [0, 3]] });

  const played = structuredClone(frost);
  const ids = frost.rows[0].map(card => card.id);
  applyHit(frostBattle, played, { seat: 0, ids: [ids[1], ids[2]], kind: 'first', depth: 1 }, 400);
  applyHit(frostBattle, played, { seat: 0, ids: [ids[0], ids[3]], kind: 'first', depth: 2 }, 396);
  expect(frostBattle.lane!(played, 0)).toBe('');
  const aid = frost.rows[1][0].id;
  applyHit(frostBattle, played, { seat: 1, ids: [aid], kind: 'skill', depth: 0, cut: true }, 395);
  expect(frostBattle.lane!(played, 1)).toBe('');
  expect(frostBattle.lane!(frost, 0)).toBe('冰封 1 張');
  expect(frostBattle.lane!(frost, 1)).toBe('冰封 1 張');
});

test('刻意鎖住唯一合法同色對時只移動冰封，保留同數量的冰封牌', () => {
  const ctx = beginEncounter(frostBattle, 3, 1, [[0, 1, 1, 2, 3, 4]], () => 0);
  expect(ctx.rows[0].filter(card => card.mark?.locked)).toHaveLength(4);
  expect(legalPairs(ctx, 0)).toEqual([[[1, 2]]]);
});
