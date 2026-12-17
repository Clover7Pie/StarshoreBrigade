import { describe, expect, it } from 'vitest';
import { bosses } from '../../src/hunt/roster';
import { absorbDark, defenseResult, followUp, handMove, iceCounter, wantsFlames } from '../../src/hunt/heroes';
import { elementHit, elementMove, waveDamage } from '../../src/hunt/damage';

describe('討伐分屬性結算', () => {
  it('巨蟹的火抗與弱雷按排、按色、按波各自累積到整數', () => {
    const first = waveDamage(bosses.crab);
    const second = waveDamage(bosses.crab);
    const hit = { damage: [1, 0, 1, 0, 1], points: 3 };
    expect(elementHit(first, hit).damage).toEqual([0, 0, 1, 0, 1]);
    expect(elementHit(first, hit).damage).toEqual([1, 0, 1, 0, 1]);
    expect(elementHit(first, hit).damage).toEqual([1, 0, 1, 0, 1]);
    expect(elementHit(second, hit).damage).toEqual([0, 0, 1, 0, 1]);
    expect(elementHit(first, hit).damage).toEqual([1, 0, 2, 0, 1]);
    expect(elementHit(waveDamage(bosses.dragon), hit).damage).toEqual([1, 0, 0, 0, 1]);
  });

  it('焰華跨色先加燃燒再算白龍弱抗，追擊只繼承各色與餘額', () => {
    const wave = waveDamage(bosses.dragon);
    const hand = handMove('homura', [0, 0, 2, 0], [[1, 2], [0, 3]]);
    const move = elementMove(wave, hand);
    expect(move.hits.map(h => h.damage)).toEqual([[2, 0, 0, 0, 0], [8, 0, 0, 0, 0]]);
    expect(move.power).toBe(10);
    expect(elementHit(wave, followUp('homura', [0, 2, 0, 0], false)).damage).toEqual([3, 0, 1, 0, 0]);
  });

  it('魔狼暗抗、月蝕與低血量相加，狂暴後再套用。固定傷及餘額不算入吸血', () => {
    const wave = waveDamage(bosses.eclipse);
    const raw = handMove('yozuki', [3, 3], [[0, 1]], false, 0, true);
    // 狂暴後 4 暗傷，暗抗 -25%、月蝕 +25%、低血量 +25%。五段各 5，另加固定 3。
    const hits = Array.from({ length: 5 }, () => elementHit(wave, raw.hits[0],
      { percent: 25, elements: [0, 25, 0, 25], fixed: 3 }));
    expect(hits.map(h => h.points)).toEqual([8, 8, 8, 8, 8]);
    const blood = hits.reduce((state, h) => absorbDark(state, h.damage[3]), { health: 4, chances: 5, progress: 0 });
    expect(blood).toMatchObject({ health: 5, chances: 0, progress: 10 });
  });

  it('電腦以爆炎斬的實際火傷判斷能否擊倒首領，預判不花掉餘額', () => {
    const wave = waveDamage(bosses.crab);
    const cards = [0, 0, 0, 1];
    expect(wantsFlames(cards, 5, wave)).toBe(false); // 6 × 75% 只有 4 點
    expect(wantsFlames(cards, 7, waveDamage(bosses.dragon))).toBe(true);
    elementHit(wave, { damage: [2, 0, 0, 0, 0] }); // 餘 0.5
    expect(wantsFlames(cards, 5, wave)).toBe(true);
    expect(elementHit(wave, { damage: [6, 0, 0, 0, 0] }).points).toBe(5);
  });

  it('反擊套用冰抗並計入先前餘額，預判與收招一致且不反覆耗用', () => {
    const damageWave = waveDamage(bosses.frost);
    elementHit(damageWave, { damage: [0, 2, 0, 0, 0] }); // 餘冰傷 0.5
    const team = [
      { hero: 'yukino', row: [0, 2, 3, 1], defense: 6, health: 1, damageWave },
      { hero: 'chidori', row: [1, 0, 2, 3, 2, 1, 0], defense: 6, health: 1 },
    ] as const;
    expect(iceCounter(team[0])).toBe(2);
    expect(defenseResult(team, 2, 0)).toEqual({ counters: [2, 0], losses: [0, 0], roar: 0 });
    const start = { ...team[0], damageWave: waveDamage(bosses.frost) };
    expect(defenseResult([start, team[1]], 2, 0)).toEqual({ counters: [1, 0], losses: [0, 1], roar: 0 });
  });
});
