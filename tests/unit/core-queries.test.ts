import { afterAll, describe, expect, test } from 'vitest';
import {
  createBattle, refusalText, restoreBattle, resumeBattle,
  type Battle, type BattleSetup, type BattleSnapshot, type BattleState, type Command, type Entry, type Refusal,
} from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { cpuStyles } from '../../src/hunt/cpu-styles';
import { heroIds } from '../../src/hunt/heroes';
import { passiveIds } from '../../src/hunt/passives';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { cascade, swords } from '../../src/hunt/rules';

// 介面要問核心的事：配對預覽、能不能用與原因、中斷續打、換手與自動戰鬥。
// 大範圍比對，每個牌局的每一組牌都比，可依首領分段平行跑：
// CORE_QUERY_SEEDS=起點-終點 npx vitest run tests/unit/core-queries.test.ts -t "相同：(crab|dragon) "
const [firstSeed, lastSeed] = (process.env.CORE_QUERY_SEEDS ?? '0-1').split('-').map(Number);
const wide = !!process.env.CORE_QUERY_SEEDS;
const seeds = Array.from({ length: lastSeed - firstSeed }, (_, i) => firstSeed + i);
const everyBoss = bossIds.flatMap(boss => [1, 2, 3, 4].map(crew => [boss, crew] as const));
const pick = <T>(list: readonly T[], n: number) => list[n % list.length];
const mixed = (n: number) => (Math.imul(n + 1, 0x9E3779B1) >>> 8);
const text = (value: unknown) => JSON.stringify(value);
const copy = (battle: Battle) => restoreBattle(JSON.parse(text(battle.snapshot())) as BattleSnapshot);

function setupFor(boss: BossId, crew: number, seed: number, cpu: (seat: number) => boolean, more: Partial<BattleSetup> = {}): BattleSetup {
  return { boss, seed, ...more, seats: Array.from({ length: crew }, (_, i) => {
    const n = mixed(seed * 41 + bossIds.indexOf(boss) * 7 + crew * 3 + i);
    return { hero: pick(heroIds, n), weapon: pick(Object.keys(swords), n >> 3), passive: pick([null, ...passiveIds], n >> 7),
      style: pick(Object.keys(cpuStyles), n >> 11), cpu: cpu(i) };
  }) };
}
const allCombos = (count: number) => Array.from({ length: count }, (_, a) => Array.from({ length: count - a - 1 }, (_, i) => [a, a + 1 + i])).flat();
const open = (state: BattleState) => state.phase !== 'play' || !state.boss ? [] : state.manualSeats.filter(seat =>
  !state.busySeats.includes(seat) && ['free', 'offer'].includes(state.rows[seat].state));

/** 隨機但可重現地打，每個等玩家的時刻呼叫 visit。 */
function wander(battle: Battle, seed: number, visit: (battle: Battle, turn: number) => void, turns: number, waves = 99) {
  let roll = mixed(seed + 77);
  const next = (size: number) => { roll = mixed(roll); return roll % size; };
  for (let turn = 0; turn < turns; turn++) {
    const state = battle.state();
    if (state.phase === 'end') {
      if (state.wave >= waves || !battle.command({ kind: 'next' }).accepted) return battle;
      continue;
    }
    const seats = open(state);
    if (!seats.length) {
      if (battle.nextIn === null) throw Error('戰鬥停住了');
      battle.advance(); continue;
    }
    visit(battle, turn);
    const seat = pick(seats, next(97)), count = state.rows[seat].cards.length;
    const pairs = allCombos(count).filter(indices => !battle.refusal({ kind: 'pair', seat, indices }));
    pairs.sort((x, y) => cascade(state.rows[seat].cards, y[0], y[1]).length - cascade(state.rows[seat].cards, x[0], x[1]).length);
    const kinds: Command[] = [
      { kind: 'active', seat }, { kind: 'aid', seat, indices: [next(count || 1)] },
      ...(next(4) ? [] : [{ kind: 'continue', seat } as const]),
      ...(pairs.length ? [{ kind: 'pair', seat, indices: next(3) ? pairs[0] : pick(pairs, next(97)) } as const] : []),
      { kind: 'ward', seat }, { kind: 'finish', seat }, { kind: 'settle', seat },
    ];
    if (!kinds.some(command => battle.command(command).accepted)) throw Error('沒有能下的指令');
  }
  return battle;
}

type SavedData = { setup: BattleSetup; start: { progress: { boss: number; aid: boolean }; rivalCards: number[]; seats: { health: number; charge: number; ward: boolean }[] } };
/** 從改過波初資料的續打文字開局，直接擺出少見的局面。 */
function tampered(setup: BattleSetup, change: (data: SavedData) => void) {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: SavedData };
  change(data);
  const { battle, failure } = resumeBattle(seal(data));
  if (!battle) throw Error('改過的波初資料不成立：' + failure);
  return battle;
}

const tally = { boards: 0, pairs: 0, sword: 0, surge: 0, sand: 0, linked: 0, defeats: 0, cutShort: 0, unsafe: 0, settled: 0, longest: 0 };
/** 一個牌局的每一組牌：查詢結果和從快照還原後實際出招逐項比對。 */
function compareBoard(battle: Battle, seats: readonly number[], deep = true) {
  const boss = battle.snapshot().setup.boss, state = battle.state();
  const refused = copy(battle), before = text(battle.snapshot());
  tally.boards++;
  for (const seat of seats) {
    const { cards, hand } = state.rows[seat], groups = new Map<number, number[]>();
    for (const [a, b] of allCombos(cards.length)) {
      const command = { kind: 'pair', seat, indices: [a, b] } as const, where = `${boss} ${seat} ${a},${b}`;
      const preview = battle.previewPair(seat, a, b), reason = battle.refusal(command);
      expect(!preview, where).toBe(!!reason);
      if (!preview) { expect(refused.command(command).accepted, where).toBe(false); continue; }
      groups.set(a, [...groups.get(a) ?? [], b]); groups.set(b, [...groups.get(b) ?? [], a]);
      const real = copy(battle), { accepted, show } = real.command(command), row = real.state().rows[seat];
      const move = show.find(entry => entry.type === 'move')!, hits = move.steps.filter(step => step.kind === 'hit');
      expect(accepted, where).toBe(true);
      expect(preview.chain, where).toBe(hits.length);
      expect(preview.removed, where).toBe(hits.reduce((sum, step) => sum + step.cards.length, 0));
      expect(preview.hand, where).toEqual(row.hand);
      expect(preview.safe, where).toBe(row.cards.length <= row.defense);
      expect(preview.outside, where).toBe(Math.max(0, row.cards.length - row.defense));
      expect(preview.defeats, where).toBe(real.state().boss === 0);
      expect(preview.by, where).toBe(move.art ? move.art.name === '引雷' ? 'surge' : 'sword' : 'same');
      const linked = show.flatMap(entry => entry.type === 'move' && entry.act === 'linked' ? [entry.seat] : []);
      expect(preview.linkedSeats, where).toEqual(linked);
      // 不經過核心，直接用消牌規則再算一次。
      if (!preview.defeats) expect(preview.chain, where).toBe(cascade(cards, a, b).length);
      if (!preview.defeats && !linked.includes(seat)) {
        const gone = new Set(cascade(cards, a, b).flat()), left = hand.filter((_, i) => !gone.has(i)).map(card => card.id);
        const ids = preview.hand.map(card => card.id);
        expect(ids.slice().sort(), where).toEqual(left.slice().sort());
        if (boss !== 'sand') expect(ids, where).toEqual(left);
        else if (text(ids) !== text(left)) tally.sand++;
      }
      tally.pairs++; tally.linked += Number(linked.length > 0); tally.defeats += Number(preview.defeats);
      tally.cutShort += Number(preview.chain < cascade(cards, a, b).length); tally.unsafe += Number(!preview.safe); tally.longest = Math.max(tally.longest, preview.chain);
      if (preview.by !== 'same') tally[preview.by]++;
      if (deep && tally.pairs % 5 === 0) compareLoss(real, seat, preview.loss, where);
    }
    // 選了第一張之後，一次問到的答案和逐對問的相同。
    for (let first = wide ? 0 : tally.boards % 6; first < cards.length; first += wide ? 1 : 6) {
      const options = battle.previewPartners(seat, first);
      expect(options.map(option => option.index)).toEqual((groups.get(first) ?? []).sort((x, y) => x - y));
      if (deep) for (const { index, ...rest } of options) expect(rest).toEqual(battle.previewPair(seat, first, index));
    }
  }
  expect(text(battle.snapshot())).toBe(before);
}
/** 就此收招打到結算，實際的框外扣血要等於預覽。中途被別人改動的不比。 */
function compareLoss(battle: Battle, seat: number, loss: number, where: string) {
  const planned = battle.state().rows[seat];
  while (battle.state().busySeats.includes(seat)) battle.advance();
  const after = battle.state();
  if (after.phase !== 'play' || !after.boss || after.rows[seat].state === 'free') return;
  if (after.rows[seat].state === 'offer') expect(battle.command({ kind: 'finish', seat }).accepted, where).toBe(true);
  for (const other of battle.state().manualSeats) if (other !== seat) battle.command({ kind: 'delegate', seat: other });
  let last = battle.state();
  while (last.phase === 'play') { if (battle.nextIn === null) return; battle.advance(); const now = battle.state(); if (now.phase !== 'play') break; last = now; }
  const row = battle.state().rows[seat];
  if (battle.state().settled || battle.state().roarLoss || text(row.cards) !== text(planned.cards) ||
      last.rows[seat].health !== planned.health) return;
  expect(row.loss - row.extraLoss, where).toBe(loss);
  tally.settled++;
}

if (wide) afterAll(() => console.log(text(tally)));

describe('配對預覽', () => {
  test.each(everyBoss)('預覽和實際出招相同：%s %i 人', (boss, crew) => {
    for (const seed of seeds) {
      // 一般跑時每局只挑幾個牌局，大範圍時每個牌局都比。
      const battle = createBattle(setupFor(boss, crew, seed, seat => seat === 3 || crew > 1 && seat === seed % 4 + 1,
        { autoFollow: seed % 2 === 0, freeControl: true }));
      let checked = 0;
      wander(battle, seed, (now, turn) => {
        const { rows } = now.state(), seats = open(now.state());
        if (wide) return compareBoard(now, seats);
        // 一個第一對、一個第二對的牌局，各取一席。
        const seat = checked < 2 && turn >= crew ? seats.find(seat => rows[seat].pairs === 2 - checked && rows[seat].state === 'free') : undefined;
        if (seat === undefined) return;
        checked++; compareBoard(now, [seat]);
      }, wide ? 100_000 : 40);
    }
  }, 600_000);

  test('預覽和實際出招相同：這一對會打倒首領，或打到一半首領就倒下', () => {
    for (const boss of bossIds) for (const life of [2, 9]) {
      const battle = tampered(setupFor(boss, 3, 5, () => false), data => { data.start.progress.boss = life; });
      compareBoard(battle, wide ? [0, 1, 2] : [bossIds.indexOf(boss) % 3], false);
    }
  }, 600_000);

  test('預覽比對涵蓋劍技、引雷、流沙移動、連動、沒守住與實際扣血', () => {
    for (const [key, count] of Object.entries(tally)) expect(count, key).toBeGreaterThan(0);
  });

  test('預覽標出爆裂印記另外扣的血', () => {
    const battle = createBattle(setupFor('lava', 1, 3, () => false));
    const { hand } = battle.state().rows[0], [a, b] = allCombos(hand.length).find(([a, b]) => battle.previewPair(0, a, b))!;
    const preview = battle.previewPair(0, a, b)!;
    expect(preview.markLoss).toBe(Math.min(2, preview.hand.filter(card => card.mark?.icon === '💣').length));
  });

  test('主動技能用時只回報能用，問再多次也不影響之後抽中哪一張', () => {
    for (const hero of ['chidori', 'homura'] as const) for (let seed = 0; seed < 6; seed++) {
      const setup: BattleSetup = { boss: 'crab', seed, seats: [{ hero, passive: 'thunder', cpu: false }] };
      const play = (ask: boolean) => {
        const shows: Entry[][] = [];
        wander(createBattle(setup), seed, battle => { if (ask) { battle.options(0); battle.previewPartners(0, 0); battle.checkpoint(); } shows.push(battle.advance(0)); }, 200, 3);
        return shows.length;
      };
      expect(play(true)).toBe(play(false));
      const [asked, plain] = [createBattle(setup), createBattle(setup)];
      for (let turn = 0; turn < 40; turn++) {
        const answer = asked.options(0);
        expect(Object.values(answer).every(value => value === null || value in refusalText)).toBe(true);
        for (const battle of [asked, plain]) {
          const pair = allCombos(battle.state().rows[0].cards.length).find(indices => !battle.refusal({ kind: 'pair', seat: 0, indices }));
          for (const command of [{ kind: 'active', seat: 0 }, ...(pair ? [{ kind: 'pair', seat: 0, indices: pair }] : []), { kind: 'finish', seat: 0 }, { kind: 'next' }] as Command[])
            if (battle.command(command).accepted) break;
          battle.advance();
        }
        expect(text(asked.snapshot())).toBe(text(plain.snapshot()));
      }
    }
  });
});

describe('能不能用與原因', () => {
  const every = (battle: Battle): Command[] => {
    const { rows } = battle.state();
    return [{ kind: 'next' }, { kind: 'retry' }, { kind: 'keep-aid' }, { kind: 'auto-follow', on: true }, { kind: 'finish', seat: 9 },
      ...rows.flatMap(({ cards }, seat): Command[] => [
        ...(['active', 'ward', 'finish', 'continue', 'settle', 'aim', 'takeover', 'delegate'] as const).map(kind => ({ kind, seat })),
        ...[[0], [cards.length], [0, 1], [], [-1], [.5]].map(indices => ({ kind: 'aid' as const, seat, indices })),
        ...[[0, 0], [0], [], [0, 99], [0, 1], [0, 1, 2], [1, 3]].map(indices => ({ kind: 'pair' as const, seat, indices })),
      ])];
  };
  const met = new Set<Refusal>();
  test.each(bossIds)('%s 任何時刻，指令被拒絕與否都和查詢一致，問完戰況不變', boss => {
    for (const crew of wide ? [1, 2, 3, 4] : [1, 4 - bossIds.indexOf(boss) % 3]) for (const freeControl of [false, true]) {
      const battle = createBattle(setupFor(boss, crew, 21, seat => seat % 2 === 1, { freeControl, autoFollow: false }));
      const check = (now: Battle) => {
        const before = text(now.snapshot());
        const refused = copy(now);
        for (const command of every(now)) {
          const reason = now.refusal(command), trial = reason ? refused : copy(now);
          if (reason) met.add(reason);
          expect(trial.command(command).accepted, text(command) + reason).toBe(reason === null);
        }
        expect(text(refused.snapshot())).toBe(before);
        now.state().rows.forEach((_, seat) => {
          // 重播或外部資料給錯型別時一律拒絕，否則會停在選援護目標的狀態。
          for (const odd of ['0', 'length', null] as unknown as number[]) {
            expect(now.refusal({ kind: 'aid', seat, indices: [odd] })).not.toBeNull();
            expect(now.refusal({ kind: 'pair', seat, indices: [odd, 1] })).not.toBeNull();
          }
          const options = now.options(seat);
          for (const kind of ['active', 'ward', 'finish', 'continue', 'settle'] as const) expect(options[kind]).toBe(now.refusal({ kind, seat }));
          expect(options.aid).toBe(now.refusal({ kind: 'aim', seat }));
          for (const reason of Object.values(options)) if (reason) met.add(reason);
          if (!options.follow) {
            const steps = copy(now).command({ kind: 'finish', seat }).show.flatMap(entry => 'steps' in entry ? entry.steps : []);
            expect(steps.some(step => step.kind === 'pursuit')).toBe(true);
          }
        });
        expect(text(now.snapshot())).toBe(before);
      };
      let turn = 0, checks = 0;
      const original = battle.advance;
      battle.advance = ms => { const show = original(ms); if (checks > (wide ? 1000 : 12)) return show; if (turn++ % 9 === 0 || battle.state().phase !== 'play') { check(battle); checks++; } return show; };
      check(battle);
      wander(battle, crew, now => {
        if (turn++ % 4 === 0) check(now);
        const seat = open(now.state()).find(seat => !now.refusal({ kind: 'aim', seat }));
        if (seat !== undefined && now.command({ kind: 'aim', seat }).accepted) { check(now); now.command({ kind: 'aim', seat }); }
      }, 50, 3);
    }
  }, 600_000);

  test('少見的原因：擺好局面後逐一確認', () => {
    const solo = (hero: string, change: (data: SavedData) => void = () => {}, boss: BossId = 'crab', seed = 1) =>
      tampered({ boss, seed, seats: [{ hero: hero as 'homura', cpu: false }] }, data => { data.start.seats[0].charge = 20; change(data); });
    const reasonFor = (battle: Battle) => { const { active } = battle.options(0); if (active) met.add(active); return active; };
    expect(reasonFor(solo('yozuki', data => { data.start.seats[0].health = 2; }))).toBe('low-health');
    expect(reasonFor(solo('homura', data => { data.start.rivalCards = data.start.rivalCards.map(() => 1); }))).toBe('no-fire');
    for (const [hero, color, code] of [['yukino', 1, 'no-ice'], ['chidori', 2, 'no-thunder']] as const) {
      const battle = solo(hero, data => { data.start.rivalCards = data.start.rivalCards.map(card => card === color ? 0 : card); });
      expect(battle.state().rows[0].cards).not.toContain(color);
      expect(reasonFor(battle)).toBe(code);
      expect(battle.command({ kind: 'active', seat: 0 }).accepted).toBe(false);
    }
    const locked = Array.from({ length: 60 }, (_, seed) => solo('chidori', data => {
      data.start.rivalCards = data.start.rivalCards.map(card => card === 2 ? 0 : card); data.start.rivalCards[10 + seed % 10] = 2; }, 'frost', seed))
      .find(battle => reasonFor(battle) === 'thunder-locked')!;
    expect(locked.state().rows[0].hand.filter(card => card.color === 2).every(card => card.mark?.locked)).toBe(true);
    // 首領倒下後、結算之前。
    const battle = solo('homura', data => { data.start.progress.boss = 1; }), [a, b] = allCombos(18).find(([a, b]) => battle.previewPair(0, a, b))!;
    battle.command({ kind: 'pair', seat: 0, indices: [a, b] });
    expect(battle.options(0).pair).toBe('boss-down'); met.add('boss-down');
    while (battle.state().phase !== 'end') battle.advance();
    expect(battle.refusal({ kind: 'next' })).toBe('hunt-won'); met.add('hunt-won');
    const down = Array.from({ length: 20 }, (_, seed) => tampered(setupFor('dragon', 1, seed, () => true), data => {
      data.start.seats[0].health = 1; data.start.seats[0].ward = false; })).find(battle => {
      while (battle.state().phase !== 'end') battle.advance();
      return !battle.state().rows[0].health;
    })!;
    expect(down.refusal({ kind: 'next' })).toBe('fallen'); met.add('fallen');
    expect(down.refusal({ kind: 'retry' })).toBeNull();
    const used = solo('homura', data => { data.start.progress.aid = false; });
    expect(used.refusal({ kind: 'aim', seat: 0 })).toBe('aid-used'); met.add('aid-used');
    // 還剩一對可用，手上卻湊不出來，只剩主動技能放。
    const stuck = Array.from({ length: 80 }, (_, seed) => solo('homura', undefined, 'crab', seed))
      .flatMap(battle => allCombos(18).filter(([a, b]) => !battle.refusal({ kind: 'pair', seat: 0, indices: [a, b] })).slice(0, 12).map(indices => ({ battle, indices })))
      .find(({ battle, indices: [a, b] }) => { const { hand } = battle.previewPair(0, a, b)!; return new Set(hand.map(card => card.color)).size === hand.length; })!;
    stuck.battle.command({ kind: 'pair', seat: 0, indices: stuck.indices });
    while (stuck.battle.state().busySeats.length) stuck.battle.advance();
    expect(stuck.battle.state().rows[0].pairs).toBe(1);
    expect(stuck.battle.options(0).pair).toBe('no-pair'); met.add('no-pair');
  });

  test('每個代號都有 12 字內的短句，而且實際出現過', () => {
    for (const [code, words] of Object.entries(refusalText)) {
      expect(words.length, code).toBeGreaterThan(0);
      expect(words.length, code).toBeLessThanOrEqual(12);
    }
    const rare: Refusal[] = Object.keys(refusalText).filter(code => !met.has(code as Refusal)) as Refusal[];
    expect(rare).toEqual([]);
  });

  test('開場時各項技能不能用的原因', () => {
    const battle = createBattle({ boss: 'crab', seed: 1, seats: [{ hero: 'yukino', cpu: false }, { hero: 'homura', cpu: true }] });
    expect(battle.options(0)).toEqual({ pair: null, active: 'charging', ward: 'pair-first', aid: 'pair-first', follow: 'pair-first',
      finish: 'pair-first', continue: 'pair-first', settle: 'pairs-left' });
    expect(battle.options(1)).toMatchObject({ pair: 'cpu-seat', active: 'cpu-seat' });
    expect(battle.refusal({ kind: 'delegate', seat: 0 })).toBe('leader-fixed');
    expect(battle.refusal({ kind: 'next' })).toBe('wave-running');
  });
});

describe('中斷續打', () => {
  const setups = everyBoss.map(([boss, crew], i) => setupFor(boss, crew, 40 + i, seat => seat % 2 === 1, { freeControl: true }));
  const play = (battle: Battle, resume: (now: Battle) => Battle) => {
    const waves: unknown[] = [];
    for (let wave = 1; wave <= 5; wave++) {
      battle = resume(battle);
      wander(battle, wave, () => {}, 100_000, wave);
      waves.push([battle.state(), battle.report('finish'), battle.time]);
      if (!battle.command({ kind: 'next' }).accepted) break;
    }
    return waves;
  };
  const resumed = (saved: unknown) => {
    const result = resumeBattle(saved);
    if (!result.battle) throw Error('應該能續打：' + result.failure);
    return result.battle;
  };
  test('每波開始存成文字再接著打，結果和沒中斷相同', () => {
    for (const setup of setups.filter((_, i) => wide || i % 4 === (i >> 2) % 4 || i % 4 === ((i >> 2) + 2) % 4)) {
      const whole = play(createBattle(setup), now => now);
      expect(play(createBattle(setup), now => resumed(now.checkpoint()))).toEqual(whole);
    }
  }, 600_000);

  test('還原後從開波演出開始，戰況和這一波開始時相同', () => {
    const battle = createBattle(setups[6]), start = battle.state(), next = resumed(battle.checkpoint());
    expect(next.state()).toEqual(start);
    expect(next.opening).toMatchObject([{ type: 'wave', state: start }]);
    expect(next.checkpoint()).toBe(battle.checkpoint());
  });

  test('打到一半或倒下時匯出，也回到這一波的開頭，保留已領的報酬和目前的操作者', () => {
    for (const setup of setups) {
      const battle = createBattle(setup), start = battle.state();
      battle.command({ kind: 'delegate', seat: 0 });
      while (battle.state().phase !== 'end') battle.advance(500) && open(battle.state()).forEach(seat => battle.command({ kind: 'delegate', seat }));
      const { paid, settled } = battle.state(), saved = battle.checkpoint();
      if (settled) { expect(saved).toBeNull(); continue; }
      const next = resumed(saved);
      expect(next.report('progress').paid).toBe(paid);
      expect(next.state().manualSeats).toEqual([]);
      expect(next.state().rows.map(row => row.cards)).toEqual(start.rows.map(row => row.cards));
      expect(battle.command({ kind: 'retry' }).accepted).toBe(true);
      expect(next.state()).toEqual(battle.state());
    }
  });

  test('用過技能抽選後續打，和原地重試一樣，不能拿來重抽下一波', () => {
    let used = 0;
    // 不發動主動技打到下一波，抽選的位置才看得出差別。
    const plain = (battle: Battle) => {
      for (let turn = 0; battle.state().phase !== 'end' && turn < 10_000; turn++) {
        const acted = open(battle.state()).some(seat => {
          const { cards } = battle.state().rows[seat], pair = allCombos(cards.length).find(indices => !battle.refusal({ kind: 'pair', seat, indices }));
          return (pair && battle.command({ kind: 'pair', seat, indices: pair }).accepted) || battle.command({ kind: 'finish', seat }).accepted ||
            battle.command({ kind: 'settle', seat }).accepted;
        });
        if (!acted) battle.advance();
      }
      return battle.command({ kind: 'next' }).accepted ? battle.state().rows.map(row => row.hand) : null;
    };
    for (const boss of bossIds) for (let seed = 0; seed < 6; seed++) {
      const battle = tampered({ boss, seed, seats: ['homura', 'chidori'].map(hero => ({ hero: hero as 'homura', cpu: false })) },
        data => { for (const seat of data.start.seats) seat.charge = 20; });
      for (const seat of [0, 1]) { battle.command({ kind: 'active', seat }); while (battle.state().busySeats.length) battle.advance(); }
      const { rolls } = battle.snapshot();
      if (!rolls || battle.state().phase !== 'play') continue;
      const next = resumed(battle.checkpoint());
      expect(battle.command({ kind: 'retry' }).accepted).toBe(true);
      expect(next.snapshot().rolls).toBe(rolls);
      const expected = plain(battle);
      expect(plain(next)).toEqual(expected);
      if (expected) used++;
    }
    expect(used).toBeGreaterThan(10);
  });

  const sample = () => {
    const battle = createBattle(setups[14]);
    wander(battle, 1, () => {}, 100_000, 2);
    return battle.checkpoint()!;
  };
  test('損壞的文字安全拒絕', () => {
    const saved = sample();
    for (const broken of [null, undefined, 7, {}, '', 'x', '{}', '[]', 'null', saved.slice(0, -1), saved + 'x', saved.slice(5), 'x'.repeat(2_000_000)])
      expect(resumeBattle(broken)).toEqual({ battle: null, failure: 'damaged' });
    for (let i = 0; i < saved.length; i += 3) {
      const letter = saved[i] === '1' ? '2' : '1';
      expect(resumeBattle(saved.slice(0, i) + letter + saved.slice(i + 1)).battle, String(i)).toBeNull();
    }
  });

  test('版本不符另外回報', () => {
    const { data } = JSON.parse(sample());
    expect(resumeBattle(seal({ ...data, version: 0 }))).toEqual({ battle: null, failure: 'version' });
  });

  // 連檢查碼都重算過的文字。每個欄位逐一換成怪值，要嘛拒絕，要嘛能正常打下去，不能當掉或停不下來。
  test('欄位被改成怪值也不會當掉或停不下來', () => {
    const { data } = JSON.parse(sample());
    const paths: (string | number)[][] = [];
    const walk = (value: unknown, path: (string | number)[]) => {
      if (path.length) paths.push(path);
      if (value && typeof value === 'object') for (const key of Object.keys(value).slice(0, 24)) walk((value as Record<string, unknown>)[key], [...path, key]);
    };
    walk(data, []);
    let refused = 0;
    for (const path of paths) for (const odd of [null, -1, .5, 1e9, 1e300, 'x', '__proto__', [], {}, true, undefined]) {
      const altered = structuredClone(data), last = path.at(-1)!;
      const owner = path.slice(0, -1).reduce((value, key) => value[key], altered);
      if (odd === undefined) delete owner[last]; else owner[last] = odd;
      const result = resumeBattle(seal(altered));
      if (!result.battle) { refused++; continue; }
      const { battle } = result;
      for (const seat of battle.state().manualSeats) battle.command({ kind: 'delegate', seat });
      let turns = 0;
      while (battle.state().phase !== 'end' && turns++ < 2000) battle.advance();
      expect(battle.state().phase, path + ' ' + text(odd)).toBe('end');
    }
    expect(refused).toBeGreaterThan(paths.length * 6);
  });
});

describe('換手與自動戰鬥', () => {
  const automatic = (boss: BossId, crew: number, seed: number) => setupFor(boss, crew, seed, () => true, { freeControl: true });
  test('預設 1P 固定手動，打開設定後任何席位都能換', () => {
    const setup = setupFor('crab', 2, 1, seat => seat === 1);
    const fixed = createBattle(setup), free = createBattle({ ...setup, freeControl: true });
    expect(fixed.command({ kind: 'delegate', seat: 0 }).accepted).toBe(false);
    const { accepted, show } = free.command({ kind: 'delegate', seat: 0 });
    expect(accepted).toBe(true);
    expect(show).toMatchObject([{ type: 'control' }]);
    expect(free.state().manualSeats).toEqual([]);
    expect(free.command({ kind: 'takeover', seat: 0 }).accepted).toBe(true);
    expect(free.state().manualSeats).toEqual([0]);
  });

  test.each(bossIds)('%s 途中任意換手，正在出的招照原樣播完，最後交給電腦仍打得完', boss => {
    let busy = 0;
    for (const crew of wide ? [1, 2, 3, 4] : [1 + bossIds.indexOf(boss) % 2, 3 + bossIds.indexOf(boss) % 2]) {
      const battle = createBattle(setupFor(boss, crew, 31, () => false, { freeControl: true }));
      let turn = 0;
      const original = battle.advance;
      battle.advance = ms => {
        const seat = turn++ % crew, before = battle.snapshot(), state = battle.state();
        const manual = state.manualSeats.includes(seat), { accepted, show } = battle.command({ kind: manual ? 'delegate' : 'takeover', seat });
        expect(accepted).toBe(true);
        expect(show.every(entry => entry.type === 'control')).toBe(true);
        // 出招、傷害與播放進度都沒有變，只換了操作者與電腦的思考。
        const after = battle.snapshot(), shows = (value: BattleSnapshot) => value.tasks.filter(task => task.type !== 'think');
        expect(after.seats.map(p => [p.shows, p.until, p.moves, p.state])).toEqual(before.seats.map(p => [p.shows, p.until, p.moves, p.state]));
        expect(shows(after)).toEqual(shows(before));
        expect({ ...battle.state(), manualSeats: [] }).toEqual({ ...state, manualSeats: [] });
        busy += Number(state.busySeats.includes(seat));
        return battle.nextIn === null ? [] : original(ms);
      };
      wander(battle, crew, () => {}, 300, 3);
      battle.advance = original;
      for (const seat of battle.state().manualSeats) battle.command({ kind: 'delegate', seat });
      finishAlone(battle);
    }
    expect(busy).toBeGreaterThan(0);
  }, 600_000);

  test('選援護目標時換手，先取消選牌再換', () => {
    let tried = 0;
    for (let seed = 0; seed < 12; seed++) {
      const battle = createBattle(setupFor('crab', 3, seed, () => false, { freeControl: true }));
      wander(battle, seed, now => {
        for (const seat of open(now.state())) {
          const trial = copy(now);
          if (trial.command({ kind: 'aim', seat }).accepted) {
            tried++;
            expect(trial.command({ kind: 'delegate', seat }).accepted).toBe(true);
            expect(trial.snapshot().seats[seat].aim).toBe('');
          }
        }
      }, 200, 3);
    }
    expect(tried).toBeGreaterThan(0);
  });

  /** 只推進時間和換波，不下任何出招指令。 */
  function finishAlone(battle: Battle) {
    for (let turn = 0; turn < 50_000; turn++) {
      if (battle.state().phase !== 'end') {
        if (battle.nextIn === null) throw Error('自動戰鬥停住了');
        battle.advance(); continue;
      }
      const { wave } = battle.state();
      // 換波要由外面下指令，時間再久也不會自己往下走。
      expect(battle.nextIn).toBeNull();
      expect(battle.advance(60_000)).toEqual([]);
      expect(battle.state().wave).toBe(wave);
      if (!battle.command({ kind: 'next' }).accepted) return battle.state();
    }
    throw Error('自動戰鬥打不完');
  }
  test('主將交給電腦能整場打完，有人倒下就停在結算，不會自動重試', () => {
    const ends = { won: 0, fallen: 0 };
    for (const [boss, crew] of everyBoss) for (const seed of [1, 2]) {
      const battle = createBattle(automatic(boss, crew, seed)), state = finishAlone(battle);
      const reason = battle.refusal({ kind: 'next' });
      if (state.settled) { ends.won++; expect(reason).toBe('hunt-won'); expect(battle.refusal({ kind: 'retry' })).toBe('hunt-won'); continue; }
      ends.fallen++;
      expect(state.rows.some(row => !row.health)).toBe(true);
      expect(reason).toBe('fallen');
      expect(battle.refusal({ kind: 'retry' })).toBeNull();
    }
    expect(ends.won).toBeGreaterThan(0);
    expect(ends.fallen).toBeGreaterThan(0);
  });
});
