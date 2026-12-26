import { describe, expect, it } from 'vitest';
import { assets } from '../../src/game/shell/catalog';
import { createBattle, resumeBattle, type Battle, type BattleSetup, type BattleState } from '../../src/game/core';
import { seal } from '../../src/game/core/checkpoint';
import { type Frame, layoutHand } from '../../src/game/battle/layout';
import { Rail } from '../../src/game/battle/rail';
import { flowOf, flowRing, flowTime, slides, spans, zoneOf } from '../../src/game/battle/show/flow';
import { battleIds, battleOf } from '../../src/game/bosses/battle';
import { left, right } from '../../src/game/bosses/sand/battle';
import { heroes, heroIds, type Hero } from '../../src/hunt/heroes';
import { sandBattle } from '../../src/hunt/bosses/sand/battle';
import type { BossId } from '../../src/hunt/roster';

const { mechanic, strikes, set } = battleOf('sand'), { marks, tips } = mechanic!, flow = flowOf('sand')!;
const setup = (crew: number, seed: number, boss: BossId = 'sand'): BattleSetup => ({ boss, seed, freeControl: true, seats: Array.from({ length: crew }, (_, i) => ({ hero: heroIds[(seed + i) % heroIds.length]!, cpu: false })) });
/** 從首領剩這麼多血開始。 */
const wounded = (setup: BattleSetup, boss: number): Battle => {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!) as { data: { start: { progress: { boss: number } } } };
  data.start.progress.boss = boss;
  return resumeBattle(seal(data)).battle!;
};
/** 這一席所有配得起來的一對。 */
const pairs = (battle: Battle, seat: number) => battle.state().rows[seat]!.hand.flatMap((_, a, hand) => hand.flatMap((_, b) => b > a && battle.refusal({ kind: 'pair', seat, indices: [a, b] }) === null ? [[a, b] as const] : []));

describe('預覽說哪幾張會被流沙帶走', () => {
  it('和真的打下去一樣：牌序相同，動的就是流沙上剩下的那幾張；只剩一張或打倒首領就不動', () => {
    let some = 0, none = 0, ways = new Set<number>();
    for (let n = 1; n <= 40; n++) {
      const at = setup(1, n), make = () => n % 3 ? wounded(at, [150, 100, 25][n % 3]!) : createBattle(at), first = make(), { hand } = first.state().rows[0]!, zone = zoneOf('sand', hand)!;
      expect(hand.slice(zone.from, zone.to + 1).every(({ mark }) => mark)).toBe(true); expect(hand.filter(({ mark }) => mark)).toHaveLength(zone.to - zone.from + 1);
      ways.add(zone.way);
      for (const [a, b] of pairs(first, 0).filter((_, i) => i % 5 === n % 5)) {
        const plan = first.previewPair(0, a, b)!, battle = make();
        expect(battle.command({ kind: 'pair', seat: 0, indices: [a, b] }).accepted).toBe(true);
        const now = battle.state().rows[0]!.hand;
        if (now.length) expect(plan.hand.map(({ id }) => id)).toEqual(now.map(({ id }) => id));
        // 沒有流沙的話，剩下的牌會照原本的順序合攏；從那個樣子往箭頭方向挪一格，就是核心給的牌序
        const kept = new Set(plan.hand.map(({ id }) => id)), closed = hand.filter(({ id }) => kept.has(id)), on = closed.flatMap(({ mark }, i) => mark ? [i] : []);
        if (on.length < 2 || plan.defeats) { expect(plan.moved).toEqual([]); none++; continue; }
        expect(plan.moved).toEqual(on); some++;
        on.forEach((slot, i) => expect(plan.hand[on[(i + zone.way + on.length) % on.length]!]!.id).toBe(closed[slot]!.id));
        expect(plan.hand.some(({ mark }) => mark)).toBe(false);
      }
    }
    expect(some).toBeGreaterThan(100); expect(none).toBeGreaterThan(3); expect(ways).toEqual(new Set([-1, 1]));
  }, 30_000);
  it('第二對不會再動；其他首領從來沒有牌被帶走', () => {
    const battle = createBattle(setup(1, 7)), [a, b] = pairs(battle, 0)[0]!;
    battle.command({ kind: 'pair', seat: 0, indices: [a, b] }); battle.advance(6000);
    for (const [a, b] of pairs(battle, 0)) expect(battle.previewPair(0, a, b)!.moved).toEqual([]);
    for (const boss of ['crab', 'stone', 'forest', 'lava', 'frost', 'silk'] as const) { const other = createBattle(setup(2, 3, boss)); for (const [a, b] of pairs(other, 0).slice(0, 12)) expect(other.previewPair(0, a, b)!.moved, boss).toEqual([]); expect(zoneOf(boss, other.state().rows[0]!.hand)).toBeNull(); }
  }, 30_000);
  it('朗讀說得出哪幾張換了位置；沒有移動就不提', () => {
    const plan = { chain: 2, hand: [], safe: true, outside: 0, loss: 0, markLoss: 0, defeats: false };
    expect(Rail.describe('sand', { ...plan, moved: [4, 5, 6] })).toContain('流沙移動後，第 5 到 7 張換了位置');
    for (const text of [Rail.describe('sand', { ...plan, moved: [] }), Rail.describe('sand', plan), Rail.describe('crab', { ...plan, moved: [1, 2] })]) expect(text).not.toContain('換了位置');
    expect(flowRing(1, [2, 3], 20)).not.toContain('matrix'); expect(flowRing(-1, [2, 3], 20)).toContain('matrix');
  });
});

describe('牌列上的流沙', () => {
  const frame: Frame = { width: 667, height: 375, left: 18, right: 18, bottom: 14 };
  it('一排、兩排、三排都一格不漏，換排的地方接得起來', () => {
    for (const count of [6, 14, 18, 24, 28]) {
      const layout = layoutHand(count, 6, frame);
      for (let from = 0; from < count; from += 3) for (const size of [1, 4, 6, 8, 10]) {
        const to = Math.min(count - 1, from + size - 1), list = spans(layout, { from, to, way: 1 });
        expect(list.flatMap(([row, first, last]) => Array.from({ length: last - first + 1 }, (_, i) => row * layout.per + first + i))).toEqual(Array.from({ length: to - from + 1 }, (_, i) => from + i));
      }
    }
  });
  it('同一排的隔壁用滑的；繞到另一頭和換排要沉下去再冒出來', () => {
    const layout = { per: 9 };
    expect([slides(layout, 3, 4), slides(layout, 4, 3), slides(layout, 8, 9), slides(layout, 9, 8), slides(layout, 2, 6)]).toEqual([true, true, false, false, false]);
  });
  it('移動在半秒內演完，倍速時更快', () => { expect(flowTime(1)).toBeLessThanOrEqual(500); expect(flowTime(2)).toBeLessThan(flowTime(1)); expect(flowTime(2)).toBeGreaterThan(250); });
  it('左右兩種箭頭和規則用的圖示相同，各有自己的圖；接起來是一整條，也沒有高到蓋住花色', () => {
    const icons = new Set<string>();
    for (const roll of [0, .99]) { const row = Array.from({ length: 8 }, (_, id) => ({ id, color: 0 })) as { id: number; color: number; mark?: { icon: string } }[]; sandBattle.setup!({ form: 0, rows: [row] } as never, () => roll); for (const { mark } of row) if (mark) icons.add(mark.icon); }
    expect(icons).toEqual(new Set([left, right])); expect(flow.ways).toEqual({ [left]: -1, [right]: 1 });
    for (const { image, box: [x, y, wide, high] } of [marks![left]!, marks![right]!]) { expect(assets.has(image)).toBe(true); expect(x + wide).toBeGreaterThanOrEqual(106); expect(y + high).toBeLessThanOrEqual(24); }
    for (const id of [flow.pit, flow.chip]) expect(assets.has(id), id).toBe(true);
    for (const id of battleIds().filter(id => id !== 'sand')) expect(flowOf(id as BossId), id).toBeUndefined();
  });
  const state = (form: number, hand: object[]) => ({ phase: 'play', attack: { form }, rows: [{ pairs: 2, hand }] }) as unknown as BattleState;
  it('看到流沙、看到砂牌時各提醒一次；四個人各有說法，一句 16 字內', () => {
    const [sand, fifth] = ['flow', 'sand-card'].map(id => tips!.find(tip => tip.id === id)!), on = { color: 1, mark: { icon: left } };
    expect([sand!.when(state(0, [on, on]), 0), sand!.when(state(0, [on]), 0), sand!.when(state(0, [{ color: 1 }]), 0)]).toEqual([true, false, false]);
    expect([fifth!.when(state(3, [{ color: 4 }]), 0), fifth!.when(state(3, [{ color: 1 }]), 0), fifth!.when(state(2, [{ color: 4 }]), 0)]).toEqual([true, false, false]);
    for (const { say } of tips!) for (const hero of Object.keys(heroes) as Hero[]) { expect(say[hero]).toBeTruthy(); expect([...say[hero]].length, say[hero]).toBeLessThanOrEqual(16); }
  });
  it('四招都有自己的動作，戰場是流沙遺跡', () => { expect(Object.values(strikes).map(({ action }) => action)).toEqual(['sting', 'whirl', 'storm', 'burial']); expect(set).toBe('sand'); });
});
