import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBattle, resumeBattle, roarOf, type Battle, type BattleSetup, type BattleState } from '../../src/game/core';
import type { PairPreview } from '../../src/game/core/battle';
import { bill, standing } from '../../src/game/battle/facts';
import { seal } from '../../src/game/core/checkpoint';
import { battleOf } from '../../src/game/bosses/battle';
import dragon from '../../src/game/bosses/dragon';
import { assets } from '../../src/game/shell/catalog';
import { Moon } from '../../src/game/stage/sets/dragon/moon';
import { eclipses, moods } from '../../src/game/stage/sets/dragon/moods';
import { heroIds } from '../../src/hunt/heroes';

const { mechanic, strikes, set, card } = battleOf('dragon');
const setup = (crew: number, seed: number): BattleSetup => ({ boss: 'dragon', seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu: true })) });
/** 從首領剩幾成血開始，直接進到後面的階段。 */
const wounded = (at: BattleSetup, share: number): Battle => {
  const { data } = JSON.parse(createBattle(at).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = Math.round(data.start.progress.boss * share);
  return resumeBattle(seal(data)).battle!;
};

describe('破月的橫條和提示', () => {
  it('只有滿月、月蝕要破月，初月、霜月沒有橫條', () => {
    for (const [share, form] of [[1, 0], [.7, 1], [.45, 2], [.2, 3]] as const) {
      const state = wounded(setup(4, 7), share).state(), bar = mechanic!.progress!(state, 0);
      expect(state.attack.form).toBe(form);
      if (form < 2) expect(bar).toBeNull(); else expect(bar).toMatchObject({ done: false, parts: [{ kind: 'slot', seat: null }, { kind: 'slot', seat: null }], text: '兩人各 4 連或追擊' });
    }
    const alone = mechanic!.progress!(wounded(setup(1, 7), .45).state(), 0)!; expect(alone.text).toBe('4 連或追擊'); expect(alone.parts).toHaveLength(1);
  });
  it('打起來時，誰打中、還差幾個人、破了沒都和核心一樣', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const battle = wounded(setup(4, seed), .45);
      for (let ms = 0; ms < 40_000; ms += 400) {
        battle.advance(400); const state = battle.state(), bar = mechanic!.progress!(state, 0); if (!bar) continue;
        expect(bar.done).toBe(state.brokenBy !== ''); expect(bar.parts).toEqual([0, 1].map(i => ({ kind: 'slot', seat: state.moonHits[i] ?? null })));
        expect(bar.text).toBe(bar.done ? '破月！' : state.moonHits.length ? '再一人 4 連或追擊' : '兩人各 4 連或追擊'); seen.add(bar.text);
      }
    }
    expect([...seen].sort()).toEqual(['兩人各 4 連或追擊', '再一人 4 連或追擊', '破月！'].sort());
  }, 60_000);
  it('提示只在說得通的時候說', () => {
    const at = (share: number, change: (state: BattleState) => Partial<BattleState> = () => ({})) => { const state = wounded(setup(4, 7), share).state(); return { ...state, ...change(state) }; };
    const says = (state: BattleState) => mechanic!.tips!.filter(tip => tip.when(state, 0)).map(({ id }) => id);
    expect(says(at(1))).toEqual([]); expect(says(at(.45))).toEqual(['moon']);
    expect(says(at(.45, () => ({ moonHits: [1] })))).toEqual(['crack']); expect(says(at(.45, () => ({ moonHits: [1, 2], brokenBy: '破' })))).toEqual([]);
    for (const { say } of mechanic!.tips!) for (const text of Object.values(say)) expect([...text].length, text).toBeLessThanOrEqual(16);
  });
});

describe('月亮的 3 血和牌角的標記', () => {
  /** 兩個人輪流亂配，打完一波。每一對先看預覽，再真的打。 */
  const duel = (seed: number, crew: number, see: { pair(plan: PairPreview, before: BattleState, after: BattleState): void; end(owed: number[], state: BattleState): void }) => {
    const at: BattleSetup = { ...setup(crew, seed), autoFollow: seed % 2 === 0, seats: setup(crew, seed).seats.map(seat => ({ ...seat, cpu: false })) }, battle = wounded(at, .45);
    let owed: number[] = [];
    for (let turn = 0; turn < 60 && battle.state().phase === 'play'; turn++) {
      let acted = false;
      for (let seat = 0; seat < crew && !acted; seat++) {
        const { hand } = battle.state().rows[seat]!, pairs = hand.flatMap((_, a) => hand.flatMap((_, b) => b > a && !battle.refusal({ kind: 'pair', seat, indices: [a, b] }) ? [[a, b] as const] : []));
        if (!pairs.length) { for (const kind of ['finish', 'settle'] as const) if (!acted && !battle.refusal({ kind, seat })) { owed = battle.state().rows.map((row, id) => bill(standing(at, battle.state(), id), row.health).total); acted = battle.command({ kind, seat }).accepted; } continue; }
        // 一半亂配，一半挑連最多的，才打得到月亮
        const top = seed % 4 < 2 ? undefined : pairs.slice(0, 40).map(pair => [pair, battle.previewPair(seat, ...pair)!.chain] as const).sort((x, y) => y[1] - x[1])[0]![0], [a, b] = top ?? pairs[(turn * 7 + seed) % pairs.length]!, plan = battle.previewPair(seat, a, b)!, before = battle.state();
        acted = battle.command({ kind: 'pair', seat, indices: [a, b] }).accepted; see.pair(plan, before, battle.state());
        owed = battle.state().rows.map((row, id) => bill(standing(at, battle.state(), id), row.health).total);
      }
      if (!acted) battle.advance(400);
    }
    see.end(owed, battle.state());
  };
  it('預覽說會打裂、打碎的，真的打下去就是；沒說的一定沒有', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) duel(seed, seed % 3 ? 2 : 1, { end() {}, pair(plan, before, after) {
      const more = after.moonHits.length - before.moonHits.length;
      if (!after.boss) return;
      expect(plan.moon?.kind ?? null).toBe(!more ? null : after.brokenBy ? 'break' : 'crack');
      const seat = after.rows.findIndex((row, id) => row.hand.length !== before.rows[id]!.hand.length), { health, state, pairs } = after.rows[seat]!;
      expect(plan.roar ?? 0).toBe(Math.min(roarOf('dragon', after, plan.safe && state === 'free' && pairs === 1 ? seat : undefined), health));
      expect(roarOf('dragon', after)).toBe(after.brokenBy ? 0 : 3); if (after.rows.length < 2 && more) seen.add('solo' + after.brokenBy); if (plan.moon) seen.add(plan.moon.kind + plan.moon.by);
    } });
    expect([...seen]).toEqual(expect.arrayContaining(['crackchain', 'breakchain', 'solo1P']));
  });
  it('收招前寫的扣血就是真的扣的血，含月亮那 3 血', () => {
    let fallen = 0;
    for (let seed = 1; seed <= 24; seed++) { let paid: number[] = [], want: number[] = []; duel(seed, 1, { pair() {}, end(owed, state) { if (state.boss && state.phase !== 'play') { paid = state.rows.map(row => row.loss); want = owed; if (state.roarLoss) fallen++; } } }); expect(paid).toEqual(want); }
    expect(fallen).toBeGreaterThan(0);
  });
  it('守住了、收招前會先追擊的，追擊能破月就不寫月亮那 3 血；改選繼續配對、或追擊只夠打裂時照寫', () => {
    const open = (crew: number, seed: number) => { const base = setup(crew, seed), at: BattleSetup = { ...base, autoFollow: false, seats: base.seats.map(seat => ({ ...seat, cpu: false })) }; return { at, battle: wounded(at, .45) }; };
    const owed = (at: BattleSetup, state: BattleState, seat = 0) => bill(standing(at, state, seat), state.rows[seat]!.health);
    // 配完一對，還沒守住就用護符守住
    const hold = (battle: Battle, a: number, b: number) => { expect(battle.command({ kind: 'pair', seat: 0, indices: [a, b] }).accepted).toBe(true); battle.advance(20_000); if (!battle.refusal({ kind: 'ward', seat: 0 })) battle.command({ kind: 'ward', seat: 0 }); battle.advance(20_000); return battle.state(); };
    for (const [seed, a, b, once] of [[121, 4, 17, true], [204, 9, 16, true], [16, 6, 16, false], [37, 5, 12, false]] as const) {
      const { at, battle } = open(1, seed), plan = battle.previewPair(0, a, b)!;
      // 一對就守住的，預覽就不寫；還沒守住的照寫
      expect([plan.safe, plan.roar], `種子 ${seed}`).toEqual(once ? [true, undefined] : [false, 3]);
      const ready = hold(battle, a, b); expect(ready).toMatchObject({ brokenBy: '', moonHits: [] }); expect(roarOf('dragon', ready)).toBe(3);
      expect(owed(at, ready).total).toBe(0);
      const more = open(1, seed).battle; hold(more, a, b); expect(more.command({ kind: 'continue', seat: 0 }).accepted).toBe(true); expect(owed(at, more.state()).moon).toBe(3);
      expect(battle.command({ kind: 'finish', seat: 0 }).accepted).toBe(true); battle.advance(20_000);
      expect(battle.state()).toMatchObject({ phase: 'end', roarLoss: 0, moonHits: [0], rows: [{ loss: 0 }] });
    }
    const { at, battle } = open(2, 61), state = hold(battle, 7, 16); expect(owed(at, state)).toMatchObject({ moon: 3, total: 3 });
    // 隊友已經打裂：自己這一刀就打碎；隊友那邊自己還沒守住，照寫
    const cracked = { ...state, encounter: { ...state.encounter, flags: { ...state.encounter.flags, cracks: 2 } } };
    expect(owed(at, cracked).moon).toBe(0); expect(owed(at, cracked, 1).moon).toBe(3);
  });
  it('先算月亮，再算牌；血不夠時月亮先扣滿', () => {
    expect(bill({ loss: 2, markLoss: 0, roar: 3 }, 10)).toEqual({ moon: 3, cards: 2, mark: 0, total: 5 }); expect(bill({ loss: 2, markLoss: 0, roar: 3 }, 4)).toEqual({ moon: 3, cards: 1, mark: 0, total: 4 }); expect(bill({ loss: 2, markLoss: 1 }, 10)).toEqual({ moon: 0, cards: 2, mark: 1, total: 3 });
  });
  it('其他首領和白龍前兩階沒有這兩個欄位', () => {
    for (const battle of [createBattle({ ...setup(2, 3), boss: 'crab' }), wounded(setup(2, 3), 1)]) { expect(standing(setup(2, 3), battle.state(), 0).roar).toBeUndefined(); expect(roarOf('dragon', battle.state())).toBe(0); }
  });
});

describe('天上的月亮', () => {
  const run = (moon: Moon, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) moon.step(1 / 60); };
  it('先裂一半，再炸碎，最後拼得回來', () => {
    const moon = new Moon(); moon.crack(); run(moon, .5); expect(moon.now).toMatchObject({ crack: 1, burst: 0, here: 1 });
    moon.shatter(); run(moon, 1); expect(moon.now).toMatchObject({ burst: 1, open: 1, rays: 0 });
    moon.mend(); run(moon, 1); expect(moon.now).toEqual({ crack: 0, burst: 0, fall: 0, here: 1, rays: 0, open: 0 });
  });
  it('沒破就砸到地上才碎，途中重來也回得到天上', () => {
    const moon = new Moon(); moon.drop(.75); run(moon, .4); expect(moon.now.fall).toBeGreaterThan(0); expect(moon.now.burst).toBe(0);
    run(moon, 1.5); expect(moon.now).toMatchObject({ fall: 1, burst: 1, here: 0 });
    moon.drop(.75); run(moon, .3); moon.mend(); run(moon, 1); expect(moon.now).toEqual({ crack: 0, burst: 0, fall: 0, here: 1, rays: 0, open: 0 });
    moon.set(1); expect(moon.now.crack).toBe(1);
    moon.set(3); expect(moon.now.here).toBe(0); moon.mend(); run(moon, 1); expect(moon.now.here).toBe(1);
  });
  it('暫停時停在半空，倍速時快一倍；減少動態時不砸下來，直接在天上碎', () => {
    const moon = new Moon(); moon.rate = 0; moon.drop(.6); run(moon, 1); expect(moon.now.fall).toBe(0);
    moon.rate = 2; run(moon, .26); expect(moon.now.fall).toBe(1);
    const still = new Moon(); still.land(true); run(still, 1); expect(still.now).toMatchObject({ fall: 0, burst: 1, here: 0 });
  });
  it('四階各是哪一顆月亮：初月是缺的，月蝕才是黑的', () => {
    expect(moods.map(({ full, frost, dark, crescent }) => [full, frost, dark, crescent])).toEqual([[1, 0, 0, 1], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]]);
    expect(eclipses).toEqual([0, 0, 0, 1]);
  });
});

it('四招都有動作，用到的素材都在，首領加戰場不超過 8 MB', () => {
  for (const { action } of Object.values(strikes)) expect(Object.keys(dragon.actions)).toContain(action);
  expect(Object.keys(strikes)).toHaveLength(4); expect(set).toBe('dragon'); expect(assets.has(card!)).toBe(true);
  const size = (folder: string) => readdirSync(folder).reduce((sum, name) => sum + statSync(`${folder}/${name}`).size, 0);
  const own = ['src/assets/bosses', 'src/assets/scenes'].flatMap(root => readdirSync(root).filter(name => /^dragon/.test(name)).map(name => `${root}/${name}`));
  expect(own.reduce((sum, folder) => sum + size(folder), 0)).toBeLessThan(8 * 2 ** 20);
});
