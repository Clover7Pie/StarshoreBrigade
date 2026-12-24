import { describe, expect, test } from 'vitest';
import { createBattle, type Battle, type BattleSetup, type Entry } from '../../src/game/core';
import { blowsOf, choreograph, forceOf, hitOf, rushTime, swingFor, tierOf } from '../../src/game/battle/show/choreo';
import { forces, ribbonsFor } from '../../src/game/battle/show/impact';
import { perches, stations } from '../../src/game/battle/show/spots';
import { actions } from '../../src/game/puppet/actions';
import type { SwordArt } from '../../src/game/puppet/types';

type Move = Extract<Entry, { type: 'move' }>;
const setup = (seed: number): BattleSetup => ({ boss: 'crab', seed, seats: [{ hero: 'chidori', weapon: 'crab', cpu: true }, { hero: 'homura', cpu: true }, { hero: 'yukino', cpu: true }, { hero: 'yozuki', cpu: true }] });
/** 電腦自己打幾波，收集真的演出清單。 */
function moves(seed: number): Move[] {
  const battle: Battle = createBattle(setup(seed)), found: Move[] = [];
  for (let i = 0; i < 4000 && found.length < 60; i++) {
    for (const entry of battle.advance(50)) if (entry.type === 'move') found.push(entry);
    const { show } = battle.command({ kind: 'next' });
    for (const entry of show) if (entry.type === 'move') found.push(entry);
  }
  return found;
}

describe('揮劍配合規則時間', () => {
  const real = [3, 8, 21].flatMap(moves).map(entry => ({ entry, blows: blowsOf(entry) })).filter(({ blows }) => blows.length);

  test('每一刀都剛好在核心說的那一毫秒打中，中間沒有空檔', () => {
    expect(real.length).toBeGreaterThan(40);
    for (const { entry, blows } of real) for (const away of [true, false]) {
      const beats = choreograph(entry.at, blows, away);
      expect(beats[0]!.from).toBe(entry.at);
      beats.forEach((beat, i) => { expect(beat.to).toBeGreaterThanOrEqual(beat.from); if (i) expect(beat.from).toBeCloseTo(beats[i - 1]!.to, 6); });
      const hits = beats.filter(({ blow }) => blow !== undefined);
      expect(hits.map(({ to }) => to)).toEqual(blows.map(({ at }) => at));
      // 打中的時候，動作也剛好播到打中的那一格。
      hits.forEach(beat => { expect(beat.play).toBeDefined(); expect(beat.clock(1)).toBeCloseTo(hitOf(beat.play!), 6); });
    }
  });

  test('動作只會往前播，不會倒帶；揮下去之前一定看得到劍在動', () => {
    for (const { entry, blows } of real) for (const beat of choreograph(entry.at, blows, true)) {
      let last = -Infinity;
      for (let i = 0; i <= 40; i++) { const now = beat.clock(i / 40); expect(now).toBeGreaterThanOrEqual(last); last = now; }
    }
    for (let depth = 1; depth <= 12; depth++) { const { id, lead } = swingFor(depth); expect(actions.has(id)).toBe(true); expect(lead).toBeLessThanOrEqual(hitOf(id)); }
  });

  test('從遠處出招先衝上去，已經在首領面前就直接揮', () => {
    const blows = [{ at: 1138, depth: 1 }, { at: 1500, depth: 2 }];
    const [rush, swing] = choreograph(1000, blows, true);
    expect(rush).toMatchObject({ rush: true, from: 1000 });
    expect(rush!.to - rush!.from).toBeLessThanOrEqual(rushTime);
    expect(swing).toMatchObject({ blow: 0, to: 1138 });
    expect(choreograph(1000, blows, false).some(({ rush }) => rush)).toBe(false);
    // 沒有前置時間的一擊：來不及衝，直接出現在打中的那一格。
    expect(choreograph(1000, [{ at: 1000, depth: 4 }], true).map(({ to, blow }) => [to, blow])).toEqual([[1000, 0]]);
  });

  test('追擊比前一刀更重，主動技的那一刀不會被當成零連', () => {
    for (const { entry, blows } of real) entry.steps.forEach((step, i) => {
      const blow = blows.find(({ step }) => step === i);
      if (step.kind === 'hit') expect(blow).toMatchObject({ at: step.at + step.impact, depth: forceOf(step.depth) });
      if (step.kind === 'pursuit') expect(blow!.depth).toBeGreaterThanOrEqual(3);
    });
    expect(real.some(({ entry }) => entry.steps.some(({ kind }) => kind === 'pursuit'))).toBe(true);
    expect(forceOf(0)).toBeGreaterThanOrEqual(3);
  });
});

test('一連比一連更用力，三連是明顯的分水嶺，五連以上都是最高級', () => {
  const rising = ['reach', 'life', 'sparks', 'shards', 'star', 'cut', 'shake', 'knock', 'white'] as const;
  for (const key of rising) for (const tier of [2, 3, 4, 5] as const) expect(forces[tier][key], `${key} 第 ${tier} 級`).toBeGreaterThan(forces[(tier - 1) as 1][key]);
  expect(forces[2].push).toBe(0);
  expect(forces[3].push).toBeGreaterThan(0);
  expect(forces[3].shake).toBeGreaterThan(forces[2].shake * 2);
  expect([1, 2, 3, 4, 5, 6, 9, 14].map(tierOf)).toEqual([1, 2, 3, 4, 5, 5, 5, 5]);
});

test('隊友的劍光比玩家自己的小、層數少', () => {
  const sword = { light: ['#ffffff', '#8888ff', '#0000ff'], glow: '#88f' } as unknown as SwordArt;
  for (const tier of [1, 2, 3, 4, 5] as const) {
    const mine = ribbonsFor(tier, sword, true), other = ribbonsFor(tier, sword, false);
    expect(other).toHaveLength(1);
    expect(mine.length).toBeGreaterThanOrEqual(other.length);
    expect(Math.max(...other.map(({ reach }) => reach))).toBeLessThan(Math.max(...mine.map(({ reach }) => reach)));
  }
});

describe('站位', () => {
  for (const crew of [1, 2, 3, 4]) for (let me = 0; me < crew; me++) test(`${crew} 人、操作第 ${me + 1} 席：不重疊，操作的那位最前面也最大`, () => {
    const homes = stations(crew, me), spots = perches(crew, me);
    expect(homes).toHaveLength(crew); expect(spots).toHaveLength(crew);
    homes.forEach((home, seat) => { if (seat === me) return; expect(home.z).toBeLessThan(homes[me]!.z); expect(home.tall).toBeLessThan(homes[me]!.tall); expect(home.across).toBeLessThan(homes[me]!.across); });
    for (let a = 0; a < crew; a++) for (let b = a + 1; b < crew; b++) {
      expect(Math.abs(homes[a]!.across - homes[b]!.across)).toBeGreaterThan(.06);
      // 一起衝上去也看得出誰是誰。
      expect(Math.hypot(spots[a]!.x - spots[b]!.x, spots[a]!.lift - spots[b]!.lift)).toBeGreaterThan(1);
    }
  });
});

test('追擊接得太急時不用跳劈，改用來得及揮完的下劈，命中時刻不變', () => {
  const beats = choreograph(0, [{ at: 165, depth: 5 }, { at: 360, depth: 5 }], false), blows = beats.filter(({ blow }) => blow !== undefined);
  expect(blows.map(({ to }) => to)).toEqual([165, 360]);
  expect(blows.map(({ play }) => play)).toEqual(['heavy', 'chop']);
  expect(blows[1]!.clock(1)).toBeCloseTo(hitOf('chop'));
});
