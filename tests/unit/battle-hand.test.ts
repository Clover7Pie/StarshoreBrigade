import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createBattle, resumeBattle, type Battle, type BattleSetup } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { PairBook } from '../../src/game/battle/pairs';
import { holdTime, Picker } from '../../src/game/battle/picker';
import { BattleSession } from '../../src/game/battle/session';

describe('手勢途中戰況改變', () => {
  let hand: number[], sent: number[][], picker: Picker;
  beforeEach(() => {
    vi.useFakeTimers();
    hand = [1, 2, 3, 4]; sent = [];
    picker = new Picker({
      has: id => hand.includes(id), can: (a, b) => a !== b && hand.includes(a) && hand.includes(b), print: () => hand.join(),
      commit: (a, b) => { sent.push([a, b]); return true; }, changed: () => {},
    });
    picker.tap(1);
  });
  afterEach(() => { vi.useRealTimers(); });

  test('按住預覽時手牌變了：預覽立刻關掉，放開不出招，之後能正常操作', () => {
    picker.down(2); vi.advanceTimersByTime(holdTime);
    expect(picker).toMatchObject({ mode: 'hold', target: 2 });
    hand = [1, 2, 4];
    picker.sync();
    expect(picker.target).toBeNull();
    picker.move(4, true);
    expect(picker.target).toBeNull();
    picker.up();
    expect(picker).toMatchObject({ mode: 'idle', pick: 1, target: null });
    expect(sent).toEqual([]);
    picker.tap(2);
    expect(sent).toEqual([[1, 2]]);
  });
  test.each(['hold', 'drag'] as const)('手牌剛變就放開、還沒來得及同步，也不出招、不留預覽：%s', mode => {
    picker.down(2);
    if (mode === 'hold') vi.advanceTimersByTime(holdTime); else picker.move(3, true);
    expect(picker.mode).toBe(mode);
    expect(picker.target).not.toBeNull();
    hand = [1, 2, 3];
    picker.up();
    expect(picker.target).toBeNull();
    expect(sent).toEqual([]);
  });
});

const setup: BattleSetup = { boss: 'crab', seed: 5, freeControl: true, seats: [{ hero: 'chidori', weapon: 'crab', cpu: false }, { hero: 'homura', cpu: false }] };
/** 首領只剩一點血的開場，隊友一出手就會改變哪一對能打倒首領。 */
function nearlyDown(boss: number): Battle {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
}
const pairsOf = (battle: Battle, seat: number) => {
  const { hand } = battle.state().rows[seat]!;
  return hand.flatMap((_, a) => hand.flatMap((_, b) => b > a && !battle.refusal({ kind: 'pair', seat, indices: [a, b] }) ? [[a, b] as const] : []));
};

test('隊友出手後，背景會重算配對結果，提示不沿用舊答案', () => {
  let changed = 0;
  for (const boss of [8, 10, 12]) {
    const battle = nearlyDown(boss), session = new BattleSession(battle), book = new PairBook(session, 0);
    session.start(); session.resume('cast');
    const all = () => { for (let i = 0; i < 500 && book.best() === undefined; i++) book.work(50, null); return pairsOf(battle, 0).map(([a, b]) => book.peek(a, b)); };
    const before = all();
    expect(session.command({ kind: 'pair', seat: 1, indices: [...pairsOf(battle, 1)[0]!] })).toBe(true);
    if (!battle.state().boss) continue;
    book.work(0, null);
    const after = all();
    expect(after).toEqual(pairsOf(battle, 0).map(([a, b]) => battle.previewPair(0, a, b)));
    if (JSON.stringify(before.map(item => item!.defeats)) !== JSON.stringify(after.map(item => item!.defeats))) changed++;
  }
  expect(changed).toBeGreaterThan(0);
});

test('回到同一個戰鬥畫面不會重播開場，戰況維持原樣', () => {
  const battle = createBattle(setup), session = new BattleSession(battle), seen: string[] = [];
  session.on(cue => seen.push(cue.kind));
  session.start(); session.resume('cast');
  session.command({ kind: 'pair', seat: 0, indices: [...pairsOf(battle, 0)[0]!] });
  for (let i = 0; i < 400; i++) session.tick(50);
  const waves = seen.filter(kind => kind === 'wave').length;
  session.start(); session.tick(16);
  expect(seen.filter(kind => kind === 'wave').length).toBe(waves);
  expect(session.holding('cast')).toBe(false);
  expect(session.shown).toEqual(battle.state());
});
