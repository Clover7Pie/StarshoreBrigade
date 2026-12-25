// 規則書的示意要和實際規則一致：數字拿真正的結算和戰鬥核心對。
import { describe, expect, it } from 'vitest';
import { createBattle } from '../../src/game/core';
import { aidCards, blows, bossDemos, chainCards, collapse, crabTally, deal, concepts, deckFull, demoCrew, dragonRoar, eclipseBoost, frostBoard, gate, sandBoard, silkBoard, stoneRate, wardCells, type Demo, type Frame } from '../../src/game/screens/rules/data';
import { waveDamage } from '../../src/hunt/damage';
import { chargeAfter } from '../../src/hunt/heroes';
import { maxCharge } from '../../src/hunt/balance';
import { formAt, settleEncounter, spellAt, canPair, type BossBattle } from '../../src/hunt/encounter';
import { bossIds, bosses } from '../../src/hunt/roster';
import { cascade } from '../../src/hunt/rules';
import { baseDefense } from '../../src/hunt/wave';

const demoOf = (id: string) => concepts.find(page => page.id === id)!.demo();
const every = (): [string, Demo][] => [...concepts.map(page => [page.id, page.demo()] as [string, Demo]), ...bossIds.map(id => [id, bossDemos[id]()] as [string, Demo])];
/** 就照示意裡這一格的手牌收招，實際會扣幾血。 */
function settle(frame: Frame) {
  const { cards, defense = baseDefense } = frame.hands![0]!;
  const nothing: BossBattle = {};
  const ctx = { form: 0, wave: 1, rows: [[]], pairs: [2], counts: [0, 0, 0, 0, 0], pending: [], flags: {} };
  return settleEncounter(nothing, ctx, [{ hero: 'chidori', row: cards.map(card => card.color), defense, health: 8 }], 100).losses[0]!;
}

describe('圖解規則', () => {
  it('每個概念和每隻首領都有一頁，一到兩句話', () => {
    expect(concepts.map(page => page.id)).toEqual(['pair', 'chain', 'guard', 'follow', 'skill', 'ward', 'aid', 'evolve', 'deck', 'retry']);
    expect(Object.keys(bossDemos).sort()).toEqual([...bossIds].sort());
    for (const page of concepts) {
      expect([...page.name].length).toBeGreaterThanOrEqual(2);
      expect([...page.name].length).toBeLessThanOrEqual(4);
      expect(page.text.match(/。/g)!.length).toBeLessThanOrEqual(2);
      expect([...page.text].length).toBeLessThanOrEqual(48);
    }
  });

  it('示意的話都短，手指指的牌一定在手上，消掉的牌不會自己回來', () => {
    for (const [id, demo] of every()) {
      expect(demo.frames.some(frame => frame.still), id).toBe(true);
      for (const [i, frame] of demo.frames.entries()) {
        expect([...frame.say].length, `${id}：${frame.say}`).toBeLessThanOrEqual(19);
        if (typeof frame.finger === 'object') expect(frame.hands![frame.finger.hand]!.cards.map(card => card.id), id).toContain(frame.finger.card);
        const next = demo.frames[i + 1];
        // 手指點著牌的下一步，牌只會變少。
        if (next && typeof frame.finger === 'object') {
          const before = new Set(frame.hands![frame.finger.hand]!.cards.map(card => card.id));
          for (const card of next.hands![frame.finger.hand]!.cards) expect(before.has(card.id), id).toBe(true);
        }
      }
    }
  });

  it('連消示意照合攏規則走，至少三連', () => {
    const steps = cascade(chainCards.map(card => card.color), 2, 3);
    expect(steps.length).toBeGreaterThanOrEqual(3);
    const sizes = demoOf('chain').frames.slice(2).map(frame => frame.hands![0]!.cards.length);
    expect(sizes).toEqual(collapse(chainCards, 2, 3).map(left => left.length));
  });

  it('框外幾張扣幾血；剩下的牌消進框裡就不扣', () => {
    const frames = demoOf('guard').frames;
    for (const frame of frames) {
      expect(frame.hp!.lose).toBe(settle(frame));
      expect(frame.guard).toBe(Math.max(0, frame.hands![0]!.cards.length - baseDefense));
    }
    expect(frames.some(frame => frame.hp!.lose! > 0)).toBe(true);
    expect(frames.at(-1)!.hp!.lose).toBe(0);
  });

  it('護符：戰鬥核心確實多守 3 格，第一對之前不能用', () => {
    const battle = createBattle({ boss: 'crab', seed: 5, seats: [{ hero: 'chidori', cpu: false }] });
    expect(battle.refusal({ kind: 'ward', seat: 0 })).toBe('pair-first');
    for (let i = 0; i < 200 && battle.state().rows[0]!.state === 'free'; i++) {
      const hand = battle.state().rows[0]!.hand;
      const done = hand.some((_, a) => hand.some((_, b) => b > a && battle.command({ kind: 'pair', seat: 0, indices: [a, b] }).accepted));
      if (!done) break;
      battle.advance(60_000);
    }
    const before = battle.state().rows[0]!.defense;
    expect(battle.command({ kind: 'ward', seat: 0 }).accepted).toBe(true);
    expect(battle.state().rows[0]!.defense - before).toBe(wardCells);
    const last = demoOf('ward').frames.at(-1)!;
    expect(last.hands![0]!.defense).toBe(baseDefense + wardCells);
    expect(settle(last)).toBe(0);
    expect(settle(demoOf('ward').frames[0]!)).toBeGreaterThan(0);
  });

  it('援護斬斬一張會接著連消，最後守住', () => {
    expect(cascade(aidCards.map(card => card.color), 2).length).toBeGreaterThan(1);
    const frames = demoOf('aid').frames;
    expect(settle(frames[0]!)).toBeGreaterThan(0);
    expect(settle(frames.at(-1)!)).toBe(0);
  });

  it('換階照血量門檻，最後可以跳階打倒', () => {
    const frames = demoOf('evolve').frames;
    for (const frame of frames) if (frame.boss!.life > 0) expect(formAt(frame.boss!.life, demoCrew, 'crab')).toBe(frame.boss!.form);
    expect(frames.at(-1)!.boss!.life).toBe(0);
    expect(frames.at(-2)!.boss!.life).toBeGreaterThan(0);
    expect(gate(1)).toBeGreaterThan(gate(2));
  });

  it('牌陣存到門檻才追加', () => {
    expect(spellAt('crab', 0, demoCrew, deckFull - 1).bonus).toBe(0);
    expect(spellAt('crab', 0, demoCrew, deckFull).bonus).toBeGreaterThan(0);
    const frames = demoOf('deck').frames;
    expect(frames[2]!.boss!.deck! - frames[0]!.boss!.deck!).toBe(frames[0]!.boss!.life - frames[2]!.boss!.life);
  });

  /** 找一局第一席一開始就能打出 `chain` 連以上的戰鬥，傳回戰鬥和那一對。 */
  function opening(boss: 'crab', chain: number, fits: (colors: number[], a: number, b: number) => boolean = () => true) {
    for (let seed = 1; seed < 3000; seed++) {
      const battle = createBattle({ boss, seed, seats: [{ hero: 'chidori', cpu: false }, { hero: 'homura', cpu: false }] });
      const colors = battle.state().rows[0]!.hand.map(card => card.color);
      for (let a = 0; a < colors.length; a++) for (let b = a + 1; b < colors.length; b++)
        if (colors[a] === colors[b] && cascade(colors, a, b).length >= chain && fits(colors, a, b)) return { battle, colors, a, b };
    }
    throw Error('找不到合適的牌局');
  }

  it('牌陣張數照戰鬥核心：打掉的點數先加進去，4 連再震碎', () => {
    const { battle, colors, a, b } = opening('crab', 4);
    const before = battle.state().rival, life = battle.state().boss;
    expect(battle.command({ kind: 'pair', seat: 0, indices: [a, b] }).accepted).toBe(true);
    const end = crabTally(colors, a, b, before).at(-1)!;
    expect(battle.state().rival).toBe(end.deck);
    expect(life - battle.state().boss).toBe(end.damage);
    // 有加也有震掉：不震的話牌陣更多。
    const shown = crabTally([...colors], a, b, before);
    expect(shown.reduce((n, step) => n + step.scattered, 0)).toBeGreaterThan(0);
    expect(shown.at(-1)!.damage).toBe(blows(waveDamage(bosses.crab), deal(colors), a, b).reduce((x, y) => x + y));
  });

  it('迅雷斬：先扣整條充能，斬掉和連消的雷牌再充回去（和戰鬥核心一致）', () => {
    let checked = 0;
    for (let seed = 1; seed < 2000 && checked < 5; seed++) {
      // 雷光紋章開場就有 16 點，本波兩對雷牌就能充滿。
      const battle = createBattle({ boss: 'crab', seed, seats: [{ hero: 'chidori', cpu: false, passive: 'thunder' }, { hero: 'homura', cpu: false }] });
      for (let turn = 0; turn < 2; turn++) {
        const colors = battle.state().rows[0]!.hand.map(card => card.color);
        const at = colors.flatMap((color, i) => color === 2 ? [i] : []);
        if (at.length > 1) battle.command({ kind: 'pair', seat: 0, indices: [at[0]!, at[1]!] });
        battle.advance(60_000);
      }
      if (battle.refusal({ kind: 'active', seat: 0 })) continue;
      const { charge, hand } = battle.state().rows[0]!, removed = hand.map(card => card.color);
      expect(battle.command({ kind: 'active', seat: 0 }).accepted).toBe(true);
      const after = battle.state().rows[0]!;
      for (const card of after.hand) removed.splice(removed.indexOf(card.color), 1);
      expect(after.charge).toBe(chargeAfter(charge - maxCharge, removed, 'chidori'));
      expect(after.charge).toBeGreaterThan(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
    const frames = demoOf('skill').frames;
    expect(frames.at(-1)!.charge).toBeGreaterThan(0);
  });

  it('首領頁的話取自首領資料，示意照各自的機制', () => {
    for (const id of bossIds) expect(bossDemos[id]().boss).toBe(id);
    expect(bosses.crab.hint).toContain('4 連');
    expect(bossDemos.crab().frames.at(-1)!.say).toContain('震碎 10 張');
    expect([dragonRoar(0), dragonRoar(1), dragonRoar(2)]).toEqual([3, 3, 0]);
    expect(bossDemos.lava().frames.at(-1)!.hp!.lose).toBe(1);
    const frost = frostBoard(), locked = frost.rows[0]!.findIndex(card => card.mark?.locked);
    expect(canPair(frost, 0, locked, 3)).toBe(false);
    expect(bossDemos.frost().frames.at(-1)!.hands![0]!.cards.some(card => card.mark)).toBe(false);
    const forest = bossDemos.forest().frames;
    expect(forest.at(-1)!.boss!.life - forest[2]!.boss!.life).toBe(2);
    expect(forest[2]!.boss!.life).toBeLessThan(forest[0]!.boss!.life);
    // 說種子枯萎的那一格，前一格要真的還留著種子。
    const seeds = (frame: Frame) => frame.hands![0]!.cards.filter(card => card.mark).length;
    expect([seeds(forest[0]!), seeds(forest.at(-2)!), seeds(forest.at(-1)!)]).toEqual([2, 1, 0]);
    expect(bossDemos.thunder().frames.at(-1)!.say).toContain('追加合擊');
    const sand = bossDemos.sand().frames, moved = sand.at(-1)!.hands![0]!.cards.map(card => card.id), kept = sand.at(-2)!.hands![0]!.cards.map(card => card.id);
    expect([...moved].sort()).toEqual([...kept].sort());
    expect(moved).not.toEqual(kept);
    expect(sandBoard().rows[0]!.filter(card => card.mark).length).toBe(4);
    const silk = bossDemos.silk().frames;
    expect(silkBoard().rows.flat().filter(card => card.mark?.link === 1).length).toBe(2);
    expect(silk.at(-1)!.hands![0]!.cards.length).toBeLessThan(silk[0]!.hands![0]!.cards.length);
    expect(stoneRate('first', 0)).toBeLessThan(0);
    expect(stoneRate('second', 1)).toBeGreaterThan(0);
    // 說第二對更痛，跳出來的數字就要更大：第二對的第一下就贏過第一對。
    const hits = bossDemos.stone().frames.flatMap(frame => frame.foe?.hurt ?? []);
    expect(hits[1]).toBeGreaterThan(hits[0]!);
    expect([eclipseBoost(1).colors, eclipseBoost(2).colors]).toEqual([[0, 2], [1, 3]]);
  });
});
