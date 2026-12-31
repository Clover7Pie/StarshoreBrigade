import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, restoreBattle, type Battle, type BattleSetup } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { battleOf } from '../../src/game/bosses/battle';
import { AidBook } from '../../src/game/battle/aid';
import { waitingSaid, moreThan, pullsOf, threadsOf, tugOf, webOf } from '../../src/game/battle/show/web';
import { plainKnot } from '../../src/game/battle/show/knots';
import { heroIds, type Hero } from '../../src/hunt/heroes';
import type { BossId } from '../../src/hunt/roster';

const { mechanic, strikes, set } = battleOf('silk'), web = webOf('silk')!;
const setup = (crew: number, seed: number, boss: BossId = 'silk', cpu = false): BattleSetup => ({ boss, seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu })) });
/** 從首領剩這麼多血開始。 */
const wounded = (at: BattleSetup, boss: number): Battle => {
  const { data } = JSON.parse(createBattle(at).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
};
/** 四種階段輪著來，人數也輪著來；每九場有一場只剩一點血。 */
const make = (n: number) => { const at = setup(1 + n % 4, n); return n % 3 ? wounded(at, n % 9 === 4 ? 6 : [0, 100, 25][n % 3]! * (1 + n % 4)) : createBattle(at); };
const pairs = (battle: Battle, seat: number) => battle.state().rows[seat]!.hand.flatMap((_, a, hand) => hand.flatMap((_, b) => b > a && battle.refusal({ kind: 'pair', seat, indices: [a, b] }) === null ? [[a, b] as const] : []));

describe('預覽說帶動了誰、幾連', () => {
  it('和真的打下去一樣；沒帶動、或這一下就打倒了都不寫', () => {
    let some = 0, none = 0, kills = 0, alone = 0;
    for (let n = 1; n <= 48; n++) {
      const first = make(n), before = first.state(), threads = threadsOf(before);
      for (const [a, b] of pairs(first, 0).filter((_, i) => i % 4 === n % 4)) {
        const plan = first.previewPair(0, a, b)!, battle = make(n), { show } = battle.command({ kind: 'pair', seat: 0, indices: [a, b] });
        const real = show.flatMap(entry => entry.type === 'move' && entry.act === 'linked' ? [{ seat: entry.seat, chain: entry.steps.filter(step => step.kind === 'hit').length }] : []);
        const pulls = pullsOf(threads, before.rows[0]!.hand, plan);
        if (!battle.state().boss) { expect(plan.defeats).toBe(true); expect(plan.linked).toBeUndefined(); expect(pulls.seats).toEqual([]); expect(pulls.links.size).toBe(0); expect(moreThan(threads, 0, before.rows[0]!.hand[a]!.id, plan)).toEqual([]); if (real.length) kills++; continue; }
        expect(plan.linked?.map(({ seat, chain }) => ({ seat, chain })) ?? []).toEqual(real);
        expect(plan.linkedSeats).toEqual(real.map(({ seat }) => seat));
        if (!real.length) { none++; continue; }
        some++; if (before.rows.length < 2) alone++;
        // 每一次帶動都找得到是哪條絲，人和連數一個不漏。
        expect(pulls.links.size).toBe(real.length);
        expect(pulls.seats.flatMap(({ seat, chains }) => chains.map(() => seat)).sort()).toEqual(real.map(({ seat }) => seat).sort());
        expect(pulls.seats.flatMap(({ chains }) => chains).reduce((sum, chain) => sum + chain, 0)).toBe(real.reduce((sum, { chain }) => sum + chain, 0));
      }
    }
    expect(some).toBeGreaterThan(60); expect(none).toBeGreaterThan(20); expect(kills).toBeGreaterThan(0); expect(alone).toBeGreaterThan(5);
  }, 60_000);
  it('援護斬走另一條路，寫的也和真的斬下去一樣', () => {
    let some = 0;
    for (let seed = 1; seed <= 60 && some < 12; seed++) {
      const mates = setup(4, seed, 'silk', true), at = { ...mates, seats: mates.seats.map((seat, i) => ({ ...seat, cpu: i > 0 })) }, battle = wounded(at, 100);
      // 自己配完、有隊友守住了，才能請人援護
      for (let i = 0; i < 80 && battle.refusal({ kind: 'aid', seat: 0, indices: [0] }); i++) {
        const [indices] = pairs(battle, 0);
        if (!indices || !battle.command({ kind: 'pair', seat: 0, indices }).accepted) battle.advance(100);
      }
      if (battle.refusal({ kind: 'aid', seat: 0, indices: [0] })) continue;
      const book = new AidBook({ battle, version: 1 }, at);
      battle.state().rows[0]!.hand.forEach((_, index) => {
        const plan = book.read(0, index), trial = restoreBattle(battle.snapshot()), { show } = trial.command({ kind: 'aid', seat: 0, indices: [index] });
        const real = show.flatMap(entry => entry.type === 'move' && entry.act === 'linked' ? [[entry.seat, entry.steps.filter(step => step.kind === 'hit').length]] : []);
        expect(plan?.linked?.map(({ seat, chain }) => [seat, chain]) ?? []).toEqual(trial.state().boss ? real : []);
        if (real.length) some++;
      });
    }
    expect(some).toBeGreaterThan(3);
  }, 60_000);
  it('其他首領的預覽從來沒有這一欄', () => {
    for (const boss of ['crab', 'stone', 'forest', 'lava', 'frost', 'sand', 'thunder', 'dragon'] as const) { const other = createBattle(setup(2, 3, boss)); expect(webOf(boss)).toBeUndefined(); for (const [a, b] of pairs(other, 0).slice(0, 10)) expect(other.previewPair(0, a, b)!.linked, boss).toBeUndefined(); }
  }, 30_000);
});

describe('哪條絲連著誰', () => {
  it('每一階的絲比階數多一條以內，兩端都查得到，同一張牌不會有兩條', () => {
    for (let n = 1; n <= 24; n++) {
      const state = make(n).state(), threads = threadsOf(state), ends = [...threads.values()].flat();
      expect(threads.size).toBe(state.attack.form + 1);
      for (const pair of threads.values()) { expect(pair).toHaveLength(2); if (state.rows.length > 1) expect(pair[0]!.seat).not.toBe(pair[1]!.seat); }
      expect(new Set(ends.map(({ id }) => id)).size).toBe(ends.length);
    }
  });
  it('候選的牌只標比第一張多帶動到的人：第一張自己連著的那位不重複標', () => {
    const threads = new Map([[1, [{ seat: 0, id: 1, color: 0 }, { seat: 2, id: 41, color: 1 }]], [2, [{ seat: 0, id: 5, color: 0 }, { seat: 3, id: 61, color: 2 }]]]);
    const plan = { defeats: false, linked: [{ seat: 2, chain: 1, cards: [41] }, { seat: 3, chain: 2, cards: [61, 62] }] };
    expect(moreThan(threads, 0, 1, plan)).toEqual([3]);
    expect(moreThan(threads, 0, 9, plan)).toEqual([2, 3]);
    expect(moreThan(threads, 0, 1, { ...plan, defeats: true })).toEqual([]);
    expect(moreThan(threads, 0, 1, undefined)).toEqual([]);
    expect(tugOf(threads, { seat: 3, cards: [61, 62] }, id => id === 5)).toMatchObject({ link: 2, from: { seat: 0 }, to: { seat: 3 } });
    expect(tugOf(threads, { seat: 3, cards: [61, 62] }, () => false)).toBeNull();
    // 同一個人被帶動兩次：兩個連數都留著
    const twice = pullsOf(new Map([[1, threads.get(1)!], [2, [{ seat: 0, id: 5, color: 0 }, { seat: 2, id: 42, color: 2 }]]]), [{ id: 1 }, { id: 5 }, { id: 7 }], { hand: [{ id: 7, color: 0, mark: null }], defeats: false, linked: [{ seat: 2, chain: 1, cards: [41] }, { seat: 2, chain: 3, cards: [42] }] });
    expect(twice.seats).toEqual([{ seat: 2, link: 1, chains: [1, 3] }]); expect([...twice.links]).toEqual([1, 2]);
  });
});

it('四條絲的顏色和線的樣子都不同；說明頁畫的是絲結，不印編號', () => {
  expect(web.silk).toHaveLength(4);
  for (const part of [0, 1] as const) expect(new Set(web.silk.map(look => look[part])).size).toBe(4);
  const knots = [1, 2, 3, 4].map(link => plainKnot(web, link)); expect(new Set(knots.map(text => text.match(/<path d="([^"]+)"/)![1])).size).toBe(4);
  for (const text of knots) expect(text).not.toMatch(/[①②③④]/);
});

it('四招、戰場和要用的圖都在；夥伴的話每人一句，不超過 16 個字，不提編號', () => {
  expect(set).toBe('silk'); expect(Object.keys(strikes)).toEqual(['silk1', 'silk2', 'silk3', 'silk4']);
  for (const { say } of mechanic!.tips!) for (const hero of heroIds as readonly Hero[]) { expect(say[hero].length).toBeGreaterThan(4); expect(say[hero].length).toBeLessThanOrEqual(16); expect(say[hero]).not.toMatch(/編號|同號|[①②③④]/); }
  for (const id of ['scenes/harbor-foe-silk', 'bosses/silk-calm', 'bosses/silk-card', 'bosses/silk', 'scenes/silk-plate', 'scenes/silk-mask', 'scenes/silk-props']) expect(assets.has(id), id).toBe(true);
});

it('先記著的牌寫清楚在等誰：替隊友選的時候等的是玩家自己', () => {
  const nameOf = () => '雪乃';
  expect(waitingSaid(0, 0, null, nameOf)).toBe('等援護選完，這張就會消');
  expect(waitingSaid(2, 0, 2, nameOf)).toBe('選完要斬的牌，這張就會消');
  expect(waitingSaid(2, 0, null, nameOf)).toBe('等雪乃那邊援護完，這張就會消');
});
