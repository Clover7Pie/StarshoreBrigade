import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, type Battle, type BattleSetup } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { battleOf } from '../../src/game/bosses/battle';
import { combo } from '../../src/game/bosses/thunder/battle';
import thunder from '../../src/game/bosses/thunder';
import { gatherMark, gatherOf, gatherSaid, gatherTag, Steady } from '../../src/game/battle/show/gather';
import { heroIds, type Hero } from '../../src/hunt/heroes';
import type { BossId } from '../../src/hunt/roster';

const { mechanic, strikes, set, crown } = battleOf('thunder'), way = gatherOf('thunder')!;
const setup = (crew: number, seed: number, boss: BossId = 'thunder', cpu = false): BattleSetup => ({ boss, seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu })) });
/** 從首領剩這麼多血開始。 */
const wounded = (at: BattleSetup, boss: number): Battle => {
  const { data } = JSON.parse(createBattle(at).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
};
const pairs = (battle: Battle, seat: number) => battle.state().rows[seat]!.hand.flatMap((_, a, hand) => hand.flatMap((_, b) => b > a && battle.refusal({ kind: 'pair', seat, indices: [a, b] }) === null ? [[a, b] as const] : []));
const have = (battle: Battle) => mechanic!.progress!(battle.state(), 0)!.parts.reduce((sum, part) => sum + (part.kind === 'card' ? Math.min(part.have, part.goal) : 0), 0);

describe('預覽說補幾張共鳴、會不會墜落', () => {
  it('和真的打下去一樣；沒補到就不寫', () => {
    let some = 0, none = 0, falls = 0, kills = 0;
    for (let n = 1; n <= 36; n++) {
      const at = setup(1 + n % 4, n), make = () => n % 3 ? wounded(at, n % 9 === 4 ? 2 : [0, 100, 25][n % 3]! * (1 + n % 4)) : createBattle(at), first = make();
      for (const [a, b] of pairs(first, 0).filter((_, i) => i % 5 === n % 5)) {
        const plan = first.previewPair(0, a, b)!, battle = make(), before = have(battle);
        battle.command({ kind: 'pair', seat: 0, indices: [a, b] });
        const more = have(battle) - before, down = !!battle.state().encounter.flags.grounded;
        // 這一下就打倒了：不會墜落，也沒有合擊，只寫「打倒」。
        if (!battle.state().boss) { expect(plan.defeats).toBe(true); expect(plan.gathered).toBeUndefined(); if (more > 0) kills++; continue; }
        if (more > 0) { expect(plan.gathered).toEqual({ cards: more, full: down }); some++; if (down) falls++; } else { expect(plan.gathered).toBeUndefined(); none++; }
      }
    }
    expect(some).toBeGreaterThan(40); expect(none).toBeGreaterThan(0); expect(falls).toBeGreaterThan(0); expect(kills).toBeGreaterThan(0);
  }, 30_000);
  it('其他首領的預覽從來沒有這一欄', () => {
    for (const boss of ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'dragon'] as const) { const other = createBattle(setup(2, 3, boss)); for (const [a, b] of pairs(other, 0).slice(0, 10)) expect(other.previewPair(0, a, b)!.gathered, boss).toBeUndefined(); expect(gatherOf(boss)).toBeUndefined(); }
  }, 30_000);
});

it('墜落後橫條寫的合擊點數，和收招時真的打出來的一樣，幾個人出戰都對', () => {
  const crews = new Set<number>();
  for (let crew = 1; crew <= 4; crew++) for (let seed = 1; seed <= 6; seed++) {
    const battle = createBattle(setup(crew, seed, 'thunder', true)); let said: string | null = null;
    for (const entry of battle.advance(60_000)) {
      if (entry.type !== 'settle') continue;
      const hit = entry.steps.find(step => step.kind === 'team-hit'); if (!hit || hit.kind !== 'team-hit') continue;
      expect(hit.points).toBe(combo({ rows: Array(crew) } as never)); said = String(hit.points); crews.add(crew); break;
    }
    if (said) { const state = createBattle(setup(crew, seed)).state(); state.encounter.flags.grounded = 1; expect(mechanic!.progress!(state, 0)!.text).toContain(`＋${said}`); expect(mechanic!.stance!(state)).toBe('fallen'); }
  }
  expect([...crews].sort()).toEqual([1, 2, 3, 4]);
}, 30_000);

it('標記、預覽和唸出來的字：會湊滿的才寫墜落', () => {
  expect(gatherMark(way, { cards: 2, full: false })).toMatch(/2<\/span>$/); expect(gatherMark(way, { cards: 2, full: false })).not.toContain('墜落');
  expect(gatherMark(way, { cards: 2, full: true })).toContain('墜落！'); expect(gatherTag(way, { cards: 3, full: false })).toContain('補 3'); expect(gatherTag(way, { cards: 3, full: false }, true)).not.toContain('補');
  expect([gatherSaid(way, { cards: 1, full: false }), gatherSaid(way, { cards: 1, full: true })]).toEqual(['補 1 張共鳴', '湊滿共鳴，會墜落']);
});

describe('兩種站法的動作都齊', () => {
  it('墜落、再飛起來、待機、受擊、四招、三次換階和倒下，趴著時都有自己的版本', () => {
    expect(set).toBe('thunder'); expect(Object.keys(crown!)).toEqual(expect.arrayContaining(['idle', 'fallen', 'calm']));
    for (const id of ['', '-in', '-out', '-hurt', '-evolve-2', '-evolve-3', '-evolve-4', '-defeat', ...Object.values(strikes).map(({ action }) => '-' + action)]) expect(thunder.actions, 'fallen' + id).toHaveProperty(['fallen' + id]);
    expect(thunder.actions['fallen-in']!.next).toBe('fallen'); expect(thunder.actions['fallen-out']!.next).toBe('idle');
  });
  it('兩套身體同一刻只看得到一套，換的那一刻蓋在白光裡', () => {
    for (const [id, { keys }] of Object.entries(thunder.actions)) {
      const at = (name: string, t: number) => { const list = keys![name] ?? [[0, 1]], n = list.findIndex(([when]) => when > t); return n < 0 ? list.at(-1)! : list[Math.max(0, n - 1)]!; };
      const moves = (keys!['body.s'] ?? []).filter(([, v], i, all) => i && v !== all[i - 1]![1]).map(([t]) => t);
      for (let t = 0; t <= 6.6; t += .1) if (!moves.some(m => Math.abs(m - t) < .02)) expect([0, 1], `${id} ${t.toFixed(1)}`).toContain(at('body.s', t)[1]);
      for (const t of [...moves.map(m => m + .01), 0]) expect(at('body.s', t)[1] + at('low-body.s', t)[1], `${id} ${t}`).toBe(1);
    }
  });
});

it('夥伴的話：四個人各有一句，不超過 16 個字；用到的圖都在', () => {
  for (const { say } of mechanic!.tips!) for (const hero of heroIds as readonly Hero[]) { expect(say[hero].length).toBeGreaterThan(4); expect(say[hero].length).toBeLessThanOrEqual(16); }
  for (const id of ['scenes/harbor-foe-thunder', 'bosses/thunder-calm', 'bosses/thunder-card', 'bosses/thunder', 'bosses/thunder-show', 'scenes/thunder-plate', 'scenes/thunder-mask', 'scenes/thunder-props']) expect(assets.has(id), id).toBe(true);
});

it('幾個人同時出招，晚打中的刀帶著舊的共鳴：同一波不倒退，下一波和重來才從頭算', () => {
  const state = (wave: number, counts: number[], grounded: number) => ({ wave, encounter: { counts, flags: { grounded } } }) as unknown as ReturnType<Battle['state']>, steady = new Steady('thunder');
  const seen = (...now: Parameters<typeof state>) => { const { encounter } = steady.read(state(...now)); return [encounter.counts, encounter.flags.grounded]; };
  expect(seen(1, [1, 0], 0)).toEqual([[1, 0], 0]);
  expect(seen(1, [1, 2], 1)).toEqual([[1, 2], 1]);
  expect(seen(1, [2, 0], 0)).toEqual([[2, 2], 1]);
  expect(seen(2, [0, 0], 0)).toEqual([[0, 0], 0]);
  seen(2, [2, 2], 1); steady.reset();
  expect(seen(2, [0, 0], 0)).toEqual([[0, 0], 0]);
  // 其他首領原封不動
  const crab = state(1, [1], 0); expect(new Steady('crab').read(crab)).toBe(crab);
});
