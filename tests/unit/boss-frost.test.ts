import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, describeRefusal, resumeBattle, type Battle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { AidBook } from '../../src/game/battle/aid';
import { Rail } from '../../src/game/battle/rail';
import { defaultSetup } from '../../src/game/battle/request';
import { casingIn, casingOf, linkBody } from '../../src/game/battle/show/casing';
import { battleIds, battleOf } from '../../src/game/bosses/battle';
import { lock as icon } from '../../src/game/bosses/frost/battle';
import { heroes, heroIds, type Hero } from '../../src/hunt/heroes';
import { frostBattle } from '../../src/hunt/bosses/frost/battle';
import type { BossId } from '../../src/hunt/roster';

const { mechanic, strikes } = battleOf('frost'), { marks, tips } = mechanic!, casing = marks![icon]!.casing!;
const setup = (crew: number, seed: number): BattleSetup => ({ boss: 'frost', seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu: false })) });
/** 從首領剩這麼多血開始。 */
const wounded = (setup: BattleSetup, boss: number): Battle => {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
};
const lockedIn = (battle: Battle, seat: number) => battle.state().rows[seat]!.hand.filter(({ mark }) => mark?.locked).map(({ id }) => id);

describe('破冰幾張', () => {
  it('核心預覽說會破幾張，真的打下去就少幾張；冰封的牌永遠配不了', () => {
    let some = 0, many = 0;
    for (let n = 1; n <= 24; n++) {
      const crew = n % 4 + 1, at = setup(crew, n), battle = n % 3 ? wounded(at, 60 * crew) : createBattle(at);
      for (let seat = 0; seat < crew; seat++) {
        const { hand } = battle.state().rows[seat]!, before = lockedIn(battle, seat), found: { a: number; b: number; freed: number }[] = [];
        for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) {
          const why = battle.refusal({ kind: 'pair', seat, indices: [a, b] });
          if (hand[a]!.mark?.locked || hand[b]!.mark?.locked) expect(why).toBe('card-locked');
          else if (!why) found.push({ a, b, freed: battle.previewPair(seat, a, b)!.freed! });
        }
        const best = found.sort((x, y) => y.freed - x.freed)[0];
        if (!best) continue;
        // 先後手的連動會動到別排，只比這一排、這道指令算完的那一刻
        const { accepted } = battle.command({ kind: 'pair', seat, indices: [best.a, best.b] });
        if (!accepted) continue;
        const left = new Set(battle.state().rows[seat]!.hand.map(({ id }) => id));
        expect(before.filter(id => !left.has(id))).toHaveLength(best.freed);
        if (best.freed) some++; if (best.freed > 1) many++;
        battle.advance(20_000);
        if (!battle.state().boss || battle.state().phase !== 'play') break;
      }
    }
    expect(some).toBeGreaterThan(8); expect(many).toBeGreaterThan(0);
  }, 30_000);
  it('援護斬可以直接斬冰封的牌；破冰幾張和真的斬下去一樣', () => {
    let some = 0, direct = 0;
    for (let n = 1; n <= 120; n++) {
      const at: BattleSetup = { ...defaultSetup, boss: 'frost', seed: n, freeControl: true }, waiting = () => { const battle = createBattle(at); battle.advance(15_000); return battle; }, battle = waiting();
      const seat = [1, 2, 3].find(seat => battle.refusal({ kind: 'aim', seat }) === null);
      if (seat === undefined) continue;
      const book = new AidBook({ battle, version: 0 }, at), before = lockedIn(battle, seat);
      battle.state().rows[seat]!.hand.forEach((card, index) => {
        const plan = book.read(seat, index), after = waiting(), { accepted } = after.command({ kind: 'aid', seat, indices: [index] });
        expect(!!plan).toBe(accepted);
        if (!plan) return;
        const left = new Set(after.state().rows[seat]!.hand.map(({ id }) => id));
        expect(plan.freed).toBe(before.filter(id => !left.has(id)).length);
        if (plan.freed) some++;
        if (card.mark?.locked) { expect(plan.freed).toBeGreaterThan(0); direct++; }
      });
    }
    expect(some).toBeGreaterThan(5); expect(direct).toBeGreaterThan(0);
  }, 30_000);
  it('標籤和朗讀都寫得出來；沒有破冰就和其他首領一樣', () => {
    expect(linkBody('frost', 3, 0, 54)).toBe('3 連'); expect(linkBody('frost', undefined, 0, 54)).toBe('…'); expect(linkBody('crab', 3, 1, 54)).toBe('3 連');
    expect(linkBody('frost', 3, 2, 54)).toBe('3 連<b>破冰2</b>'); expect(linkBody('frost', 3, 2, 44)).toMatch(/^3 連<b><img [^>]+>2<\/b>$/);
    const plan = { chain: 3, hand: [], safe: true, outside: 0, loss: 0, markLoss: 0, defeats: false };
    expect(Rail.describe('frost', { ...plan, freed: 2 })).toContain('破冰 2 張'); expect(Rail.describe('frost', plan)).not.toContain('破冰');
  });
});

describe('冰封牌', () => {
  it('規則放的圖示有自己的圖：冰封、裂開、小圖；左右不會碰到隔壁的牌', () => {
    const row = [{ id: 1, color: 0 }] as { id: number; color: number; mark?: { icon: string } }[];
    frostBattle.setup!({ form: 0, rows: [row] } as never, () => 0);
    expect(row[0]!.mark!.icon).toBe(icon);
    const { image, box: [left, , wide], wilt, blast } = marks![icon]!;
    for (const name of [image, casing.crack, casing.chip]) expect(assets.has(name), name).toBe(true);
    expect([wilt, blast]).toEqual([undefined, undefined]);
    expect(left).toBeGreaterThanOrEqual(-14); expect(left + wide).toBeLessThanOrEqual(114);
  });
  it('只有九尾狐的標記把牌封住，其他首領照舊', () => {
    expect(casingIn('frost')).toBe(casing); expect(casingOf('frost', icon)).toBe(casing); expect(casingOf('frost', undefined)).toBeUndefined();
    for (const id of battleIds().filter(id => id !== 'frost')) expect(casingIn(id as BossId), id).toBeUndefined();
  });
  it('點了冰封的牌，說不能配、也說怎麼破', () => { const said = describeRefusal('card-locked'); for (const word of ['不能配', '連消', '援護斬', '破冰']) expect(said).toContain(word); });
  const state = (form: number, hand: object[]) => ({ phase: 'play', attack: { form }, rows: [{ pairs: 2, hand }] }) as unknown as BattleState;
  it('看到冰封、看到鏡牌時各提醒一次；四個人各有說法，一句 16 字內', () => {
    const [ice, mirror] = ['ice', 'mirror-card'].map(id => tips!.find(tip => tip.id === id)!);
    expect(ice!.when(state(0, [{ color: 1, mark: { icon } }]), 0)).toBe(true); expect(ice!.when(state(0, [{ color: 1 }]), 0)).toBe(false);
    expect(mirror!.when(state(3, [{ color: 4 }]), 0)).toBe(true); expect(mirror!.when(state(3, [{ color: 1 }]), 0)).toBe(false); expect(mirror!.when(state(2, [{ color: 4 }]), 0)).toBe(false);
    for (const { say } of tips!) for (const hero of Object.keys(heroes) as Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
  });
  it('四招都有自己的動作，戰場是永凍雪原', () => { expect(Object.values(strikes).map(({ action }) => action)).toEqual(['fang', 'mirror', 'blizzard', 'zero']); expect(battleOf('frost').set).toBe('frost'); });
});
