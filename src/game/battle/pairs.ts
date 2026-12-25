import type { PairPreview } from '../core';
import type { BattleSession } from './session';

const key = (a: number, b: number) => a < b ? a * 64 + b : b * 64 + a;

/**
 * 一席的配對結果簿。預覽由核心實算，中階手機上一對要好幾毫秒，所以每格只算一點：
 * 先算玩家正在看的，其餘趁空檔備好，點下第一張時多半已經有答案。
 */
export class PairBook {
  /** 以現在的戰況算好的。 */
  private fresh = new Map<number, PairPreview>();
  /** 手牌沒變、但隊友動過之後的舊答案。重算完成前先沿用，標示才不會閃。 */
  private old = new Map<number, PairPreview>();
  private legal: number[][] = [];
  private stamp = '';
  private hand = '';
  private changed = false;

  constructor(private readonly session: BattleSession, private seat: number) {}

  /** 換成另一席。 */
  take(seat: number) { this.seat = seat; this.stamp = this.hand = ''; }

  /** 上次問過之後，手牌或戰況有沒有變。 */
  turned(): boolean {
    this.sync();
    const { changed } = this;
    this.changed = false;
    return changed;
  }

  // 每次讀取都先對上核心目前的戰況。指令一下手牌就變了，不能等到下一格才發現。
  private sync() {
    const { battle, version } = this.session, open = battle.refusal({ kind: 'pair', seat: this.seat, indices: [] }) === 'pick-two';
    const stamp = version + (open ? '+' : '-');
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    this.changed = true;
    const row = battle.state().rows[this.seat]!, hand = open ? row.hand.map(card => card.id + ':' + card.color).join() + '/' + row.pairs : '';
    this.old = hand === this.hand ? new Map([...this.old, ...this.fresh]) : new Map();
    this.fresh = new Map();
    this.hand = hand;
    this.legal = row.hand.map((_, a) => open ? row.hand.flatMap((_, b) =>
      b !== a && !battle.refusal({ kind: 'pair', seat: this.seat, indices: [a, b] }) ? [b] : []) : []);
  }

  /** 現在能不能選牌。 */
  get open() { this.sync(); return this.stamp.endsWith('+'); }
  /** 手牌的指紋。手勢開始到放開之間變了，就不出招。 */
  get print() { this.sync(); return this.hand; }
  partners(first: number): readonly number[] { this.sync(); return this.legal[first] ?? []; }
  /** 已知的結果，還沒算到是 undefined。 */
  peek(a: number, b: number) { this.sync(); return this.fresh.get(key(a, b)) ?? this.old.get(key(a, b)); }
  /** 立刻要答案。 */
  read(a: number, b: number): PairPreview | null {
    this.sync();
    const known = this.fresh.get(key(a, b));
    if (known) return known;
    const found = this.session.battle.previewPair(this.seat, a, b);
    if (found) this.fresh.set(key(a, b), found);
    return found;
  }

  /** 花最多 budget 毫秒往下算，傳回玩家選的那張 first 有沒有新答案。隊友動過就全部重算，舊答案只供標示暫用。 */
  work(budget: number, first: number | null): boolean {
    if (!this.open) return false;
    const end = performance.now() + budget;
    let found = false;
    if (first !== null) for (const second of this.partners(first)) {
      if (this.fresh.has(key(first, second))) continue;
      if (found && performance.now() >= end) return true;
      this.read(first, second);
      found = true;
    }
    for (let a = 0; a < this.legal.length; a++) for (const b of this.legal[a]!) {
      if (b < a || this.fresh.has(key(a, b))) continue;
      if (performance.now() >= end) return found;
      this.read(a, b);
    }
    return found;
  }

  /** 全部算完後的一組好配對：連數最高，同樣連數選剩下最少的。還沒算完是 undefined，沒有可配的是 null。alike 只看同一種牌的。 */
  best(alike = false): readonly [number, number] | null | undefined {
    this.sync();
    const { hand } = this.session.battle.state().rows[this.seat]!;
    let top: readonly [number, number] | null = null, score = -Infinity;
    for (let a = 0; a < this.legal.length; a++) for (const b of this.legal[a]!) {
      if (b < a) continue;
      const found = this.fresh.get(key(a, b));
      if (!found) return undefined;
      if (alike && hand[a]!.color !== hand[b]!.color) continue;
      const value = (found.defeats ? 1e4 : 0) + found.chain * 100 - found.outside;
      if (value > score) { score = value; top = [a, b]; }
    }
    return top;
  }
}

/** 最醒目的那張：連數最高，同分選剩下最少的，再來選靠前的。都只有 1 連就不強調。 */
export function standout(found: readonly { index: number; preview?: PairPreview }[]): number | null {
  let best: { index: number; preview?: PairPreview } | null = null;
  for (const item of found) {
    if (!item.preview || item.preview.chain < 2) continue;
    const top = best?.preview;
    if (!top || item.preview.chain > top.chain || item.preview.chain === top.chain && item.preview.outside < top.outside) best = item;
  }
  return best?.index ?? null;
}
