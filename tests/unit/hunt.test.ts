import { describe, expect, it } from 'vitest';
import { cascade, deal, resolveMove, validPair } from '../../src/hunt/rules';
import { attackPath } from '../../src/hunt/attack-path';
import { defenseResult, iceShield, outside, selectFlames, wantsFlames, handMove, activeReady, wantsRage, payHealth, absorbDark, followUp, chargeAfter, heroIds, partyFor, selectThunder, surgeAllowed, thunderTargets } from '../../src/hunt/heroes';
import { equippedSkill, mastery, skillOptions, validTarget } from '../../src/hunt/skills';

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

describe('劍術熟練度與主動技', () => {
  const empty = { ore: 0, core: 0, owned: false };
  const forged = { ...empty, owned: true };

  it('兩個委託共用點數，分段報酬也算，鍛造不會扣掉熟練度', () => {
    const loot = { ore: 3, core: 1, owned: false };
    const partial = { ...empty, ore: 2 };
    expect(mastery({ crab: empty, dragon: empty })).toBe(0);
    expect(mastery({ crab: partial, dragon: loot })).toBe(6);
    expect(mastery({ crab: partial, dragon: forged })).toBe(6);
    expect(mastery({ crab: forged, dragon: forged })).toBe(8);
  });

  it('舊存檔、未知或未解鎖的招式回到迅雷斬', () => {
    expect(equippedSkill(undefined, 8)).toBe('thunder');
    expect(equippedSkill('unknown', 8)).toBe('thunder');
    expect(equippedSkill('flame', 3)).toBe('thunder');
    expect(equippedSkill('flame', 4)).toBe('flame');
    expect(equippedSkill('frost', 7)).toBe('thunder');
    expect(equippedSkill('frost', 8)).toBe('frost');
  });

  it('單斬只選一張。雙斬允許反向選取，同色和雷牌都不能跳過距離限制', () => {
    expect(validTarget(3, 'thunder', 2)).toBe(true);
    expect(validTarget(3, 'thunder', 1, 2)).toBe(false);
    expect(validTarget(3, 'flame', 0)).toBe(false);
    expect(validTarget(3, 'flame', 2, 1)).toBe(true);
    expect(validTarget(3, 'flame', 2, 0)).toBe(false);
    expect(validTarget(3, 'frost', 2, 0)).toBe(true);
    expect(validTarget(3, 'frost', 0, 1)).toBe(false);
    expect(validTarget(3, 'frost', -1, 1)).toBe(false);
    expect(validTarget(3, 'frost', 1, 3)).toBe(false);
    expect(skillOptions([1, 1], 'frost')).toEqual([]);
    expect(skillOptions([2, 2, 2, 2, 2], 'frost', 2).map(s => s[0])).toEqual([[0, 2], [2, 4]]);
  });

  it('雙斬首刀按實際兩張各計 1 點，合攏後沿用前一招的連數', () => {
    const row = [0, 1, 2, 3, 1, 0];
    const steps = skillOptions(row, 'flame', 2).find(s => s[0][1] === 3)!;
    expect(steps).toEqual([[2, 3], [1, 4], [0, 5]]);
    const move = resolveMove(row, steps, true, 3);
    expect(move.hits.map(h => [h.depth, h.points])).toEqual([[3, 2], [4, 8], [5, 10]]);
    expect(move.hits[0].damage).toEqual([0, 0, 1, 1, 0]);
    expect(move.power).toBe(20);
  });
});

describe('討伐編成和角色充能', () => {
  it('按席位補齊編成，不限制隊友重複選角', () => {
    expect(partyFor()).toEqual(['chidori', 'homura', 'yukino', 'yozuki']);
    expect(partyFor(['yozuki', 'yozuki', 'toString', 'homura'])).toEqual(['yozuki', 'yozuki', 'yukino', 'homura']);
    expect(partyFor(['homura', null, 'homura'])).toEqual(['homura', 'homura', 'homura', 'yozuki']);
    expect(partyFor(null)).toEqual(partyFor());
  });

  it.each([['homura', 0], ['yukino', 1], ['chidori', 2], ['yozuki', 3]] as const)(
    '%s 每張本屬性手牌加 1，包含連消，滿 20 點且符合施放條件才能出招', (hero, color) => {
      const other = (color + 1) % 4;
      const row = [color, other, other, ...Array(6).fill(color)];
      const { hits } = resolveMove(row, cascade(row, 1, 2));
      let charge = chargeAfter(12, hits[0].removed, hero);
      expect(charge).toBe(12);
      charge = chargeAfter(charge, hits[1].removed, hero);
      expect(charge).toBe(19);
      expect(activeReady({ hero, row, charge, health: 12 })).toBe(false);
      expect(chargeAfter(charge, [other, 4], hero)).toBe(19);
      charge = chargeAfter(charge, [color], hero);
      expect(charge).toBe(20);
      expect(chargeAfter(charge, [color, color], hero)).toBe(20);
      const player = { hero, charge, health: 12 };
      expect(activeReady({ ...player, row: [] })).toBe(hero === 'yozuki');
      expect(activeReady({ ...player, row: [4, other] })).toBe(hero === 'yozuki');
      const targets = [other, color, 4];
      if (hero === 'homura') {
        expect(activeReady({ ...player, row: targets }, [other, 4])).toBe(false);
        expect(activeReady({ ...player, row: [] }, targets)).toBe(true);
      } else {
        expect(activeReady({ ...player, row: targets })).toBe(true);
      }
    });
});

describe('千鳥・疾風劍士', () => {
  it('迅雷斬在可接 2、4 連的雷牌間均分機會，排除不能連消的雷牌', () => {
    const row = [2, 0, 1, 2, 1, 0, 3, 0, 1, 0, 3, 2, 3, 0, 1, 0];
    expect([0, 3, 11].map(i => cascade(row, i).length - 1)).toEqual([0, 2, 4]);
    expect(thunderTargets(row).canChain).toBe(true);
    expect([0, .49, .5, .99].map(roll => selectThunder(row, () => roll))).toEqual([3, 3, 11, 11]);
    expect(row).toHaveLength(16);
  });

  it('無連消時玩家仍可隨機斬雷，電腦保留充能，無雷就無目標', () => {
    const row = [2, 1, 1, 2, 0, 4, 2];
    expect(thunderTargets(row).canChain).toBe(false);
    expect([0, .5, .99].map(roll => selectThunder(row, () => roll))).toEqual([0, 3, 6]);
    expect(selectThunder([1, 1, 3, 4])).toBe(-1);
  });

  it('首刀只打 1 點，合攏消冰再消火，沿用該排的連數', () => {
    const row = [0, 1, 2, 1, 0];
    const move = resolveMove(row, cascade(row, selectThunder(row)), true, 2);
    expect(move.hits.map(hit => hit.removed)).toEqual([[2], [1, 1], [0, 0]]);
    expect(move.hits.map(hit => hit.points)).toEqual([1, 6, 8]);
    expect(chargeAfter(0, move.hits.flatMap(hit => hit.removed), 'chidori')).toBe(1);
  });

  it('僅千鳥的第二對可引雷，任意配對後仍只在接縫消同色', () => {
    const row = [1, 0, 2, 3, 1];
    for (const hero of heroIds) {
      for (const left of [2, 1, 0]) {
        expect(validPair(row, 1, 2, surgeAllowed(hero, left))).toBe(hero === 'chidori' && left === 1);
      }
    }
    expect(cascade(row, 1, 2)).toEqual([[1, 2]]);
  });
});


describe('焰華・狂戰士', () => {
  it.each(['pincer', 'wind'])('%s 先燒路徑上 5 張，再隨機補 3 張。路徑上超過 8 張就只燒內側', id => {
    const { used } = attackPath({ id, baseSize: 18, size: 18, bonus: 0 }, 2, 60);
    const inside = [...used].slice(0, 10).sort((a, b) => a - b);
    const cards = Array.from({ length: 60 }, (_, i) => 1 + i % 3);
    const outside = cards.map((_, i) => i).filter(i => !used.has(i)).slice(0, 6);
    const first = inside.slice(0, 5);
    for (const i of [...first, ...outside]) cards[i] = 0;
    const blast = selectFlames(cards, used, () => 0);
    expect(blast.indices).toEqual(new Set([...first, ...outside.slice(0, 3)]));
    expect([blast.points, blast.draws]).toEqual([16, 8]);
    expect(selectFlames(cards, used, () => .99).indices).toEqual(new Set([...first, ...outside.slice(-3)]));
    for (const i of inside) cards[i] = 0;
    expect(selectFlames(cards, used, () => 0).indices).toEqual(new Set(inside.slice(0, 8)));
    expect(selectFlames(cards, used, () => .99).indices).toEqual(new Set(inside.slice(-8)));
  });

  it('預判含追加牌，缺牌時只燒現有 3 張，不補牌也不改變原牌陣', () => {
    const spell = { id: 'moon', baseSize: 24, size: 26, bonus: 2 };
    const { used } = attackPath(spell, 2, 80);
    expect(used.size).toBe(52);
    const cards = [0, 1, 0, 2, 3, 4, 0];
    const path = attackPath({ ...spell, size: 24, bonus: 0 }, 2, cards.length);
    const blast = selectFlames(cards, path.used);
    expect(blast.indices).toEqual(new Set([0, 2, 6]));
    expect([blast.points, blast.draws]).toEqual([6, 3]);
    expect(cards).toEqual([0, 1, 0, 2, 3, 4, 0]);
    expect(selectFlames([1, 2, 3, 4], path.used).points).toBe(0);
  });

  it('電腦以現有火牌能否擊倒為準，滿八張就出手', () => {
    const cards = [1, ...Array(7).fill(0), 4];
    expect(wantsFlames(cards, 15)).toBe(false);
    expect(wantsFlames(cards, 14)).toBe(true);
    expect(wantsFlames([...cards, 0], 99)).toBe(true);
    expect(wantsFlames([4], 1)).toBe(false);
  });

  it('焰華配掉 2 張火再連消 3 張，額外打 5 點，隊友照常結算', () => {
    const cards = [0, 0, 0, 0, 0, 1];
    const steps = cascade(cards, 1, 2);
    const move = handMove('homura', cards, steps);
    expect(move.hits.map(h => h.damage[0])).toEqual([4, 9]);
    expect([move.power, move.burn]).toEqual([13, 5]);
    expect(handMove('yukino', cards, steps).power).toBe(8);
    const mixed = handMove('homura', [0, 3], [[0, 1]]);
    expect(mixed.hits[0].damage).toEqual([2, 0, 0, 1, 0]);
  });
});

describe('雪乃・守護騎士', () => {
  const shield = iceShield([1, 1, 0, 1, 2, 1, 1, 4]);
  const knight = (cards: number, defense = 6 + shield) =>
    ({ hero: 'yukino' as const, row: Array(cards).fill(0), defense, health: 12 });

  it('冰晶護盾只計施放當下手上的冰牌，護符另加三格', () => {
    expect(shield).toBe(5);
    expect(iceShield([0, 2, 3, 4])).toBe(0);
    expect(outside(knight(15, 9 + shield))).toBe(1);
    expect(outside(knight(15, 6))).toBe(9);
  });

  it.each([[4, 7, 0], [11, 0, 0], [12, 0, 1]])(
    '總防禦 11 格，餘 %i 張時反擊 %i 點、扣 %i 血', (cards, counter, loss) => {
      const player = knight(cards);
      expect(outside(player)).toBe(loss);
      expect(defenseResult([player], 10, 0)).toEqual({ counters: [counter], losses: [loss], roar: 0 });
    });

  it('首領剩 5 血，反擊 7 點救下剩 1 血、框外 3 張的隊友，咆哮也不發動', () => {
    const ally = { ...knight(9, 6), hero: 'chidori' as const, health: 1 };
    expect(defenseResult([knight(4), ally], 5, 3)).toEqual({ counters: [7, 0], losses: [0, 0], roar: 0 });
  });

  it('雪乃各自反擊，合力擊倒時不扣血，差一點才結算框外與咆哮，出招已擊倒就不反擊', () => {
    const team = [knight(4), knight(4, 6), { ...knight(1), hero: 'homura' as const }, knight(13)];
    expect(defenseResult(team, 9, 3)).toEqual({ counters: [7, 2, 0, 0], losses: [0, 0, 0, 0], roar: 0 });
    expect(defenseResult(team, 10, 3)).toEqual({ counters: [7, 2, 0, 0], losses: [3, 3, 3, 5], roar: 3 });
    expect(defenseResult(team, 0, 3)).toEqual({ counters: [0, 0, 0, 0], losses: [0, 0, 0, 0], roar: 0 });
  });
});

describe('夜月・血月魔劍士', () => {
  const hero = 'yozuki' as const;
  const player = { hero, health: 10, chances: 0, progress: 0 };

  it('滿充能手動只需 3 血，電腦等到 5 血且有暗牌', () => {
    const charged = { hero, row: [1, 2], charge: 20 };
    expect(activeReady({ ...charged, health: 2, row: [3] })).toBe(false);
    expect(activeReady({ ...charged, health: 3 })).toBe(true);
    expect(activeReady({ ...charged, health: 3, charge: 19 })).toBe(false);
    expect(wantsRage({ health: 4, row: [3] })).toBe(false);
    expect(wantsRage({ health: 5, row: [0, 3] })).toBe(true);
    expect(wantsRage({ health: 5, row: [0, 2] })).toBe(false);
  });

  it('狂暴付 2 血。火、暗、暗、冰四段中兩段暗傷變 12、18，回 2 血後不再吸血', () => {
    let state = { ...player, ...payHealth(player, 2) };
    expect(state).toMatchObject({ health: 8, chances: 2 });
    const row = [0, 0, 3, 3, 3, 3, 3, 3, 1, 1, 3, 3];
    const steps = [[0, 1], [2, 3, 4], [5, 6, 7], [8, 9], [10, 11]];
    const move = handMove(hero, row, steps, false, 0, true);
    expect(move.hits.map(h => h.points)).toEqual([2, 12, 18, 8, 20]);
    expect(move.power).toBe(60);
    const result = move.hits.map(hit => {
      const next = absorbDark(state, hit.damage[3]);
      state = { ...state, ...next };
      return [next.effective, next.healed, next.chances, next.progress];
    });
    expect(result).toEqual([[0, 0, 2, 0], [12, 0, 1, 12], [18, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    expect(state.health).toBe(10);
    expect(player.chances).toBe(0);
  });

  it('混色配對、兩處接縫的連消與追擊只加倍夜月的暗傷，追擊只算一段', () => {
    const row = [3, 0, 3, 1, 0, 1];
    const steps = cascade(row, 1, 4);
    const move = handMove(hero, row, steps, false, 0, true);
    expect(move.hits[1].damage).toEqual([0, 4, 0, 8, 0]);
    expect(handMove(hero, [3, 2], [[0, 1]], false, 0, true).hits[0].damage).toEqual([0, 0, 1, 2, 0]);
    expect(handMove('chidori', row, steps).power).toBe(10);
    const hit = followUp(hero, row, true);
    expect(hit.damage).toEqual([2, 2, 0, 4, 0]);
    expect(hit.points).toBe(8);
    expect(absorbDark({ ...player, chances: 2 }, hit.damage[3])).toMatchObject({ chances: 1, progress: 4 });
    expect(followUp(hero, row, false).points).toBe(6);
  });

  it('14 點用完機會，取得新機會後再打 1 點回 1 血。滿血仍換算並保留餘額', () => {
    const first = absorbDark({ ...player, chances: 1 }, 14);
    expect(first).toMatchObject({ health: 10, progress: 14, chances: 0 });
    expect(absorbDark(first, 20)).toMatchObject({ health: 10, progress: 14, chances: 0 });
    const hurt = payHealth({ ...first, hero }, 1);
    expect(absorbDark({ ...first, ...hurt }, 1)).toMatchObject({ health: 10, progress: 0, healed: 1 });
    expect(absorbDark({ ...player, chances: 1 }, 51)).toMatchObject({ health: 12, progress: 6, healed: 2 });
    expect(absorbDark({ ...player, chances: 1, health: 12 }, 15)).toMatchObject({ health: 12, progress: 0, healed: 0 });
  });

  it('框外加咆哮只按實際損血給夜月機會，首領倒下時沒有損血', () => {
    const lane = { ...player, row: Array(9).fill(1), defense: 6, health: 4 };
    const normal = defenseResult([lane], 20, 0);
    expect(payHealth(lane, normal.losses[0])).toEqual({ health: 1, chances: 3 });
    const roar = defenseResult([lane], 20, 3);
    expect(payHealth(lane, roar.losses[0])).toEqual({ health: 0, chances: 4 });
    expect(payHealth({ ...lane, hero: 'yukino' }, roar.losses[0])).toEqual({ health: 0, chances: 0 });
    expect(payHealth(lane, defenseResult([lane], 0, 3).losses[0])).toEqual({ health: 4, chances: 0 });
  });
});
