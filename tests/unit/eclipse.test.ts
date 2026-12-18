import { expect, test } from 'vitest';
import { attackPercent } from '../../src/hunt/attack-passives';
import { eclipseBattle } from '../../src/hunt/bosses/eclipse/battle';
import { elementHit, waveDamage } from '../../src/hunt/damage';
import { attackDamage, beginEncounter } from '../../src/hunt/encounter';
import { absorbDark, handMove, wantsFlames } from '../../src/hunt/heroes';
import { bosses } from '../../src/hunt/roster';
import { cascade } from '../../src/hunt/rules';

test('四階天象依波次交替，預告次階倍率且還原同波維持原天象', () => {
  for (const [form, percent] of [10, 15, 20, 25].entries()) {
    const day = beginEncounter(eclipseBattle, form, 1, [[0, 1]]);
    const night = beginEncounter(eclipseBattle, form, 2, [[0, 1]]);
    expect(eclipseBattle.bonus!(day, 0, 'first').elements).toEqual([percent, 0, percent, 0, 0]);
    expect(eclipseBattle.bonus!(night, 0, 'follow').elements).toEqual([0, percent, 0, percent, 0]);
    expect(eclipseBattle.stageState!(structuredClone(night))).toBe('moon');
    expect(eclipseBattle.forecast!(night, 3)).toBe(`本波 月蝕 冰、暗 ＋${percent}%　下波 日蝕 火、雷 ＋25%`);
  }
});

test('同一劍技混色起手按天象分開修正，保留小數且蝕牌不變', () => {
  const row = [0, 1, 0, 1];
  const raw = handMove('chidori', row, cascade(row, 0, 1)).hits[0];
  expect(raw.damage).toEqual([1, 1, 0, 0, 0]);
  const result = [1, 2].map(wave => {
    const weather = beginEncounter(eclipseBattle, 3, wave, [row]);
    const damage = attackDamage(eclipseBattle, weather, 0, 'first', waveDamage(bosses.eclipse));
    for (let i = 0; i < 3; i++) elementHit(damage, raw);
    const mixed = elementHit(damage, raw).damage;
    expect(elementHit(damage, { damage: [0, 0, 0, 0, 10] }).points).toBe(10);
    return mixed;
  });
  expect(result).toEqual([[2, 1, 0, 0, 0], [1, 2, 0, 0, 0]]);
});

test('終階月蝕與孤狼之魂相加，狂暴使暗傷 10 變成 25，吸血回 1 並留 10', () => {
  const row = [3, 0, 0, 3, 3, 3, 3];
  const night = beginEncounter(eclipseBattle, 3, 4, [row]);
  const steps = cascade(row, 1, 2);
  expect(handMove('yozuki', row, steps).hits[1].damage[3]).toBe(10);
  const enraged = handMove('yozuki', row, steps, false, 0, true).hits[1];
  expect(enraged.damage[3]).toBe(20);
  const player = { health: 4, chances: 1, progress: 0, passive: 'eclipse' };
  const damage = attackDamage(eclipseBattle, night, 0, 'first', waveDamage(bosses.eclipse));
  const hit = elementHit(damage, enraged, { percent: attackPercent(player) });
  expect(hit.damage[3]).toBe(25);
  expect(absorbDark(player, hit.damage[3])).toMatchObject({ health: 5, healed: 1, progress: 10, chances: 0 });
});

test('電腦看下波攢住有利屬性，爆炎斬可當場擊殺時立即放', () => {
  const day = beginEncounter(eclipseBattle, 3, 1, [[]]);
  const night = beginEncounter(eclipseBattle, 3, 2, [[]]);
  expect(eclipseBattle.holdSkill!(day, 3)).toBe(true);
  expect(eclipseBattle.holdSkill!(night, 3)).toBe(false);
  expect(eclipseBattle.holdSkill!(night, 2)).toBe(true);
  const hold = eclipseBattle.holdSkill!(night, 0);
  const damage = attackDamage(eclipseBattle, night, 0, 'skill', waveDamage(bosses.eclipse));
  const cards = Array<number>(23).fill(0);
  expect(wantsFlames(cards, 17, damage, 0, hold)).toBe(false);
  expect(wantsFlames(cards, 16, damage, 0, hold)).toBe(true);
});
