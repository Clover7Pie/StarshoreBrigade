import type { AidBook } from '../battle/aid';
import { standing } from '../battle/facts';
import { type PairBook, standout } from '../battle/pairs';
import type { BattleSession, Cue as BattleCue } from '../battle/session';
import type { BattleSetup } from '../core';
import { type Cue, Guide, type GuideOptions } from './guide';
import { type Beat, type Lesson, lines } from './lessons';
import { type Sight, Tutor } from './tutor';

/** 戰鬥畫面交給教學的東西，全部只讀。 */
export interface Field {
  readonly el: HTMLElement;
  readonly setup: BattleSetup;
  readonly session: BattleSession;
  readonly book: PairBook;
  readonly aidBook: Pick<AidBook, 'needs' | 'peek'>;
  readonly hand: { readonly picker: { readonly pick: number | null } };
  readonly rescue: { readonly seat: number | null; /** 該斬的那張牌。 */ readonly advised: number | null };
  /** 現在操作的席位。 */
  readonly seat: number;
  /** 自動戰鬥中：電腦打的不算玩家學到，也不停下來教。 */
  readonly auto?: boolean;
}
export interface Memory { readonly seen: readonly Lesson[]; learned(lessons: readonly Lesson[]): void }

const holding = 'lesson';
/** 開波後先讓畫面靜一下再說話（毫秒）。 */
const breath = 260;

/**
 * 把教學接到一場戰鬥上：從戰況算出該教什麼、手指指哪裡，需要時停住規則時間。
 * 戰鬥那邊只要在 `session.start()` 之前建立它，每格呼叫 `step`，離開時 `dispose`。
 */
export class Coach {
  readonly tutor: Tutor;
  readonly guide: Guide;
  private beat: Beat | null = null;
  private quiet = breath;
  private hits = 0;
  private merged: readonly number[] = [];
  private sight: Sight | null = null;
  private stamp = '';
  /** 上一格操作的席位、正在幫哪一席選牌。 */
  private seat: number | null = null;
  private helping: number | null = null;

  constructor(private readonly field: Field, memory: Memory, options: Omit<GuideOptions, 'skip'>) {
    this.tutor = new Tutor(memory.seen, lessons => memory.learned(lessons));
    this.guide = new Guide({ ...options, skip: () => { this.tutor.skip(); this.step(0); } });
    field.el.append(this.guide.el, this.guide.voice);
    field.session.on(cue => this.hear(cue));
    field.el.addEventListener('pointerdown', this.tap, true);
  }

  private readonly tap = () => this.tutor.tap();

  private hear(cue: BattleCue) {
    const { field: { session }, tutor } = this, me = this.field.seat;
    if (cue.kind === 'wave') { this.quiet = breath; tutor.note({ kind: 'wave' }); }
    if (cue.kind === 'end') tutor.note({ kind: 'end' });
    if (cue.kind === 'step' && cue.step.kind === 'evolve') tutor.note({ kind: 'evolve' });
    if (cue.kind === 'control' || cue.kind === 'wave' || cue.kind === 'end' || cue.entry.type !== 'move' || this.field.auto) return;
    const { entry } = cue;
    // 電腦隊友自己幫的不算，玩家還沒學到。
    if (cue.kind === 'act' && entry.act === 'aid' && [this.field.rescue.seat, this.helping].includes(entry.seat)) tutor.note({ kind: 'aid' });
    if (entry.seat !== me) return;
    if (cue.kind === 'act') {
      this.hits = 0;
      if (entry.act === 'pair') tutor.note({ kind: 'pair' });
      if (entry.act === 'active') tutor.note({ kind: 'skill' });
      if (entry.act === 'ward') tutor.note({ kind: 'ward' });
    } else if (cue.kind === 'windup' && entry.act === 'pair') {
      this.merged = cue.step.cards.map(card => card.id);
      if (++this.hits === 2) tutor.note({ kind: 'merge' });
    } else if (cue.kind === 'rest') {
      tutor.note({ kind: 'rest', chain: entry.act === 'pair' ? entry.steps.filter(step => step.kind === 'hit').length : 0, safe: standing(this.field.setup, session.shown, me).safe });
    }
  }

  private look(): Sight {
    const { setup, session, book, aidBook, hand, rescue, seat } = this.field, { battle, shown } = session;
    const pick = hand.picker.pick, stamp = [session.version, session.acting.size, shown.phase, pick, rescue.seat, seat, session.holding('cast'), book.open].join();
    // 最好的一對要等背景算完，算出來之前每格都再問一次。
    if (this.sight && stamp === this.stamp && (this.sight.best || !this.sight.free || !this.sight.canPair)) return this.sight;
    const cards = battle.state().rows[seat]!.hand, row = shown.rows[seat]!, driven = shown.manualSeats.includes(seat) && !session.holding('cast');
    const { pair, active, ward } = battle.options(seat), free = driven && shown.phase === 'play' && row.state !== 'ready' && !session.acting.has(seat) && pair !== 'busy';
    // 剛教完「點一樣的」：守住那一課，一樣的兩張也剩得一樣少就指它，千鳥的雷可以配任何牌之後再自己發現。
    const plain = row.pairs === 1 && !this.tutor.knows('guard'), left = (pair: readonly [number, number]) => book.peek(...pair)!.outside;
    const top = free && book.open ? book.best() : null, alike = plain && top ? book.best(true) : null, best = top && alike && left(alike) <= left(top) ? alike : top, first = pick === null ? -1 : cards.findIndex(card => card.id === pick);
    const mates = first < 0 || !book.open ? [] : book.partners(first).map(index => ({ index, preview: book.peek(first, index) }));
    // 剛選起來，連數還在背景算：先維持原樣，算完再換下一句，手指才不會先指錯再跳走。
    if (this.sight && mates.some(mate => !mate.preview)) return this.sight;
    this.stamp = stamp;
    const same = mates.filter(({ index }) => cards[index]!.color === cards[first]!.color), least = (list: typeof mates) => Math.min(...list.map(({ preview }) => preview!.outside));
    const likely = plain && same.length && least(same) <= least(mates) ? same : mates, partner = standout(likely) ?? likely[0]?.index ?? null;
    const waiting = driven && shown.phase === 'play' && !session.acting.has(seat) ? setup.seats.map((_, id) => id).filter(id => aidBook.needs(id)) : [], other = waiting.find(id => id !== seat);
    return this.sight = {
      wave: shown.wave, free, canPair: pair === null, left: row.pairs, best: best ? [cards[best[0]]!.id, cards[best[1]]!.id] : null,
      pick, partner: partner === null ? null : cards[partner]!.id, outside: standing(setup, shown, seat).outside,
      skill: active === null, ward: ward === null,
      needy: waiting.includes(seat) ? 'me' : other === undefined ? null : setup.seats[other]!.hero === 'homura' ? 'homura' : 'other', rescuing: rescue.seat !== null,
    };
  }

  /** 過了 gap 毫秒的畫面時間。介面收起來（特寫、看牌陣）時傳 away。 */
  step(gap: number, away = false) {
    const { session, seat, rescue } = this.field;
    // 換手之後，原本那一席的連消不會再收到「播完」。
    if (this.seat !== null && this.seat !== seat) { this.hits = 0; this.tutor.note({ kind: 'switch' }); }
    this.seat = seat; this.helping = rescue.seat;
    if (!session.holding('cast') && this.quiet > 0) this.quiet -= gap;
    const beat = away || this.quiet > 0 ? null : this.tutor.look(this.look(), gap);
    if (beat !== this.beat) {
      this.beat = beat;
      this.guide.show(beat && this.point(beat));
      if (beat && lines[beat].hold) session.hold(holding); else session.resume(holding);
    }
    this.guide.step(gap);
  }

  /** 這一句指哪裡、哪些要保持明亮、哪些不能蓋到。 */
  private point(beat: Beat): Cue {
    const { el } = this.field, find = (selector: string) => el.querySelector(selector), all = (selector: string) => [...el.querySelectorAll(selector)];
    const card = (id: number | null | undefined) => id === null || id === undefined ? null : find(`.hand:not(.rescue) .hc[data-id="${id}"]`), now = () => this.sight;
    const targets: Record<Beat, () => readonly (Element | null)[]> = {
      pick: () => now()?.best?.map(card) ?? [],
      count: () => [card(now()?.partner)],
      chain: () => this.merged.map(card),
      // 盾牌只框起來，手指指著要點的牌：指著盾牌的話，照著點什麼都不會發生。
      guard: () => { const { best, partner } = now() ?? {}; return partner === null || partner === undefined ? best?.map(card) ?? [] : [card(partner)]; },
      charge: () => [find('.acts .skill')],
      ward: () => [find('.acts .ward')],
      aid: () => [find('.mate-card.need')],
      'aid-other': () => [find('.mate-card.need')],
      'aid-me': () => [find('.acts .aid-slot')],
      // 選起來之後「最高」的標記會收掉，手指要留在同一張，不然照著點會改斬別張。
      'aid-cut': () => { const { advised } = this.field.rescue; return [advised === null ? null : find(`.rescue .hc[data-id="${advised}"]`)]; },
      evolve: () => [find('.foe-next')],
    };
    const clear: Partial<Record<Beat, readonly string[]>> = { count: ['.hand:not(.rescue)'], guard: ['.rail .guard', '.hand:not(.rescue)'], 'aid-cut': ['.rescue'] };
    return {
      line: lines[beat], targets: targets[beat], ...['charge', 'ward', 'aid-me'].includes(beat) ? { margin: 2 } : {}, ...['aid', 'aid-other'].includes(beat) ? { depth: .95 } : {},
      ...beat === 'guard' ? { also: () => [find('.rail .guard')] } : {}, clear: () => (clear[beat] ?? []).map(find),
      // 數字、守備和正在顯示的提示最不能蓋，再來是牌面，然後是按鈕。
      keep: () => [
        ...all('.hc .link').map(item => [item, 120] as const), ...all('.rail .guard, .rail .life, .peek:not([hidden])').map(item => [item, 14] as const),
        ...all('.hand:not([hidden]) .hc').map(item => [item, 8] as const),
        ...all('.acts .medal, .acts .go, .mate-card, .tools, .foe-next, .foe-deck, .foe-bar, .rail .turns, .banner:not(:empty)').map(item => [item, 7] as const), ...all('.rail .mine').map(item => [item, 2] as const),
        ...all('.note.toast, .note.ask, .note.told').map(item => [item, 14] as const),
      ],
      // 別擋住站著的主角們。連消的大字和傷害還會跳在左半邊，整塊讓開。
      away: beat === 'chain' ? { x: 0, y: 0, w: .54, h: 1 } : { x: .22, y: .2, w: .26, h: .33 },
    };
  }

  dispose() { this.field.el.removeEventListener('pointerdown', this.tap, true); this.field.session.resume(holding); this.guide.show(null); this.guide.el.remove(); this.guide.voice.remove(); }
}
