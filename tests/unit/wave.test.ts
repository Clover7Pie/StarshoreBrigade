import { expect, it } from 'vitest';
import { commissions } from '../../src/hunt/commissions';
import { formHP } from '../../src/hunt/encounter';
import { startHuntWave } from '../../src/hunt/wave';

it('重試還原波初牌陣、各席資源與起手紀錄，並重播補牌和技能抽選', () => {
  const enemy = commissions.get('frost')!;
  const progress = {
    boss: formHP(0, 2, enemy.id), aid: false, best: 3,
    bestOpening: { wave: 1, row: [0, 2, 0] }, flawless: true,
  };
  const lead = { health: 9, charge: 19, ward: false, chances: 2, progress: 7, shellUsed: true, blessingStreak: 1 };
  const ally = { ...lead, health: 12, charge: 12, ward: true };
  const draw = (size: number) => Array.from({ length: size }, (_, index) => index % 4);
  let roll = .25;
  const wave = startHuntWave(enemy, 2, draw(60), progress, [lead, ally], { draw, random: () => roll });

  const first = wave.restore();
  expect(first.encounter.rows.every(row => row.some(card => card.mark?.locked))).toBe(true);
  expect(first.seats[0]).toMatchObject({ ...lead, left: 2, power: 0 });
  expect(first.seats[1]).toMatchObject(ally);
  const opening = structuredClone(first);

  expect(wave.drawCards(2)).toEqual([0, 1]);
  expect(wave.drawCards(2)).toEqual([2, 3]);
  expect(wave.drawn).toBe(4);
  expect(wave.skillRoll()).toBe(.25);
  roll = .75;
  expect(wave.skillRoll()).toBe(.75);

  first.encounter.rows[0].splice(0, 3);
  first.encounter.pending.push(first.encounter.rows[1][0].id);
  first.rivalCards.splice(0, 5);
  first.seats[0].damageWave.carry[0] = 25;
  first.seats[0].health = 1;
  first.seats[0].charge = 0;
  first.bestOpening.row.shift();
  first.boss = 1;
  first.flawless = false;

  expect(wave.restore()).toEqual(opening);
  expect(wave.drawn).toBe(0);
  expect(wave.drawCards(1)).toEqual([0]);
  expect(wave.drawCards(3)).toEqual([1, 2, 3]);
  roll = .125;
  expect(wave.skillRoll()).toBe(.25);
  expect(wave.skillRoll()).toBe(.75);
  expect(wave.skillRoll()).toBe(.125);
});
