import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type Battle, type BattleSetup, createBattle, joinBattle, type SeatMove } from '../../src/game/core';
import { digest, type Dump, type Line, OnlineMatch } from '../../src/game/online/match';
import { heroIds } from '../../src/hunt/heroes';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { cascade } from '../../src/hunt/rules';
import { startHuntWave } from '../../src/hunt/wave';
import { waveStreams } from '../../src/online/shared-random';
import { commissions } from '../../src/hunt/commissions';

// 連線共鬥的規則同步：房主排序、本機預演、推翻後重算、補給重連者、代理、房主轉移。
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const setupFor = (boss: BossId, crew: number, seed = 7): BattleSetup => ({
  boss, seed, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(i + seed) % heroIds.length]!, weapon: 'basic', passive: null, cpu: false })),
});
/** 真人會選的一手：能開主動技就開，再挑連最多的配對，最後收招。 */
function choose(battle: Battle, seat: number): SeatMove | null {
  const { rows, phase, boss } = battle.state(), row = rows[seat]!;
  if (phase !== 'play' || !boss || !['free', 'offer'].includes(row.state)) return null;
  const pairs = row.cards.flatMap((_, a) => row.cards.slice(a + 1).map((__, i) => [a, a + 1 + i]))
    .sort((x, y) => cascade(row.cards, y[0]!, y[1]).length - cascade(row.cards, x[0]!, x[1]).length);
  const moves: SeatMove[] = [{ kind: 'active', seat }, ...pairs.map(indices => ({ kind: 'pair' as const, seat, indices })), { kind: 'ward', seat }, { kind: 'finish', seat }, { kind: 'settle', seat }];
  return moves.find(move => !battle.refusal(move)) ?? null;
}

/** 兩份戰況哪裡不同，只列前幾處。 */
function gaps(a: unknown, b: unknown, path = ''): string[] {
  if (a && b && typeof a === 'object' && typeof b === 'object') return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(key => gaps((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], path + '/' + key)).slice(0, 8);
  return a === b ? [] : [`${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`];
}

type Client = { match: OnlineMatch; over: boolean; waves: unknown[]; finished: number };
/** 一間房：訊息排進隊伍，由測試決定何時送達，才能重現延遲和同時出招。 */
class Room {
  readonly clients: Client[] = [];
  readonly toHost: { from: number; kind: string; indices: number[]; round: number }[] = [];
  readonly toGuest: ((client: Client, seat: number) => void)[][] = [];
  cut = false;
  constructor(readonly setup: BattleSetup, private readonly hostSeat = 0) {
    setup.seats.forEach((_, seat) => { this.toGuest[seat] = []; this.clients[seat] = this.join(seat); });
    for (const { match } of this.clients) { match.open(); match.session.start(); }
  }
  join(seat: number, options: { restoring?: boolean; host?: boolean } = {}): Client {
    const host = options.host ?? seat === this.hostSeat, everyone = (send: (client: Client, at: number) => void) => { this.clients.forEach((_, at) => { if (at !== seat) this.toGuest[at]!.push(send); }); };
    const client: Client = { match: null!, over: false, waves: [], finished: 0 };
    const line: Line = {
      command: (kind, indices, round) => { if (this.cut) return false; this.toHost.push({ from: seat, kind, indices, round }); return true; },
      applied: (by, kind, indices) => everyone(({ match }) => match.receive(by, kind, indices)),
      rejected: (by, round) => { this.toGuest[by]?.push(({ match }) => match.denied(round)); },
      wave: snapshot => { const copy = structuredClone(snapshot); client.waves.push(copy); everyone(({ match, waves }) => { waves.push(copy); match.hear(copy); }); },
      dump: (to, dump) => { const copy = structuredClone(dump); this.toGuest[to]!.push(({ match }) => match.restore(copy)); },
      over: on => { client.over = on; },
      finish: () => { client.finished++; },
    };
    client.match = new OnlineMatch({ setup: this.setup, me: seat, host, line, restoring: options.restoring });
    return client;
  }
  get host() { return this.clients[this.hostSeat]!.match; }
  /** 送達目前排隊的訊息。 */
  uplink() { for (const { from, kind, indices, round } of this.toHost.splice(0)) this.host.receive(from, kind, indices, round); }
  downlink(...seats: number[]) { for (const at of seats.length ? seats : this.toGuest.keys()) for (const send of this.toGuest[at]!.splice(0)) send(this.clients[at]!, at); }
  deliver() { this.uplink(); this.downlink(); }
  /** 演出演到哪裡就到哪裡：登場、特寫這類停住規則時間的，由測試代替畫面放行。 */
  run(ms = 100, times = 1) {
    for (let i = 0; i < times; i++) for (const { match } of this.clients) { match.session.resume('cast'); match.tick(ms); }
  }
  /** 打到大家都收招、結算演完。 */
  playWave(limit = 4000) {
    for (let i = 0; i < limit; i++) {
      if (!this.toHost.length && this.toGuest.every(list => !list.length) && this.clients.every(({ match }) => match.session.battle.state().phase === 'end')) return;
      for (const [seat, { match }] of this.clients.entries()) { const move = choose(match.session.battle, seat); if (move) match.play(move); }
      this.deliver(); this.run();
    }
    throw Error('這一波打不完');
  }
  same() {
    const [first, ...rest] = this.clients.map(({ match }) => JSON.parse(digest(match.session.battle)) as unknown);
    for (const other of rest) expect(gaps(first, other)).toEqual([]);
  }
}
const shown = (match: OnlineMatch) => { const { busySeats: _, ...state } = match.session.battle.state(); return state; };

describe('連線的亂數和舊版相同', () => {
  test.each(bossIds.map(id => [id] as const))('%s：開場牌陣和每一波的牌都由種子和波數決定', boss => {
    const battle = createBattle({ ...setupFor(boss, 3, 99), online: true, autoFollow: true });
    const rival = waveStreams(99, 0).draw(90), { rivalCards, wave } = battle.waveStart();
    expect([wave, rivalCards]).toEqual([1, rival]);
    const { progress, seats } = battle.waveStart();
    const legacy = startHuntWave(commissions.get(boss)!, 1, rival, progress, seats, waveStreams(99, 1)).restore();
    expect(battle.state().rows.map(row => row.hand.map(card => card.color))).toEqual(legacy.encounter.rows.map(row => row.map(card => card.color)));
  });
});

describe('多人同步', () => {
  test.each([[2, 'crab'], [3, 'dragon'], [4, 'thunder'], [4, 'crab']] as const)('%i 人打%s，每一波結束各端完全相同', (crew, boss) => {
    const room = new Room(setupFor(boss, crew));
    room.downlink();
    for (let wave = 1; wave <= 5; wave++) {
      room.playWave();
      room.same();
      for (const { match } of room.clients) { expect(match.waveCheck).toBe(match.host ? '' : 'ok'); expect(match.session.battle.state().wave).toBe(wave); }
      if (room.host.finished) break;
      expect(room.host.next()).toBe(true);
      room.deliver(); room.run();
    }
    const reports = room.clients.map(({ match }) => match.session.battle.report('finish'));
    for (const report of reports) expect(report).toEqual(reports[0]);
  });
  test('訪客在演上一招時，房主排好的下一招照樣成立', () => {
    let tried = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const room = new Room(setupFor('crab', 2, seed));
      room.downlink(); room.run(0);
      room.host.play(choose(room.host.session.battle, 0)!);
      // 訪客一格都還沒演，房主第二招已經到了。
      let second: SeatMove | null = null;
      for (let i = 0; i < 100 && !second; i++) { room.clients[0]!.match.tick(100); second = choose(room.host.session.battle, 0); }
      if (!second) continue;
      tried++;
      expect(room.host.play(second)).toBe(true);
      room.downlink();
      room.same();
    }
    expect(tried).toBeGreaterThan(3);
  });
  test('每個人的倍速和背景略過不影響結果', () => {
    const plain = new Room(setupFor('crab', 3)), odd = new Room(setupFor('crab', 3));
    odd.clients[1]!.match.session.speed = 2;
    odd.run = function (ms = 100, times = 1) {
      for (let i = 0; i < times; i++) this.clients.forEach(({ match }, seat) => { if (seat !== 2) match.session.resume('cast'); match.tick(ms, seat !== 2); });
    };
    for (const room of [plain, odd]) { room.downlink(); room.playWave(); room.same(); }
    expect(shown(odd.clients[2]!.match)).toEqual(shown(odd.host));
  });
  test('訪客送來的內容形狀不對就不採用', () => {
    const room = new Room(setupFor('crab', 2)), before = digest(room.host.session.battle);
    for (const [kind, indices] of [['pair', [0]], ['pair', [0, 1, 2]], ['aid', []], ['next', []], ['advance', []], ['takeover', []], ['pair', [0, 99]]] as const) room.host.receive(1, kind, [...indices], 1);
    room.host.receive(9, 'finish', [], 1);
    expect(digest(room.host.session.battle)).toBe(before);
  });
});

describe('本機預演', () => {
  test('出招當下就成立，房主確認時畫面不重擺', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.run(0);
    const before = digest(guest.session.battle);
    expect(guest.play(choose(guest.session.battle, 1)!)).toBe(true);
    expect(digest(guest.session.battle)).not.toBe(before);
    expect(guest.pending).toBe(true);
    room.deliver();
    expect([guest.pending, guest.repaints]).toEqual([false, 0]);
    room.same();
  });
  test('兩邊同時出招，最後以房主的順序為準', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.run(0);
    expect(guest.play(choose(guest.session.battle, 1)!)).toBe(true);
    expect(room.host.play(choose(room.host.session.battle, 0)!)).toBe(true);
    room.uplink(); room.downlink();
    expect(guest.pending).toBe(false);
    room.same();
  });
  test('房主不採用時修正回去，之後照常能出招', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match, sync = vi.fn();
    guest.session.onSync(sync);
    room.downlink(); room.run(0);
    const before = digest(guest.session.battle), move = choose(guest.session.battle, 1)!;
    expect(guest.play(move)).toBe(true);
    room.toHost.length = 0;
    guest.denied(1);
    expect([digest(guest.session.battle), guest.pending, guest.repaints, sync.mock.calls.length]).toEqual([before, false, 1, 1]);
    expect(guest.play(move)).toBe(true);
    room.deliver();
    room.same();
  });
  test('舊的一波留下的拒絕不收回這一波的預演', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.playWave(); room.host.next(); room.deliver(); room.run(0);
    expect(guest.round).toBe(2);
    guest.play(choose(guest.session.battle, 1)!);
    guest.denied(1);
    expect(guest.pending).toBe(true);
    guest.denied(2);
    expect(guest.pending).toBe(false);
  });
  test('房主十二秒沒回覆，或根本送不出去，預演就收回', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.run(0);
    const before = digest(guest.session.battle);
    guest.play(choose(guest.session.battle, 1)!);
    vi.advanceTimersByTime(11_900);
    expect(guest.pending).toBe(true);
    vi.advanceTimersByTime(200);
    expect([guest.pending, digest(guest.session.battle)]).toEqual([false, before]);
    room.cut = true;
    guest.play(choose(guest.session.battle, 1)!);
    expect([guest.pending, digest(guest.session.battle)]).toEqual([false, before]);
  });
  test('最後一招還沒被確認之前不收招結算', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match, { battle } = guest.session;
    room.downlink(); room.run(0);
    for (let i = 0; i < 400 && battle.state().rows[0]!.state !== 'ready'; i++) { const move = choose(room.host.session.battle, 0); if (move) room.host.play(move); room.deliver(); room.run(); }
    for (let i = 0; i < 400 && battle.state().rows[1]!.state !== 'ready'; i++) { const move = choose(battle, 1); if (move) guest.play(move); if (battle.state().rows[1]!.state !== 'ready') room.deliver(); room.run(); }
    room.run(100, 60);
    expect([guest.pending, battle.state().phase]).toEqual([true, 'play']);
    room.deliver(); room.run(100, 60);
    expect(battle.state().phase).toBe('end');
    room.same();
  });
});

describe('換波、重試與暫停', () => {
  test('只有房主能換波和重試，重試回到同一份波初，牌也一樣', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.run(0);
    const start = digest(room.host.session.battle);
    expect([guest.next(), guest.retry()]).toEqual([false, false]);
    room.host.play(choose(room.host.session.battle, 0)!); room.deliver();
    expect(room.host.retry()).toBe(true);
    room.deliver(); room.run(0);
    room.same();
    expect([digest(guest.session.battle), guest.round, room.host.round]).toEqual([start, 2, 2]);
  });
  test('換波前送出的舊指令不會套用到新的一波', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.run(0);
    guest.play(choose(guest.session.battle, 1)!);
    room.host.retry();
    room.uplink(); room.downlink(); room.run(0);
    room.same();
    expect(room.host.session.battle.state().rows[1]!.pairs).toBe(2);
  });
  test('暫停時兩邊都出不了招，規則時間也停住', () => {
    const room = new Room(setupFor('crab', 2)), guest = room.clients[1]!.match;
    room.downlink(); room.run(0);
    room.host.play(choose(room.host.session.battle, 0)!); room.deliver();
    for (const { match } of room.clients) match.pause(true);
    const times = room.clients.map(({ match }) => match.session.battle.time);
    room.run(100, 20);
    expect(room.clients.map(({ match }) => match.session.battle.time)).toEqual(times);
    expect([guest.play(choose(guest.session.battle, 1)!), room.host.retry()]).toEqual([false, false]);
    room.host.receive(1, 'finish', [], 1);
    for (const { match } of room.clients) match.pause(false);
    room.playWave(); room.same();
  });
});

describe('重連、代理與房主轉移', () => {
  test('打到一半重連，用波初狀態和已成立的指令接回同一份戰況', () => {
    const room = new Room(setupFor('dragon', 3));
    room.downlink(); room.playWave(); room.host.next(); room.deliver(); room.run(0);
    for (const seat of [0, 2]) { room.clients[seat]!.match.play(choose(room.clients[seat]!.match.session.battle, seat)!); room.deliver(); room.run(100, 30); }
    const back = room.clients[1] = room.join(1, { restoring: true });
    back.match.session.start();
    expect(back.match.play({ kind: 'finish', seat: 1 })).toBe(false);
    room.host.supply(1);
    // 補給送到之前，隊友又出了一招。
    const later = choose(room.host.session.battle, 0);
    if (later) room.host.play(later);
    room.downlink();
    expect([back.match.restoring, back.match.round]).toEqual([false, room.host.round]);
    room.same();
    room.playWave(); room.same();
    room.host.next(); room.deliver();
    expect(back.match.waveCheck).toBe('ok');
  });
  test('補給的資料讀不懂時不會當掉，繼續等', () => {
    const room = new Room(setupFor('crab', 2)), back = room.join(1, { restoring: true }).match;
    for (const dump of [null, 5, {}, { snapshot: {}, round: 1, log: [] }, { snapshot: { ...room.host.session.battle.waveStart(), seats: [] }, round: 1, log: [] }]) expect(back.restore(dump)).toBe(false);
    expect(back.restoring).toBe(true);
  });
  test('被代理的席位由房主出招，大家一起打完', () => {
    const room = new Room(setupFor('crab', 3));
    room.downlink(); room.run(0);
    room.host.proxy([1, 2]);
    for (let i = 0; i < 2000 && room.host.session.battle.state().phase !== 'end'; i++) {
      const move = choose(room.host.session.battle, 0); if (move) room.host.play(move);
      room.deliver(); room.run();
    }
    room.run(100, 40);
    expect(room.host.session.battle.state().phase).toBe('end');
    room.same();
  });
  test('代理的判斷只看規則：單獨一席、全隊代理都不會互相等到卡住', () => {
    for (const boss of bossIds) {
      const battle = createBattle({ ...setupFor(boss, 4, 3), online: true, autoFollow: true }), all = new Set([0, 1, 2, 3]);
      for (let i = 0; i < 400 && battle.state().phase === 'play' && battle.state().boss; i++) {
        for (const seat of all) { const move = battle.advise(seat, all); if (move) expect(battle.order(move).accepted).toBe(true); }
        battle.advance(500);
      }
      expect(battle.state().phase, boss).not.toBe('play');
    }
  });
  test('接手的新房主從波初重來，其他人向新房主要戰況', () => {
    const room = new Room(setupFor('crab', 3));
    room.downlink(); room.playWave(); room.host.next(); room.deliver(); room.run(0);
    const wave = room.clients[1]!.waves.at(-1);
    room.host.play(choose(room.host.session.battle, 0)!); room.deliver();
    const heir = room.join(1, { host: true, restoring: true }), other = room.join(2, { restoring: true });
    room.clients[1] = heir; room.clients[2] = other;
    expect(heir.match.restore({ snapshot: wave, round: 1, log: [] })).toBe(true);
    expect(heir.waves).toEqual([wave]);
    heir.match.supply(2); room.downlink(2);
    expect([heir.match.round, other.match.round]).toEqual([1, 1]);
    expect(digest(other.match.session.battle)).toBe(digest(heir.match.session.battle));
    expect(heir.match.session.battle.state()).toMatchObject({ wave: 2, phase: 'play' });
  });
  test('波初狀態不受收到的那一份影響，前後兩次接上都一樣', () => {
    const battle = createBattle({ ...setupFor('crab', 2), online: true }), snapshot = battle.waveStart(), setup = { ...setupFor('crab', 2), online: true };
    const a = joinBattle(setup, snapshot)!, dump: Dump = { snapshot, round: 1, log: [] };
    snapshot.rivalCards.length = 0;
    expect(digest(a)).toBe(digest(battle));
    expect(joinBattle(setup, dump.snapshot)).not.toBeNull();
  });
});

describe('打完一場', () => {
  test('畫面還沒載好就打完的波，等畫面接手記帳時補交，不會漏掉收穫', () => {
    const silent: Line = { command: () => true, applied: () => {}, rejected: () => {}, wave: () => {}, dump: () => {}, over: () => {}, finish: () => {} };
    const match = new OnlineMatch({ setup: setupFor('crab', 2), me: 0, host: true, line: silent });
    match.open();
    match.proxy([0, 1]);
    // 一直沒有呼叫 session.start()：畫面還在載入，又切到背景。
    for (let i = 0; i < 4000 && match.session.battle.state().phase !== 'end'; i++) match.tick(250, false);
    expect(match.session.battle.state().phase).toBe('end');
    match.tick(250, false);
    const kept: number[] = [];
    match.missed = ({ report }) => { kept.push(report.wave); };
    expect(kept).toEqual([1]);
    match.missed = ({ report }) => { kept.push(report.wave); };
    expect(kept).toEqual([1]);
  });
  test('全部演完才回報打完，房主才能帶大家回房間', () => {
    const room = new Room(setupFor('crab', 2));
    room.downlink();
    for (let wave = 0; wave < 40 && !room.host.finished; wave++) { room.playWave(); if (!room.host.finished) { room.host.next(); room.deliver(); room.run(0); } }
    room.run();
    expect(room.clients.map(({ over }) => over)).toEqual([true, true]);
    room.clients[1]!.match.finish(); room.host.finish();
    expect(room.clients.map(({ finished }) => finished)).toEqual([1, 0]);
    room.same();
  });
});
