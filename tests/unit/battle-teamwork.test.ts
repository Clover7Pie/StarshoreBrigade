import { battleOf } from '../../src/game/bosses/battle';
import { describe, expect, test } from 'vitest';
import { applyChange, type Battle, type BattleSetup, type BattleState, createBattle, resumeBattle } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { bossHealth } from '../../src/game/battle/facts';
import { defaultSetup } from '../../src/game/battle/request';
import { canSkipFinal } from '../../src/game/battle/teamwork';

/** 全部交給電腦，從指定的首領血量打一波，傳回畫面會經過的每一個戰況。 */
function wave(boss: BattleSetup['boss'], seed: number, life?: number, autoFollow = false) {
  const setup: BattleSetup = { ...defaultSetup, boss, seed, autoFollow, seats: defaultSetup.seats.map(seat => ({ ...seat, cpu: true })), freeControl: true };
  let battle: Battle = createBattle(setup);
  if (life !== undefined) {
    const { data } = JSON.parse(battle.checkpoint()!) as { data: { start: { progress: { boss: number } } } };
    data.start.progress.boss = life;
    battle = resumeBattle(seal(data)).battle!;
  }
  battle.command({ kind: 'delegate', seat: 0 });
  let now: BattleState = battle.state();
  const states = [now], show = battle.advance(60_000);
  for (const entry of show) if ('steps' in entry) for (const step of entry.steps) states.push(now = applyChange(now, step.change));
  return { setup, battle, states, show };
}

describe('全隊合力的橫條', () => {
  test('白龍：只有咆哮的那一波才有，打中的人打勾，兩個人都打中就完成', () => {
    const read = (state: BattleState) => battleOf('dragon').mechanic!.progress!(state, 0);
    expect(read(wave('dragon', 7).states[0]!)).toBeNull();
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) for (const state of wave('dragon', seed, 400).states) {
      const { parts, done, text } = read(state)!;
      expect(parts.map(part => part.kind === 'slot' && part.seat)).toEqual([0, 1].map(i => state.moonHits[i] ?? null));
      expect(done).toBe(state.brokenBy !== '');
      if (!done) expect(state.moonHits.length).toBeLessThan(2);
      seen.add(text);
    }
    expect([...seen].sort()).toEqual(['再一人 4 連或追擊', '破月！', '兩人各 4 連或追擊'].sort());
  });

  test('天鵬：每一色要幾張、消了幾張和核心的說明一致，消齊才算墜落', () => {
    let fallen = 0, waiting = 0;
    for (const life of [undefined, 260]) for (let seed = 1; seed <= 6; seed++) for (const state of wave('thunder', seed, life).states) {
      const { parts, done } = battleOf('thunder').mechanic!.progress!(state, 0)!, { counts, flags } = state.encounter;
      const colors = [0, 1, 2, 3].filter(color => flags.resonanceMask! & 1 << color);
      expect(parts.map(part => part.kind === 'card' && part.color)).toEqual(colors);
      for (const part of parts) if (part.kind === 'card') expect(part.have).toBe(Math.min(part.goal, counts[part.color]!));
      expect(done).toBe(parts.every(part => part.kind === 'card' && part.have >= part.goal));
      if (done) fallen++; else waiting++;
    }
    expect(Math.min(fallen, waiting)).toBeGreaterThan(0);
  });

  test('沒有合力機制的首領沒有橫條', () => {
    for (const boss of ['crab', 'lava', 'forest', 'eclipse'] as const) expect(battleOf(boss).mechanic?.progress?.(createBattle({ ...defaultSetup, boss }).state(), 0) ?? null).toBeNull();
  });
});

test('跳過第四階：這一波打到門檻以下才出現；從門檻以下開波已經是第四階的招，不出現', () => {
  const gate = bossHealth('crab', 4).gates[2]!;
  for (let seed = 1; seed <= 10; seed++) {
    const crossing = wave('crab', seed, gate + 30), told = crossing.states.map(state => canSkipFinal(crossing.setup, state));
    expect(crossing.states[0]!.attack.form).toBe(2);
    expect(told[0]).toBe(false);
    expect(told.indexOf(true)).toBe(crossing.states.findIndex(state => state.boss <= gate));
    expect(told).toContain(true);
    const late = wave('crab', seed, gate);
    expect(late.states[0]!.attack.form).toBe(3);
    expect(late.states.some(state => canSkipFinal(late.setup, state))).toBe(false);
  }
});

test('關掉自動追擊不影響電腦：同一個種子，電腦打的每一步都相同', () => {
  for (const boss of ['crab', 'dragon'] as const) for (const seed of [7, 8, 225]) {
    const on = wave(boss, seed, undefined, true), off = wave(boss, seed, undefined, false);
    expect(JSON.stringify(off.show)).toBe(JSON.stringify(on.show));
    expect(off.battle.state()).toEqual(on.battle.state());
  }
});

test('關掉自動追擊後，守住了可以選：追擊只打一下就收招，繼續配對就不能再追擊', () => {
  const open = () => {
    const battle = createBattle({ ...defaultSetup, seed: 8, autoFollow: false, freeControl: true }), { hand } = battle.state().rows[0]!;
    const all = hand.flatMap((_, i) => battle.previewPartners(0, i).map(item => ({ indices: [i, item.index] as const, item })));
    battle.command({ kind: 'pair', seat: 0, indices: [...all.sort((a, b) => a.item.outside - b.item.outside || b.item.chain - a.item.chain)[0]!.indices] });
    while (battle.state().busySeats.includes(0)) battle.advance(50);
    return battle;
  };
  const chase = open();
  expect(chase.options(0)).toMatchObject({ follow: null, continue: null, pair: null });
  const { show } = chase.command({ kind: 'finish', seat: 0 });
  expect(show.flatMap(entry => 'steps' in entry ? entry.steps.map(step => step.kind) : [])).toContain('pursuit');
  expect(chase.state().rows[0]!.state).toBe('ready');
  const more = open();
  more.command({ kind: 'continue', seat: 0 });
  while (more.state().busySeats.includes(0)) more.advance(50);
  expect(more.options(0)).toMatchObject({ follow: 'continuing', finish: 'continuing', pair: null });
});
