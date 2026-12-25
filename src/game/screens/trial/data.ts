// 試劍的計算，不碰畫面。配對、連消、傷害全部用原本的規則函式，算法和舊版試劍相同。
import { replayOpening } from '../../../hunt/heroes';
import { elementMove, waveDamage } from '../../../hunt/damage';
import { bosses, type BossId } from '../../../hunt/roster';
import { cascade, resolveMove, validPair, type Weapon } from '../../../hunt/rules';
import { forgeSwords } from '../forge/data';
import type { Held } from './record';

export interface Played {
  /** 每一連消掉的牌，用手牌原本的位置。 */
  readonly steps: readonly (readonly number[])[];
  readonly hits: readonly { readonly depth: number; readonly count: number; readonly points: number }[];
  /** 被動的固定追加，最後一連才加上。 */
  readonly fixed: number;
  readonly chain: number;
  readonly power: number;
}
export interface Trial {
  readonly cards: readonly number[];
  /** 實戰手牌才有：當時冰封的位置、武器和各種加成。 */
  readonly held: Held | null;
  /** 傷害依哪一隻首領的屬性算。 */
  readonly target: BossId;
}

export const locked = (trial: Trial, i: number) => !!trial.held?.locked.includes(i);
export const legal = (trial: Trial, a: number, b: number, weapon: Weapon) =>
  !locked(trial, a) && !locked(trial, b) && validPair(trial.cards, a, b, false, weapon);

/**
 * 打出這一對的結果。實戰手牌用同一把劍、同一對時照當時的紀錄，換劍時帶著當時的加成重算。
 * 當時連到一半首領就倒了，紀錄只有前半段：每把劍都算完整的連消，才比得公平。
 */
export function play({ cards, held, target }: Trial, a: number, b: number, weapon: Weapon): Played {
  const steps = cascade(cards, a, b);
  const exact = held && weapon === held.weapon && held.pair.includes(a) && held.pair.includes(b) && held.hits.length === steps.length;
  const move = exact ? held
    : held ? replayOpening(held, cards, steps)
    : elementMove(waveDamage(bosses[target]), resolveMove(cards, steps));
  const hits = move.hits.map(({ depth, count, points }) => ({ depth, count, points }));
  return { steps, hits, fixed: ('fixed' in move ? move.fixed : 0) ?? 0, chain: hits.length, power: move.power };
}

export interface Best { readonly pair: readonly [number, number]; readonly chain: number; readonly power: number }

/** 傷害高的優先，同傷害看連數，再同樣時示範劍技而不是同色。 */
const beats = (cards: readonly number[], a: Best, b: Best) => {
  const by = a.power - b.power || a.chain - b.chain || Number(cards[a.pair[0]] !== cards[a.pair[1]]) - Number(cards[b.pair[0]] !== cards[b.pair[1]]);
  return by > 0;
};

/** 同一手牌每把劍最好的第一對。沒有任何可配的是 null。 */
export function bestOf(trial: Trial, swords: readonly Weapon[] = forgeSwords): Map<Weapon, Best | null> {
  const found = new Map<Weapon, Best | null>(swords.map(id => [id, null]));
  const { cards, held } = trial;
  for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
    // 換劍只改變能不能配；傷害和劍無關，一對只算一次（實戰起手那把劍例外）。
    let shared: Played | null = null;
    for (const id of swords) {
      if (!legal(trial, a, b, id)) continue;
      const move = held && id === held.weapon ? play(trial, a, b, id) : (shared ??= play(trial, a, b, id));
      const next: Best = { pair: [a, b], chain: move.chain, power: move.power }, top = found.get(id);
      if (!top || beats(cards, next, top)) found.set(id, next);
    }
  }
  return found;
}

/** 舊版的示範牌。 */
export const sampleHand: readonly number[] = [0, 3, 1, 2, 0, 3, 2, 1, 3, 0, 2, 0, 3, 3, 3, 2, 2, 0, 3, 2];

/** 每把劍的示範牌：二十張，數字是牌色。挑過，這把劍比旅劍明顯打得多。 */
export const demoHands: Readonly<Record<Weapon, readonly number[]>> = {
  basic: sampleHand,
  ...(Object.fromEntries(Object.entries({
    crab: '02033311230132130212', dragon: '13311300322213031331', lava: '23121123131321021332', frost: '22211033200100330123',
    forest: '20320333300123302203', thunder: '23111230112021031320', sand: '32320021220223332223', silk: '31220203121302302113',
    stone: '22110012331332120121', eclipse: '03121310001321333333',
  }).map(([id, hand]) => [id, [...hand].map(Number)])) as unknown as Record<BossId, readonly number[]>),
};
