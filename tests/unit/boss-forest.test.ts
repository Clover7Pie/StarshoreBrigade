import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, type Battle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { AidBook } from '../../src/game/battle/aid';
import { defaultSetup } from '../../src/game/battle/request';
import { battleIds, battleOf } from '../../src/game/bosses/battle';
import { seed as icon } from '../../src/game/bosses/forest/battle';
import { eclipses, lit, moods } from '../../src/game/stage/sets/forest/moods';
import { heroes, heroIds, type Hero } from '../../src/hunt/heroes';
import { forestBattle } from '../../src/hunt/bosses/forest/battle';
import type { BossId } from '../../src/hunt/roster';

const { mechanic, strikes } = battleOf('forest'), { marks, mend, tips } = mechanic!;
const setup = (boss: BossId, crew: number, seed: number): BattleSetup => ({ boss, seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu: false })) });
/** 從首領剩這麼多血開始。 */
const wounded = (setup: BattleSetup, boss: number): Battle => {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
};
const pairsOf = (battle: Battle, seat: number) => {
  const { hand } = battle.state().rows[seat]!;
  return hand.flatMap((_, a) => hand.flatMap((_, b) => b > a && !battle.refusal({ kind: 'pair', seat, indices: [a, b] }) ? [[a, b] as const] : []));
};
const healed = (show: ReturnType<Battle['command']>['show']) => show.flatMap(entry => entry.type === 'move' ? entry.steps : []).reduce((sum, step) => sum + (step.kind === 'boss-heal' ? step.points : 0), 0);

describe('預覽的回血量', () => {
  it('和真的打下去的回血相同，連動、滿血上限都算進去；問了不會動到戰況', () => {
    let some = 0, linked = 0, capped = 0;
    for (let n = 1; n <= 24; n++) {
      const crew = n % 4 + 1, battle = n % 3 ? wounded(setup('forest', crew, n), 60 * crew) : createBattle(setup('forest', crew, n)), pairs = pairsOf(battle, 0);
      for (const [a, b] of pairs.filter((_, i) => i % 5 === 0)) {
        const { hand } = battle.state().rows[0]!, before = JSON.stringify(battle.snapshot()), plan = battle.previewPair(0, a, b)!;
        expect(JSON.stringify(battle.snapshot())).toBe(before);
        const trial = resumeBattle(battle.checkpoint()!).battle!, { accepted, show } = trial.command({ kind: 'pair', seat: 0, indices: [a, b] });
        if (!accepted) continue;
        expect(plan.heal).toBe(healed(show));
        const left = new Set(plan.hand.map(({ id }) => id)), mine = 2 * hand.filter(({ id, mark }) => mark && !left.has(id)).length;
        if (plan.heal) some++;
        if (plan.linkedSeats.length && plan.heal! > mine) linked++;
        if (mine > plan.heal!) capped++;
      }
    }
    expect(some).toBeGreaterThan(20);
    // 照「顆數 × 2」算會錯的兩種情形都真的遇到過
    expect(linked + capped).toBeGreaterThan(0);
  });
  it('選了第一張之後的每一張，和單獨問的相同', () => {
    const battle = wounded(setup('forest', 2, 5), 90);
    for (const { index, heal } of battle.previewPartners(0, 0)) expect(heal).toBe(battle.previewPair(0, 0, index)!.heal);
  });
  it('不會回血的首領一律是 0', () => {
    for (const boss of ['crab', 'stone'] as const) { const battle = createBattle(setup(boss, 2, 3)); for (const [a, b] of pairsOf(battle, 0).slice(0, 12)) expect(battle.previewPair(0, a, b)!.heal).toBe(0); }
  });
});

describe('援護斬的回血預覽', () => {
  it('斬到種子會讓巨鹿回血時，預覽和真的斬下去一樣；巨蟹一律是 0', () => {
    let some = 0;
    for (const boss of ['forest', 'crab'] as const) for (let n = 1; n <= 60; n++) {
      const at: BattleSetup = { ...defaultSetup, boss, seed: n, freeControl: true }, waiting = () => { const battle = createBattle(at); battle.advance(15_000); return battle; }, battle = waiting();
      const seat = [1, 2, 3].find(seat => battle.refusal({ kind: 'aim', seat }) === null);
      if (seat === undefined) continue;
      const book = new AidBook({ battle, version: 0 }, at), { hand } = battle.state().rows[seat]!, before = JSON.stringify(battle.snapshot());
      for (let index = 0; index < hand.length; index += 2) {
        const plan = book.read(seat, index), { accepted, show } = waiting().command({ kind: 'aid', seat, indices: [index] });
        expect(!!plan).toBe(accepted);
        if (!plan) continue;
        expect(plan.heal).toBe(healed(show));
        if (boss === 'crab') expect(plan.heal).toBe(0); else if (plan.heal) { some++; if (process.env.SHOW) console.log(n, seat, index, plan.heal); }
      }
      expect(JSON.stringify(battle.snapshot())).toBe(before);
    }
    expect(some).toBeGreaterThan(5);
  });
});

describe('巨鹿的種子', () => {
  it('規則放的圖示有自己的圖；標記左右不會碰到隔壁的牌', () => {
    const row = [{ id: 1, color: 0 }] as { id: number; color: number; mark?: { icon: string } }[];
    forestBattle.setup!({ form: 0, rows: [row] } as never, () => 0);
    expect(row[0]!.mark!.icon).toBe(icon);
    const { image, box: [left, , wide], wilt } = marks![icon]!;
    expect(assets.has(image)).toBe(true); expect(assets.has(mend!.image)).toBe(true); expect(wilt).toBe(true);
    expect(left).toBeGreaterThanOrEqual(-14); expect(left + wide).toBeLessThanOrEqual(114);
  });
  it('只有巨鹿換了標記和回血演出，巨蟹、玄龜照舊', () => {
    for (const id of battleIds().filter(id => ['crab', 'stone'].includes(id))) { const { mechanic } = battleOf(id as BossId); expect(mechanic?.marks).toBeUndefined(); expect(mechanic?.mend).toBeUndefined(); }
  });
  const state = (form: number, hand: object[]) => ({ phase: 'play', attack: { form }, rows: [{ pairs: 2, hand }] }) as unknown as BattleState;
  it('看到種子、看到芽牌時各提醒一次；四個人各有說法，一句 16 字內', () => {
    const [seeds, bud] = ['seed', 'bud-card'].map(id => tips!.find(tip => tip.id === id)!);
    expect(seeds!.when(state(0, [{ color: 1, mark: { icon } }]), 0)).toBe(true); expect(seeds!.when(state(0, [{ color: 1 }]), 0)).toBe(false);
    expect(bud!.when(state(3, [{ color: 4 }]), 0)).toBe(true); expect(bud!.when(state(3, [{ color: 1 }]), 0)).toBe(false); expect(bud!.when(state(2, [{ color: 4 }]), 0)).toBe(false);
    for (const { say } of tips!) for (const hero of Object.keys(heroes) as Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
  });
  it('四招都有自己的動作', () => expect(Object.values(strikes).map(({ action }) => action)).toEqual(['sprout', 'tangle', 'awaken', 'revive']));
});

it('日蝕的夜裡沒有斜射的陽光和光斑，其他階段有', () => {
  expect(eclipses).toEqual([0, 0, 0, 1]);
  expect(moods.map(({ beam }) => beam > 0)).toEqual([true, true, true, false]);
  for (const mood of moods) expect(lit(mood, 1).beam).toBe(0);
});
