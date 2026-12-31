import { type Battle, type BattleSetup, type BattleSnapshot, type PairPreview, restoreBattle } from '../core';
import type { BattleState, Show } from '../core';
import { battleOf } from '../bosses/battle';
import { tempo } from '../core/tempo';
import { standing } from './facts';

/** 援護斬一張牌的結果。欄位和配對的預覽相同，戰況列用同一套畫法。 */
export type AidPreview = Pick<PairPreview, 'chain' | 'hand' | 'safe' | 'outside' | 'loss' | 'markLoss' | 'heal' | 'freed' | 'defeats'> & Partial<Pick<PairPreview, 'moved' | 'gathered' | 'linked' | 'moon' | 'roar'>>;

/** 這一斬帶動了誰、各幾連。援護不經過核心的預覽，從同一份演出清單讀。 */
const tugged = (show: Show, after: BattleState): Pick<AidPreview, 'linked'> => {
  const linked = show.flatMap(entry => {
    if (entry.type !== 'move' || entry.act !== 'linked') return [];
    const cuts = entry.steps.filter(step => step.kind === 'hit');
    return [{ seat: entry.seat, chain: cuts.length, cards: cuts.flatMap(cut => cut.cards.map(card => card.id)) }];
  });
  return linked.length && after.boss ? { linked } : {};
};

/** 這一斬會不會打中月亮，同樣從演出清單讀。 */
const struck = (show: Show, after: BattleState): Pick<AidPreview, 'moon'> => {
  const moon = show.flatMap(entry => entry.type === 'move' ? entry.steps : []).flatMap(step => step.kind === 'hit' && step.moon ? [step.moon.kind] : [])[0];
  return moon && after.boss ? { moon: { kind: moon, by: 'chain' } } : {};
};

/** 電腦想一步最久要多少規則時間（毫秒），多留一點。還沒出過招的想得比較久，越後面的席位越久。 */
const oneThought = (seat: number) => Math.max(tempo.think(seat, false), tempo.think(seat, true)) + 100;

/**
 * 援護斬的結果簿。核心還沒有援護的預覽，所以在快照還原的複本上真的斬一次再讀結果，不另寫一套計算；
 * 原本的戰況和亂數都不會動到。核心補上查詢之後只要改 `read`。
 */
export class AidBook {
  private stamp = '';
  private from: BattleSnapshot | null = null;
  private found = new Map<number, AidPreview | null>();

  constructor(private readonly session: { readonly battle: Battle; readonly version: number }, private readonly setup: BattleSetup) {}

  private readonly asked = new Map<number, { version: number; needs: boolean }>();
  /**
   * 這一席是不是真的在等別人援護。核心說「可以援護」時，電腦隊友往往還有護符或主動技，下一步就自己解決，
   * 這時閃求援只會讓玩家白忙。所以在複本上往後看她的下一步：自己有辦法的不算。
   */
  needs(seat: number): boolean {
    const { battle, version } = this.session, why = battle.refusal({ kind: 'aim', seat });
    if (why !== null && why !== 'aid-busy') return false;
    const known = this.asked.get(seat);
    if (known?.version === version) return known.needs;
    const state = battle.state(), { loss, markLoss } = standing(this.setup, state, seat);
    let needs = true;
    if (!state.manualSeats.includes(seat)) {
      const next = restoreBattle(battle.snapshot()).advance(oneThought(seat)).find(entry => entry.type === 'move' && entry.seat === seat);
      needs = loss + markLoss > 0 && !(next?.type === 'move' && (next.act === 'ward' || next.act === 'active'));
    }
    this.asked.set(seat, { version, needs });
    return needs;
  }

  private sync(seat: number) {
    const stamp = seat + '/' + this.session.version;
    if (stamp === this.stamp) return;
    this.stamp = stamp; this.from = null; this.found = new Map();
  }
  peek(seat: number, index: number) { this.sync(seat); return this.found.get(index); }
  /** 立刻要答案。不能斬的是 null。 */
  read(seat: number, index: number): AidPreview | null {
    this.sync(seat);
    const known = this.found.get(index);
    if (known !== undefined) return known;
    const trial = restoreBattle(this.from ??= this.session.battle.snapshot()), { accepted, show } = trial.command({ kind: 'aid', seat, indices: [index] });
    let plan: AidPreview | null = null;
    if (accepted) {
      const state = trial.state(), move = show.find(entry => entry.type === 'move');
      const kept = new Set(state.rows[seat]!.hand.map(card => card.id));
      plan = { freed: this.session.battle.state().rows[seat]!.hand.filter(card => card.mark?.locked && !kept.has(card.id)).length, chain: move!.steps.filter(step => step.kind === 'hit').length, hand: state.rows[seat]!.hand, defeats: !state.boss,
        heal: show.flatMap(entry => entry.type === 'move' ? entry.steps : []).reduce((sum, step) => sum + (step.kind === 'boss-heal' ? step.points : 0), 0), ...standing(this.setup, state, seat), ...this.gathers(this.session.battle.state(), state), ...tugged(show, state), ...struck(show, state) };
    }
    this.found.set(index, plan);
    return plan;
  }
  /** 全隊湊顏色的首領：這一斬替全隊補了幾張。援護不經過核心的預覽，讀橫條同一份進度。 */
  private gathers(before: BattleState, after: BattleState): Pick<AidPreview, 'gathered'> {
    const { gather, progress } = battleOf(this.setup.boss).mechanic ?? {};
    if (!gather || !progress) return {};
    const [had, got] = [before, after].map(state => progress(state, 0)), count = (team: typeof had) => (team?.parts ?? []).reduce((sum, part) => sum + (part.kind === 'card' ? Math.min(part.have, part.goal) : 0), 0), cards = count(got) - count(had);
    return had && got && !had.done && cards > 0 && after.boss ? { gathered: { cards, full: got.done } } : {};
  }
  /** 花最多 budget 毫秒把整排算完，傳回有沒有新答案。 */
  work(seat: number, count: number, budget: number): boolean {
    this.sync(seat);
    const end = performance.now() + budget;
    let news = false;
    for (let index = 0; index < count; index++) {
      if (this.found.has(index)) continue;
      if (news && performance.now() >= end) break;
      this.read(seat, index);
      news = true;
    }
    return news;
  }
}
