import { expect, test } from 'vitest';
import { blessingAfter, frostAfter, openingCharge } from '../../src/hunt/guard-passives';
import { absorbDark } from '../../src/hunt/heroes';

test('寒霜結界累計冰牌，在第三張開一次防禦，後三張不再疊加', () => {
  const first = frostAfter(0, 2);
  expect(first).toEqual({ total: 2, shield: 0 });
  const threshold = frostAfter(first.total, 1);
  expect(threshold).toEqual({ total: 3, shield: 1 });
  expect(frostAfter(threshold.total, 3)).toEqual({ total: 3, shield: 0 });
  expect(frostAfter(0, 6)).toEqual({ total: 3, shield: 1 });
});

test('生命祝福每兩波無傷結算一次，受傷中斷，滿血不保留治療', () => {
  let health = 8;
  let streak = 0;
  const endWave = (lostHealth = false) => {
    const result = blessingAfter(health, streak, lostHealth);
    streak = result.streak;
    health += result.heal;
    return result.heal;
  };
  expect([endWave(), endWave(), endWave(), endWave()]).toEqual([0, 1, 0, 1]);
  expect(endWave()).toBe(0);
  health--;
  expect(endWave(true)).toBe(0);
  expect([endWave(), endWave()]).toEqual([0, 1]);
  health = 12;
  expect([endWave(), endWave()]).toEqual([0, 0]);
  expect(health).toBe(12);
  expect(streak).toBe(0);
});

test('雷霆充能只提高同一席開場充能', () => {
  expect(['stone', 'thunder', 'frost', null].map(openingCharge)).toEqual([12, 16, 12, 12]);
});

test('夜月裝不動如山能靠吸血回到 14 血，滿血後仍可累積暗傷', () => {
  const player = { passive: 'stone', health: 12, chances: 2, progress: 0 };
  const first = absorbDark(player, 39);
  expect(first).toMatchObject({ health: 14, healed: 2, chances: 1, progress: 9 });
  expect(absorbDark({ ...player, ...first }, 10)).toMatchObject({ health: 14, healed: 0, progress: 4 });
  expect(absorbDark({ ...player, passive: null }, 39)).toMatchObject({ health: 12, healed: 0 });
});
