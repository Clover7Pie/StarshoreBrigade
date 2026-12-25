// 把一手試劍牌接到戰鬥的大牌元件上。`Hand` 和 `PairBook` 只認得戰鬥的工作階段，
// 這裡做一個只有一席、沒有首領的替身，配對、預覽和打出去的結果都走 `data.ts`。
import type { Weapon } from '../../../hunt/rules';
import { PairBook } from '../../battle/pairs';
import type { BattleSession, Cue } from '../../battle/session';
import type { PairPreview, SeatState } from '../../core';
import { Hand, type HandHost } from '../../battle/hand';
import { legal, locked, play, type Played, type Trial } from './data';

type Card = SeatState['hand'][number];
const fort = 6;

export function table(host: HandHost, chosen: (a: number, b: number) => void) {
  let trial: Trial, weapon: Weapon = 'basic', left: Card[] = [], spent = false, version = 0;
  const deal = () => trial.cards.map((color, id) => ({ id, color, ...locked(trial, id) ? { mark: { icon: '❄', label: '冰封', locked: true } } : {} }) as Card);
  const preview = (a: number, b: number): PairPreview => {
    const move = play(trial, left[a]!.id, left[b]!.id, weapon), gone = new Set(move.steps.flat());
    const rest = left.filter(card => !gone.has(card.id)), outside = Math.max(0, rest.length - fort);
    return { by: left[a]!.color === left[b]!.color ? 'same' : 'sword', chain: move.chain, removed: gone.size, hand: rest,
      safe: !outside, outside, loss: 0, markLoss: 0, linkedSeats: [], defeats: false };
  };
  const session = {
    get version() { return version; },
    acting: new Set<number>(),
    battle: {
      state: () => ({ phase: 'play', rows: [{ state: spent ? 'ready' : 'free', pairs: spent ? 0 : 1, hand: left }] }),
      refusal: (command: { indices: readonly number[] }) => {
        const [a, b] = command.indices;
        if (spent) return 'used';
        if (a === undefined) return 'pick-two';
        return legal(trial, left[a]!.id, left[b!]!.id, weapon) ? null : 'no-match';
      },
      previewPair: (_: number, a: number, b: number) => preview(a, b),
    },
    get shown() { return { rows: [{ hand: left, defense: fort }] }; },
    command: (command: { indices: readonly number[] }) => {
      const [a, b] = command.indices.map(i => left[i]!.id);
      chosen(a!, b!);
      return true;
    },
  } as unknown as BattleSession;
  const book = new PairBook(session, 0);
  const move = { type: 'move', seat: 0 };

  let hand: Hand;
  const cue = (kind: string, step?: object) => hand.cue({ kind, entry: move, step } as unknown as Cue);
  return {
    /** 發一手新的（或把同一手放回去）。`Hand` 要等第一手決定了才能建。 */
    lay(next: Trial, sword: Weapon): Hand {
      trial = next; weapon = sword; spent = false; version++; left = deal();
      hand ??= new Hand(session, book, 0, host);
      cue('rest');
      hand.cue({ kind: 'wave' } as Cue);
      hand.picker.clear();
      return hand;
    },
    book,
    get spent() { return spent; },
    /** 畫面上這張牌（原本的位置）現在排在第幾張。 */
    at: (id: number) => left.findIndex(card => card.id === id),
    cards: () => left,
    /** 開始出招，傳回結果和逐步演出的把手。 */
    strike(a: number, b: number): Played & { raise(step: number): void; burst(step: number): void; rest(): void } {
      const played = play(trial, a, b, weapon);
      spent = true; version++;
      hand.hint = null; hand.picker.clear();
      cue('act');
      const cards = (step: number) => played.steps[step]!.map(id => ({ id }));
      return {
        ...played,
        raise: step => { cue('windup', { cards: cards(step) }); hand.render(); },
        burst: step => {
          cue('step', { kind: 'hit', cards: cards(step) });
          const gone = new Set(played.steps[step]);
          left = left.filter(card => !gone.has(card.id));
          hand.render();
        },
        rest: () => { cue('rest'); hand.render(); },
      };
    },
  };
}
