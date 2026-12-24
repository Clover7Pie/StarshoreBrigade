import { describe, expect, test } from 'vitest';
import { type Battle, createBattle } from '../../src/game/core';
import { AidBook } from '../../src/game/battle/aid';
import { standing } from '../../src/game/battle/facts';
import { defaultSetup } from '../../src/game/battle/request';
import { BattleSession } from '../../src/game/battle/session';

/** 玩家先不動，等隊友都打完。這些種子會有人沒守住、等人援護。 */
const waiting = (seed: number) => {
  const setup = { ...defaultSetup, seed, freeControl: true }, battle = createBattle(setup);
  battle.advance(15_000);
  return { setup, battle, book: new AidBook(new BattleSession(battle), setup) };
};
const list = (battle: Battle, seat: number) => battle.state().rows[seat]!.hand.map(card => card.id + ':' + card.color).join();

describe('援護斬的預覽', () => {
  test.each([[102, 2], [225, 1], [225, 3]])('種子 %i 的席位 %i：每一張的預覽都和真的斬下去一樣，而且不動到原本的戰況', (seed, seat) => {
    const { battle, book } = waiting(seed), before = JSON.stringify(battle.snapshot()), count = battle.state().rows[seat]!.hand.length;
    expect(book.needs(seat)).toBe(true);
    while (book.work(seat, count, 0)) { /* 每次算一張 */ }
    expect(JSON.stringify(battle.snapshot())).toBe(before);
    for (let index = 0; index < count; index++) {
      const plan = book.peek(seat, index)!, real = waiting(seed), { show } = real.battle.command({ kind: 'aid', seat, indices: [index] });
      const move = show.find(entry => entry.type === 'move')!, now = standing(real.setup, real.battle.state(), seat);
      expect(plan.chain).toBe(move.steps.filter(step => step.kind === 'hit').length);
      expect(plan.hand.map(card => card.id + ':' + card.color).join()).toBe(list(real.battle, seat));
      expect(plan).toMatchObject(now);
    }
  });
});

describe('誰在等援護', () => {
  test('隊友還有護符可用時不算，用完還是守不住才算；算過之後她真的沒有自己解決', () => {
    let warded = 0, waited = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const setup = { ...defaultSetup, seed, freeControl: true }, battle = createBattle(setup), session = new BattleSession(battle), book = new AidBook(session, setup);
      for (let step = 0; step < 60 && !battle.state().rows.slice(1).every(row => row.state !== 'free'); step++) { session.tick(150); }
      for (const seat of [1, 2, 3]) {
        if (battle.refusal({ kind: 'aim', seat })) continue;
        const needs = book.needs(seat), had = battle.state().rows[seat]!.ward, later = createBattle(setup);
        later.advance(battle.time + 1_000);
        const has = later.state().rows[seat]!.ward;
        if (needs) { waited++; expect(has).toBe(had); } else if (had && !has) warded++;
      }
    }
    expect(warded).toBeGreaterThan(0);
    expect(waited).toBeGreaterThan(0);
  });
});

test('接手只換操作的人：規則時間不動，正在出招的不會被打斷', () => {
  const battle = createBattle({ ...defaultSetup, seed: 225, freeControl: true }), session = new BattleSession(battle);
  session.start(); session.resume('cast');
  while (!session.acting.size) session.tick(50);
  const [seat] = session.acting, { time } = battle, before = battle.state();
  expect(battle.state().busySeats).toContain(seat);
  expect(session.command({ kind: 'takeover', seat: seat! })).toBe(true);
  expect(session.command({ kind: 'delegate', seat: 0 })).toBe(true);
  expect(battle.time).toBe(time);
  expect(battle.state()).toEqual({ ...before, manualSeats: [seat] });
  for (let i = 0; i < 100 && session.acting.has(seat!); i++) session.tick(50);
  // 演完就停下來等玩家，原本的 1P 由電腦接著打。
  const pairs = battle.state().rows[seat!]!.pairs;
  for (let i = 0; i < 100; i++) session.tick(50);
  expect(battle.state().rows[seat!]!.pairs).toBe(pairs);
  expect(battle.state().rows[0]!.pairs).toBeLessThan(2);
});
