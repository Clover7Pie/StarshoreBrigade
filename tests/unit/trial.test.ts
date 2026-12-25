import { describe, expect, test } from 'vitest';
import { elementMove, waveDamage } from '../../src/hunt/damage';
import { replayOpening } from '../../src/hunt/heroes';
import { bossIds, bosses } from '../../src/hunt/roster';
import { cascade, resolveMove, swords, validPair, type Weapon } from '../../src/hunt/rules';
import { createBattle } from '../../src/game/core';
import { bestOf, demoHands, play, sampleHand, type Trial } from '../../src/game/screens/trial/data';
import { heldKey, heldOpening, keepOpening, type Held } from '../../src/game/screens/trial/record';

const all = Object.keys(swords) as Weapon[];
const hands = [sampleHand, ...Object.values(demoHands), [0, 1, 1, 0, 2, 3, 3, 2, 0, 0, 1, 2]];
const plain = (cards: readonly number[], target: Trial['target'] = 'crab'): Trial => ({ cards, held: null, target });

describe('同牌試劍和舊版算得一樣', () => {
  test('十一把劍，固定手牌上每一對的連數和傷害', () => {
    expect(all).toHaveLength(11);
    for (const target of ['crab', 'dragon', 'eclipse'] as const) for (const cards of hands) for (const sword of all)
      for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
        if (!validPair(cards, a, b, false, sword)) continue;
        // 舊版 port.js：elementMove(waveDamage(目標), resolveMove(手牌, cascade(手牌, a, b)))
        const old = elementMove(waveDamage(bosses[target]), resolveMove(cards, cascade(cards, a, b)));
        const now = play(plain(cards, target), a, b, sword);
        expect([now.chain, now.power, now.hits.map(hit => hit.points)]).toEqual([old.hits.length, old.power, old.hits.map(hit => hit.points)]);
      }
  });
  test('舊版瀏覽器測試寫死的三個結果', () => {
    for (const [sword, a, b, chain, power] of [['basic', 3, 10, 3, 17], ['crab', 4, 5, 5, 28], ['dragon', 11, 13, 5, 32]] as const) {
      expect(validPair(sampleHand, a, b, false, sword)).toBe(true);
      expect(play(plain(sampleHand), a, b, sword)).toMatchObject({ chain, power });
    }
  });
  test('每把劍最好的一手就是它能配的對裡傷害最高的', () => {
    for (const cards of hands) {
      const best = bestOf(plain(cards));
      for (const sword of all) {
        let top = 0;
        for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++)
          if (validPair(cards, a, b, false, sword)) top = Math.max(top, play(plain(cards), a, b, sword).power);
        expect(best.get(sword)?.power ?? 0).toBe(top);
      }
    }
  });
  test('示範牌讓那把劍比旅劍打得多，而且是靠劍技', () => {
    for (const sword of all.filter(id => id !== 'basic')) {
      const cards = demoHands[sword], best = bestOf(plain(cards)), mine = best.get(sword)!;
      expect(cards).toHaveLength(20);
      expect(mine.power, sword).toBeGreaterThan(best.get('basic')!.power);
      expect(cards[mine.pair[0]], sword).not.toBe(cards[mine.pair[1]]);
    }
  });
  test('每一隻首領的屬性都能算', () => {
    for (const target of bossIds) expect(bestOf(plain(sampleHand, target)).get('basic')!.power).toBeGreaterThan(0);
  });
});

function disk() {
  const kept = new Map<string, string>();
  const store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
  return { kept, access: () => store };
}

/** 真的打一場：焰華拿赤潮劍打第一對，收下核心回報的起手。 */
function fought() {
  const battle = createBattle({ boss: 'crab', seed: 3, seats: [
    { hero: 'homura', weapon: 'crab', passive: 'lava', style: 'steady', cpu: false },
    { hero: 'yukino', weapon: 'basic', passive: null, style: 'steady', cpu: false },
  ] });
  const cards = battle.state().rows[0]!.cards;
  for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++)
    if (battle.command({ kind: 'pair', seat: 0, indices: [a, b] }).accepted) return battle.report('finish');
  throw Error('沒有可配的牌');
}

describe('實戰那一手', () => {
  const report = fought(), saved = disk();
  keepOpening(report, saved.access);
  const held = heldOpening(saved.access)!;
  const trial: Trial = { cards: held.row, held, target: held.boss };

  test('同一把劍同一對照當時的紀錄，換劍帶著當時的加成', () => {
    const [x, y] = held.pair as [number, number];
    expect(play(trial, x, y, 'crab')).toMatchObject({ chain: held.chain, power: held.power });
    for (const sword of all) for (let a = 0; a < held.row.length; a++) for (let b = a + 1; b < held.row.length; b++) {
      if (held.locked.includes(a) || held.locked.includes(b) || !validPair(held.row, a, b, false, sword) || sword === 'crab' && a === x && b === y) continue;
      const old = replayOpening(held, held.row, cascade(held.row, a, b));
      expect(play(trial, a, b, sword)).toMatchObject({ chain: old.hits.length, power: old.power });
    }
    // 焰華的燃燒、被動都算在記下的傷害裡
    expect(held.power).toBeGreaterThanOrEqual(play(plain(held.row), x, y, 'crab').power);
  });
  test('當時連到一半首領就倒了：每把劍都比完整的連消；紀錄比實際長也不會壞', () => {
    const row = [2, 1, 0, 0, 1, 2], pair = [2, 3];
    const full = cascade(row, 2, 3).length, hit = held.hits[0]!;
    expect(full).toBeGreaterThan(1);
    for (const count of [1, full + 2]) {
      const cut = { ...held, row, pair, locked: [], chain: count, hits: Array.from({ length: count }, () => hit) };
      const both = (['crab', 'basic'] as const).map(sword => play({ cards: row, held: cut, target: held.boss }, 2, 3, sword));
      expect(both[0]).toEqual(both[1]);
      expect(both[0]!.chain).toBe(full);
      expect(both[0]!.steps).toHaveLength(full);
    }
  });
  test('冰封的牌不能選', () => {
    const frozen: Trial = { ...trial, held: { ...held, locked: [0] } };
    for (const best of bestOf(frozen).values()) if (best) expect(best.pair).not.toContain(0);
  });
  test('打完才記；沒有起手就清掉；缺欄位的不用', () => {
    const { kept, access } = disk();
    keepOpening(report, access);
    expect(heldOpening(access)).toMatchObject({ boss: 'crab', weapon: 'crab', power: held.power });
    keepOpening({ event: 'progress', boss: 'crab', opening: null }, access);
    expect(heldOpening(access)).not.toBeNull();
    keepOpening({ event: 'finish', boss: 'crab', opening: null }, access);
    expect(heldOpening(access)).toBeNull();
    kept.set(heldKey, JSON.stringify({ ...held, damageWave: undefined }));
    expect(heldOpening(access)).toBeNull();
    kept.set(heldKey, '{壞掉');
    expect(heldOpening(access)).toBeNull();
  });
});
