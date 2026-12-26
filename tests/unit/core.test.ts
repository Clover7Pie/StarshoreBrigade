import { describe, expect, test } from 'vitest';
import {
  applyChange, applyEntry, createBattle, describeMechanic, restoreBattle,
  type Battle, type BattleSetup, type BattleSnapshot, type BattleState, type Command, type Entry, type TimedCommand, type Watch,
} from '../../src/game/core';
import { cpuStyles } from '../../src/hunt/cpu-styles';
import { heroIds } from '../../src/hunt/heroes';
import { passiveIds } from '../../src/hunt/passives';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { cascade, swords } from '../../src/hunt/rules';

// 新戰鬥核心的對外行為。和舊版是否逐筆相同由 core-baseline.test.mjs 比對。
const crews = [1, 2, 3, 4];
const everyBoss = bossIds.flatMap(boss => crews.map(crew => [boss, crew] as const));
const pick = <T>(list: readonly T[], n: number) => list[n % list.length];
// 同一局的角色、劍、被動和風格依序輪替，奇數席由玩家操作。
function setupFor(boss: BossId, crew: number, seed: number, manual = true): BattleSetup {
  return { boss, seed, seats: Array.from({ length: crew }, (_, i) => {
    const n = seed + bossIds.indexOf(boss) * 4 + i;
    return { hero: pick(heroIds, n), weapon: pick(Object.keys(swords), n), passive: pick(passiveIds, n + seed),
      style: pick(Object.keys(cpuStyles), n), cpu: !(manual && i % 2 === 0) };
  }) };
}
const actions: Command['kind'][] = ['active', 'ward', 'pair', 'finish', 'settle'];
// 只看戰況選出下一道指令，同樣的戰況一定選同樣的指令。不成立的交給核心拒絕。
function nextCommand(battle: Battle) {
  const state = battle.state();
  if (state.phase !== 'play') return null;
  for (const seat of state.manualSeats) {
    if (state.busySeats.includes(seat) || !['free', 'offer'].includes(state.rows[seat].state)) continue;
    const { cards } = state.rows[seat], pairs = cards.flatMap((_, a) => cards.slice(a + 1).map((_, i) => [a, a + 1 + i]));
    pairs.sort((x, y) => cascade(cards, y[0], y[1]).length - cascade(cards, x[0], x[1]).length);
    for (const kind of actions) for (const indices of kind === 'pair' ? pairs : [[]]) {
      const command = { kind, seat, indices } as Command, result = battle.command(command);
      if (result.accepted) return { command, show: result.show };
    }
  }
  return null;
}
type Log = { show: Entry[]; commands: TimedCommand[] };
/** 打完整場。between 在每次推進前後呼叫，可以換成另一份戰況接著打。 */
function finish(battle: Battle, { between = (now: Battle) => now, waveLimit = 12, log = { show: [...battle.opening], commands: [] } as Log } = {}) {
  for (let turn = 0; turn < 20_000; turn++) {
    battle = between(battle);
    const chosen = nextCommand(battle);
    if (chosen) { log.show.push(...chosen.show); log.commands.push({ ...chosen.command, at: battle.time }); continue; }
    const { phase, wave } = battle.state();
    if (phase === 'end') {
      const next = wave < waveLimit ? battle.command({ kind: 'next' }) : { accepted: false, show: [] };
      if (!next.accepted) return { state: battle.state(), report: battle.report('finish'), time: battle.time, ...log };
      log.show.push(...next.show); log.commands.push({ kind: 'next', at: battle.time });
      continue;
    }
    if (battle.nextIn === null) throw Error('戰鬥停住了');
    log.show.push(...battle.advance());
  }
  throw Error('打不完');
}
const still = ({ busySeats, ...state }: BattleState) => state;
const text = (value: unknown) => JSON.stringify(value);

describe('演出清單', () => {
  test.each(everyBoss)('%s %i 人只憑演出清單和起始戰況，重建出每一步之後的戰況', (boss, crew) => {
    let shown: BattleState | undefined, steps = 0;
    const kinds = new Set<string>();
    const watch: Watch = { step(step) {
      steps++; kinds.add(step.kind);
      const before = shown!;
      shown = applyChange(before, step.change);
      expect(still(shown)).toEqual(still(battle.state()));
      if (step.kind !== 'hit') return;
      // 消掉的牌、傷害和首領扣血對得上這一步的變化。
      const [change] = step.change.seats, row = before.rows[change.seat];
      expect(step.cards.map(card => ({ id: card.id, color: card.color }))).toEqual(step.cards.map(({ slot }) => ({ id: row.hand[slot].id, color: row.hand[slot].color })));
      const gone = new Set(step.cards.map(card => card.slot));
      expect(shown.rows[change.seat].cards).toEqual(row.cards.filter((_, i) => !gone.has(i)));
      expect(before.boss - shown.boss).toBe(Math.min(before.boss, step.blow.points));
      expect(step.blow.damage.reduce((sum, n) => sum + n, step.blow.fixed)).toBe(step.blow.points);
      expect(step.impact).toBeLessThanOrEqual(step.length);
    } };
    const battle: Battle = createBattle(setupFor(boss, crew, 3), watch);
    shown = battle.state();
    // 換波、結算完成和換手不屬於任何一步，由清單的段落帶入。
    const between = (now: Battle) => { expect(still(shown!)).toEqual(still(now.state())); return now; };
    const original = { command: battle.command, advance: battle.advance };
    const absorb = (show: Entry[]) => { for (const entry of show) if (!('steps' in entry)) shown = applyEntry(shown!, entry); return show; };
    battle.command = command => { const result = original.command(command); absorb(result.show); return result; };
    battle.advance = ms => absorb(original.advance(ms));
    const { show, state } = finish(battle, { between, waveLimit: 6 });
    expect(steps).toBeGreaterThan(20);
    expect(kinds).toContain('loss');
    // 從頭套用整份清單，也得到最後的戰況。
    expect(still(show.reduce(applyEntry, show[0].type === 'wave' ? show[0].state : shown))).toEqual(still(state));
  });

  test('每一步標出規則時間的起點與長度，同一席的出招前後相接', () => {
    const { show } = finish(createBattle(setupFor('silk', 4, 5)));
    const until = new Map<number, number>();
    for (const entry of show) {
      if (!('steps' in entry)) continue;
      let at = entry.at;
      for (const step of entry.steps) { expect(step.at).toBe(at); at += step.length; }
      expect(at).toBe(entry.at + entry.length);
      if (entry.type !== 'move') continue;
      expect(entry.at).toBeGreaterThanOrEqual(until.get(entry.seat) ?? 0);
      until.set(entry.seat, at);
    }
    expect(show.filter(entry => entry.type === 'move' && entry.act === 'linked').length).toBeGreaterThan(0);
  });

  test('開波附上首領的取牌路徑，換階與合力破月都寫在清單裡', () => {
    const steps = [1, 2, 3].flatMap(seed => finish(createBattle(setupFor('dragon', 3, seed))).show)
      .flatMap(entry => 'steps' in entry ? entry.steps : []);
    expect(steps.some(step => step.kind === 'evolve' && step.to > step.from)).toBe(true);
    expect(steps.some(step => (step.kind === 'hit' || step.kind === 'pursuit') && step.moon?.kind === 'break')).toBe(true);
    const [opening] = createBattle(setupFor('dragon', 3, 1)).opening;
    if (opening.type !== 'wave') throw Error('第一段應該是開波');
    const { cast, state } = opening;
    expect(cast.dest.map(ids => ids.map(i => cast.source[i]))).toEqual(state.rows.map(row => row.cards));
    expect(cast.left).toEqual(state.rivalCards);
  });

  test('首領機制的說明只看傳入的戰況', () => {
    const { state } = finish(createBattle(setupFor('thunder', 2, 1)), { waveLimit: 1 });
    expect(describeMechanic('thunder', state)).toMatchObject({ stage: expect.stringMatching(/airborne|grounded/), hint: expect.stringContaining('/') });
    expect(describeMechanic('lava', createBattle(setupFor('lava', 2, 1)).state()).lanes[0]).toContain('炸彈 1 顆');
  });
});

describe('收招結算', () => {
  test.each(['crab', 'dragon', 'lava', 'thunder'] as const)('%s 全員收招的那一刻就算完，之後只剩等待', boss => {
    const battle = createBattle(setupFor(boss, 3, 2, false));
    let show: Entry[] = [];
    while (!show.some(entry => entry.type === 'settle')) show = battle.advance();
    const settle = show.find(entry => entry.type === 'settle')!;
    const settled = battle.state();
    expect(settled.phase).toBe('busy');
    expect(settle.steps.map(step => step.kind)).toEqual(expect.arrayContaining(['gather', 'loss']));
    expect(battle.nextIn).toBe(settle.length);
    // 等待期間不收指令。
    for (const kind of ['next', 'retry', 'keep-aid'] as const) expect(battle.command({ kind }).accepted).toBe(false);
    expect(battle.advance(settle.length - 1)).toEqual([]);
    const [end] = battle.advance(1);
    expect(end).toMatchObject({ type: 'end', report: { event: 'progress' } });
    expect(battle.state()).toEqual({ ...settled, phase: 'end' });
  });
});

describe('規則時間', () => {
  // 只有電腦席位時，不管畫面多久更新一次、中途停多久，事件與時刻都相同。
  test.each(bossIds)('%s 用不同的更新間隔推進，演出清單逐筆相同', boss => {
    const play = (gap: (turn: number) => number) => {
      const battle = createBattle(setupFor(boss, 4, 4, false)), show = [...battle.opening];
      for (let turn = 0; battle.state().wave < 3 && turn < 100_000; turn++) {
        if (battle.state().phase === 'end') {
          const next = battle.command({ kind: 'next' });
          if (!next.accepted) break;
          show.push(...next.show);
        }
        // 每波結束時停在同一刻，換波的時刻才會相同。
        const left = battle.nextIn!, ms = gap(turn);
        show.push(...battle.advance(battle.state().phase === 'busy' ? left : ms));
        if (battle.state().phase === 'end') { const { time } = battle; battle.advance(Math.ceil(time / 5000) * 5000 - time); }
      }
      return text(show);
    };
    const frame = play(() => 16);
    expect(play(() => 125)).toBe(frame);
    expect(play(turn => [1, 40, 7, 300, 16][turn % 5])).toBe(frame);
  });

  test('沒有推進就什麼都不會發生', () => {
    const battle = createBattle(setupFor('crab', 4, 1, false)), before = battle.state();
    expect(battle.advance(0)).toEqual([]);
    expect(battle.state()).toEqual(before);
    expect(battle.time).toBe(0);
  });

  test('推進的時間不是有限數字就報錯，戰鬥還能繼續', () => {
    const battle = createBattle(setupFor('crab', 2, 1, false)), before = battle.snapshot();
    for (const ms of [NaN, Infinity, -Infinity]) expect(() => battle.advance(ms)).toThrow('有限的數字');
    expect(battle.snapshot()).toEqual(before);
    expect(() => restoreBattle(before, [{ kind: 'next' } as TimedCommand])).toThrow('有限的數字');
    expect(finish(battle).state.phase).toBe('end');
  });
});

describe('快照', () => {
  const stored = (battle: Battle) => JSON.parse(JSON.stringify(battle.snapshot())) as BattleSnapshot;
  test.each(everyBoss)('%s %i 人在途中多次存下再還原，打完的結果和沒中斷相同', (boss, crew) => {
    const setup = setupFor(boss, crew, 6), whole = finish(createBattle(setup), { waveLimit: 4 });
    let turn = 0;
    const moments = new Set<string>();
    const between = (battle: Battle) => {
      const { phase, busySeats } = battle.state();
      if (turn++ % 7 && phase !== 'busy') return battle;
      moments.add(phase === 'play' && busySeats.length ? 'acting' : phase);
      const next = restoreBattle(stored(battle));
      expect(next.state()).toEqual(battle.state());
      expect(next.time).toBe(battle.time);
      return next;
    };
    const resumed = finish(createBattle(setup), { between, waveLimit: 4 });
    expect([...moments]).toEqual(expect.arrayContaining(['play', 'acting', 'busy']));
    expect(text(resumed)).toBe(text(whole));
  });

  test.each(bossIds.map((boss, i) => [boss, 1 + i % 4] as const))('%s %i 人重試到一半存下再還原，抽牌與技能抽選接在原來的位置', (boss, crew) => {
    const play = (resume: boolean) => {
      let retried = false, turn = 0;
      return finish(createBattle(setupFor(boss, crew, 8)), { waveLimit: 4, between(now) {
        if (now.state().phase === 'end' && !retried) retried = now.command({ kind: 'retry' }).accepted;
        return resume && retried && turn++ % 5 === 0 ? restoreBattle(stored(now)) : now;
      } });
    };
    expect(text(play(true).report)).toBe(text(play(false).report));
  });

  test('用波初快照加上之後的指令，重現同一局', () => {
    for (const boss of bossIds) {
      const battle = createBattle(setupFor(boss, 3, 9)), snapshot = stored(battle);
      const { commands, state, time } = finish(battle, { waveLimit: 3 });
      const rebuilt = restoreBattle(snapshot, commands);
      rebuilt.advance(time - rebuilt.time);
      expect(rebuilt.state()).toEqual(state);
    }
  });

  // 好幾席常在同一毫秒播完。指令只記時刻，重做時必須停在同一個先後順序。
  test.each(bossIds)('%s 每次停下時，用波初快照重做到同一刻，戰況與排程都相同', boss => {
    const battle = createBattle(setupFor(boss, 3, 2)), snapshot = stored(battle), log: Log = { show: [], commands: [] };
    let checked = 0;
    finish(battle, { waveLimit: 2, log, between(now) {
      expect(now.nextIn).not.toBe(0);
      const rebuilt = restoreBattle(snapshot, log.commands);
      rebuilt.advance(now.time - rebuilt.time);
      expect(text(rebuilt.snapshot())).toBe(text(now.snapshot()));
      checked++;
      return now;
    } });
    expect(checked).toBeGreaterThan(10);
  });

  test('版本不符的快照不能還原', () => {
    const snapshot = stored(createBattle(setupFor('crab', 1, 1)));
    expect(() => restoreBattle({ ...snapshot, version: 0 })).toThrow('版本不符');
  });
});

describe('指令', () => {
  test('不成立的指令不改變戰況，也不影響之後的結果', () => {
    const wrong: Command[] = [
      { kind: 'pair', seat: 0, indices: [0, 0] }, { kind: 'pair', seat: 0, indices: [0, 99] }, { kind: 'pair', seat: 0, indices: [] },
      { kind: 'pair', seat: 9, indices: [0, 1] }, { kind: 'aid', seat: 0, indices: [0] }, { kind: 'aim', seat: 0 },
      { kind: 'finish', seat: 0 }, { kind: 'finish', seat: 1 }, { kind: 'continue', seat: 0 }, { kind: 'settle', seat: 0 }, { kind: 'ward', seat: 0 },
      { kind: 'takeover', seat: 0 }, { kind: 'delegate', seat: 0 }, { kind: 'delegate', seat: 1 }, { kind: 'next' }, { kind: 'keep-aid' },
    ];
    const tried = createBattle(setupFor('forest', 3, 1)), plain = createBattle(setupFor('forest', 3, 1));
    for (const command of wrong) {
      const before = tried.snapshot();
      expect(tried.command(command), command.kind).toEqual({ accepted: false, show: [] });
      expect(tried.snapshot()).toEqual(before);
    }
    expect(text(finish(tried))).toBe(text(finish(plain)));
  });

  test('戰況是複本，改動它不影響戰鬥', () => {
    const battle = createBattle(setupFor('frost', 2, 1)), copy = battle.state();
    copy.rows[0].hand[0].color = 9; copy.rivalCards.length = 0; copy.encounter.flags.x = 1;
    expect(battle.state()).toEqual(createBattle(setupFor('frost', 2, 1)).state());
  });

  test('演出清單是複本，就地改動它不影響之後的清單', () => {
    const wreck = (value: unknown) => {
      if (Array.isArray(value)) { value.forEach(wreck); value.length = 0; }
      else if (value && typeof value === 'object') for (const key of Object.keys(value)) {
        const record = value as Record<string, unknown>;
        wreck(record[key]); if (typeof record[key] !== 'object') delete record[key];
      }
    };
    const play = (spoil: boolean) => {
      const battle = createBattle(setupFor('crab', 4, 1, false)), seen: string[] = [];
      if (spoil) wreck(battle.opening);
      while (battle.state().phase !== 'end') { const show = battle.advance(); seen.push(text(show)); if (spoil) wreck(show); }
      return seen;
    };
    expect(play(true)).toEqual(play(false));
  });

  test('換手和倒下後的重試都由指令決定，打贏後不能再下一波', () => {
    const battle = createBattle(setupFor('crab', 2, 1, false));
    const { accepted, show } = battle.command({ kind: 'takeover', seat: 1 });
    expect(accepted).toBe(true);
    expect(show).toMatchObject([{ type: 'control', manual: '2' }]);
    expect(battle.state().manualSeats).toEqual([1]);
    const { state } = finish(createBattle(setupFor('crab', 2, 1)), { waveLimit: 99 });
    expect(state.phase).toBe('end');
    expect(state.settled || state.rows.some(row => !row.health)).toBe(true);
  });
});

describe('無傷', () => {
  const stored = (battle: Battle) => JSON.parse(JSON.stringify(battle.snapshot()));
  // 開波就充能滿的單人夜月。波初紀錄也一起改，重試才會還原成充能滿的樣子。
  function charged(change: (snapshot: any) => void = () => {}) {
    const snapshot = stored(createBattle({ boss: 'crab', seed: 1, seats: [{ hero: 'yozuki', cpu: false }] }));
    snapshot.seats[0].charge = snapshot.start.seats[0].charge = 20;
    change(snapshot);
    return restoreBattle(snapshot);
  }
  /** 打出第一對指定花色（不指定就任意）的牌。 */
  function pairUp(battle: Battle, color?: number) {
    const { cards } = battle.state().rows[0];
    for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
      if (color !== undefined && (cards[a] !== color || cards[b] !== color)) continue;
      if (battle.command({ kind: 'pair', seat: 0, indices: [a, b] }).accepted) return;
    }
    throw Error('沒有可配的牌');
  }
  function endWave(battle: Battle) {
    for (let turn = 0; turn < 200 && battle.state().phase !== 'end'; turn++) {
      if (battle.command({ kind: 'finish', seat: 0 }).accepted || battle.command({ kind: 'settle', seat: 0 }).accepted) continue;
      if (battle.nextIn === null) pairUp(battle);
      else battle.advance();
    }
    expect(battle.state().phase).toBe('end');
    return battle.state();
  }
  const rage = (battle: Battle) => {
    expect(battle.command({ kind: 'active', seat: 0 }).accepted).toBe(true);
    expect(battle.state().rows[0]).toMatchObject({ health: 10, enraged: true });
    // 等付血的演出播完才能再出招。
    while (battle.state().busySeats.length) battle.advance();
  };

  test('夜月付血後打贏，就算吸回血量也不算無傷', () => {
    const battle = charged(snapshot => { snapshot.team.boss = 1; snapshot.seats[0].progress = 14; });
    rage(battle);
    pairUp(battle, 3);
    const end = endWave(battle);
    expect(end).toMatchObject({ settled: true, flawless: false });
    expect(end.rows[0]).toMatchObject({ health: 11, loss: 0 });
    expect(battle.report('finish')).toMatchObject({ won: true, flawless: false });
  });

  test('付血後重試這一波會還原，之後沒再受傷仍算無傷', () => {
    const first = charged();
    rage(first);
    expect(endWave(first)).toMatchObject({ settled: false, flawless: false });
    expect(first.command({ kind: 'retry' }).accepted).toBe(true);
    expect(first.state()).toMatchObject({ flawless: true });
    expect(first.state().rows[0]).toMatchObject({ health: 12, enraged: false });
    // 重試後不開狂暴，把首領血量壓低直接打贏。
    const snapshot = stored(first);
    snapshot.team.boss = 1;
    const again = restoreBattle(snapshot);
    pairUp(again);
    expect(endWave(again)).toMatchObject({ settled: true, flawless: true });
    expect(again.report('finish')).toMatchObject({ won: true, flawless: true });
  });
});
