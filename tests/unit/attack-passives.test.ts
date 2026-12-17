import { expect, test } from 'vitest';
import { allyChargeGain, attackPercent, handAttackBonus } from '../../src/hunt/attack-passives';
import { waveDamage } from '../../src/hunt/damage';
import { absorbDark, payHealth, replayOpening } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';
import { cascade } from '../../src/hunt/rules';

test('累計手牌火色消除才觸發一次固定傷害，追擊與技能不替代第二對', () => {
  const first = handAttackBonus('lava', 0, [0, 0], false);
  expect(first).toEqual({ fireRemoved: 2, fixed: 0 });
  const second = handAttackBonus('lava', first.fireRemoved, [0, 1, 3], false);
  expect(second).toEqual({ fireRemoved: 3, fixed: 4 });
  expect(handAttackBonus('lava', second.fireRemoved, [0, 0, 0], false).fixed).toBe(0);
  expect(handAttackBonus('sand', 0, [2, 2], false).fixed).toBe(0);
  expect(handAttackBonus('sand', 0, [2, 2], true).fixed).toBe(3);
});

test('命運共鳴至多補滿充能，同波已觸發或本人主動技不再補', () => {
  const receiver = { id: 2, charge: 19, passive: 'silk', resonanceGain: null };
  expect(allyChargeGain(receiver, 2)).toBeNull();
  expect(allyChargeGain(receiver, 1)).toBe(1);
  expect(allyChargeGain({ ...receiver, charge: 20 }, 1)).toBe(0);
  expect(allyChargeGain({ ...receiver, charge: 18, resonanceGain: 0 }, 1)).toBeNull();
});

test('孤狼之魂在狂暴付血後達標，跟暗抗與月蝕相加，吸血回到 5 血就停止加成', () => {
  const wolf = { hero: 'yozuki' as const, passive: 'eclipse', health: 6, chances: 0, progress: 0 };
  const paid = { ...wolf, ...payHealth(wolf, 2) };
  expect(attackPercent({ ...paid, health: 5 })).toBe(0);
  expect(attackPercent(paid)).toBe(25);
  const damageWave = waveDamage(bosses.eclipse);
  damageWave.rates[1] += 25; // 月蝕強化冰與暗。
  damageWave.rates[3] += 25;
  const opening = { ...paid, damageWave, enraged: true, fireRemoved: 0, bossLife: 150 };
  const row = [3, 0, 0, 3, 3, 3, 3];
  const move = replayOpening(opening, row, cascade(row, 1, 2));
  const dark = move.hits[1].damage[3];
  expect(dark).toBe(25);
  const healed = { ...paid, ...absorbDark(paid, dark) };
  expect(healed).toMatchObject({ health: 5, chances: 1, progress: 10, healed: 1 });
  expect(attackPercent(healed)).toBe(0);

  const chain = [3, 1, 3, 0, 0, 3, 1, 3];
  const afterHeal = replayOpening({ ...opening, progress: 5 }, chain, cascade(chain, 3, 4));
  expect(afterHeal.hits.map(hit => hit.points)).toEqual([2, 10, 7, 16]);
});
