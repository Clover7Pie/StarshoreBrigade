// 連線共鬥的規則同步，不碰網頁元素。房主依到達順序排定每道指令並廣播，大家依同一順序套用。
// 訪客在本機立即預演，同時把意圖送給房主；順序和預演不同時，從這一波的起點依房主的順序重算。
import { type Battle, type BattleSetup, createBattle, joinBattle, type SeatMove, type WaveSnapshot } from '../core';
import { BattleSession, type End } from '../battle/session';

/** 一道指令在連線上的樣子：席位、種類、牌的位置。 */
export type Order = [seat: number, kind: string, indices: number[]];
/** 補給重連者的戰況：這一波的波初狀態、第幾次開波，和已經成立的指令。 */
export type Dump = { snapshot: WaveSnapshot; round: number; log: Order[] };

/** 往房間送的事。種類和內容沿用原本的連線訊息。 */
export interface Line {
  /** 訪客：把自己的指令送給房主。送不出去時傳回 false，預演會收回。 */
  command(kind: string, indices: number[], round: number): boolean;
  /** 房主：這道指令成立了，廣播給大家。換波和重試是 advance、retry。 */
  applied(seat: number, kind: string, indices: number[]): void;
  /** 房主：這道指令不採用。 */
  rejected(seat: number, round?: number): void;
  /** 房主：新的一波開始，廣播波初狀態。 */
  wave(snapshot: WaveSnapshot): void;
  /** 房主：補給重連的人。 */
  dump(to: number, dump: Dump): void;
  /** 這一端是否已經打完（獲勝或有人倒下），而且房主排的指令都處理完了。 */
  over(on: boolean): void;
  /** 房主：帶大家回房間。 */
  finish(): void;
}

export interface MatchOptions {
  readonly setup: BattleSetup;
  /** 自己的席位。 */
  readonly me: number;
  readonly host: boolean;
  /** 還在等戰況補給：先不開打，等 `restore`。 */
  readonly restoring?: boolean;
  /** 這一場已經領到第幾階。重連和接手房主時帶著。 */
  readonly paid?: number;
  readonly line: Line;
  /** 被代理的席位多久出一招（毫秒）。 */
  readonly pace?: (seat: number) => number;
}

/** 房主一直沒有回覆時，預演掛多久就收回（毫秒）。 */
const patience = 12_000;
const kinds = ['pair', 'aid', 'active', 'ward', 'finish', 'settle', 'continue'] as const;
const sizes: Record<typeof kinds[number], number> = { pair: 2, aid: 1, active: 0, ward: 0, finish: 0, settle: 0, continue: 0 };

/** 連線上的指令來自別人的機器，形狀不對就不收。 */
function moveOf([seat, name, indices]: Order): SeatMove | null {
  const kind = kinds.find(id => id === name);
  if (!kind || !Number.isInteger(seat) || !Array.isArray(indices) || !indices.every(Number.isInteger)) return null;
  if (kind === 'pair' || kind === 'aid') return indices.length === sizes[kind] ? { kind, seat, indices } : null;
  return { kind, seat };
}
const orderOf = (move: SeatMove): Order => [move.seat, move.kind, 'indices' in move ? [...move.indices] : []];
const sameOrder = (a: Order, b: Order) => a[0] === b[0] && a[1] === b[1] && a[2].join() === b[2].join();
/** 欄位順序不影響比對。 */
const plain = (value: unknown): string => JSON.stringify(value, (_, item) =>
  item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a < b ? -1 : 1)) : item);

/** 規則狀態的摘要，不含演出播到哪裡。兩份相同就代表畫面不用修正。 */
export function digest(battle: Battle): string {
  const { team, encounter, drawn, rolled, seats } = battle.snapshot();
  return plain([team, encounter, drawn, rolled, seats.map(({ timer: _, shows: __, until: ___, ...rest }) => rest)]);
}
/** 把排好的指令一次算完，演出全部略過。收招結算先留著，由呼叫的人決定何時放行。 */
function replay(battle: Battle, log: readonly Order[]) {
  battle.holdSettle(true);
  for (const order of log) { const move = moveOf(order); if (move) battle.order(move); }
  while (battle.nextIn !== null) battle.advance();
  return battle;
}

export class OnlineMatch {
  readonly session: BattleSession;
  readonly setup: BattleSetup;
  readonly me: number;
  readonly host: boolean;
  /** 這一波的編號：每次開波或重試加一，所有人數到同一個數字。舊的一波留下的指令不能套用到新的一波。 */
  round = 1;
  /** 還在等戰況補給。 */
  restoring: boolean;
  paused = false;
  /** 畫面因為房主的順序不同而整個換過幾次。 */
  repaints = 0;
  /** 自己的波初狀態和房主廣播的是否相同。還沒比對是空的。 */
  waveCheck: '' | 'ok' | 'mismatch' = '';
  /** 略過演出時漏掉的波末回報，由畫面接手記帳。畫面還沒載好就先留著，接手時補交。 */
  get missed() { return this.keeper ?? (entry => { this.owed.push(entry); }); }
  set missed(keeper: (entry: End) => void) { this.keeper = keeper; for (const entry of this.owed.splice(0)) keeper(entry); }
  private keeper: ((entry: End) => void) | null = null;
  private readonly owed: End[] = [];
  /** 房主已排定的指令，含自己已被確認的。房主端就是補給重連者的那一份。 */
  private readonly confirmed: Order[] = [];
  /** 自己送出、還沒被確認的預演。 */
  private readonly predicted: { order: Order; timer: ReturnType<typeof setTimeout> }[] = [];
  /** 訪客：房主排好、還沒輪到的指令。換波要等這一端演完，後面的跟著等。 */
  private readonly inbox: Order[] = [];
  private hostWave: unknown = null;
  private over = false;
  private opened = false;
  private closed = false;
  private readonly proxied = new Set<number>();
  /** 每個被代理的席位還要多久出下一招。 */
  private readonly thinking = new Map<number, number>();
  private readonly line: Line;
  private readonly pace: (seat: number) => number;
  private readonly paid: number;

  constructor({ setup, me, host, line, restoring = false, paid = 0, pace = seat => 650 + 120 * seat }: MatchOptions) {
    // 連線時大家都是手動，守住就自動追擊：每個人的設定不同會讓規則算出不同結果。
    this.setup = { ...setup, online: true, autoFollow: true, freeControl: false, seats: setup.seats.map(seat => ({ ...seat, cpu: false, style: 'balanced' })) };
    this.me = me; this.host = host; this.line = line; this.restoring = restoring; this.paid = paid; this.pace = pace;
    this.session = new BattleSession(createBattle(this.setup), true);
  }

  private get battle() { return this.session.battle; }
  /** 還有預演沒被房主確認。 */
  get pending() { return this.predicted.length > 0; }
  /** 這一端打完了：獲勝或有人倒下，沒有下一波。 */
  get finished() { const { phase, boss, rows } = this.battle.state(); return !this.restoring && phase === 'end' && (!boss || rows.some(row => !row.health)); }

  /** 房間準備好收訊息之後呼叫一次。房主在這時廣播第一波。 */
  open() {
    if (this.opened) return;
    this.opened = true;
    if (!this.restoring) this.announce();
  }
  /** 離開戰鬥，之後遲來的訊息和計時都不算。 */
  close() { this.closed = true; this.forget(); }

  // ── 自己的操作 ──
  /** 自己出一招。不成立（或正在暫停、還沒接上）傳回 false，戰況不變。 */
  play(move: SeatMove): boolean {
    if (this.paused || this.restoring || this.closed || move.seat !== this.me || this.battle.refusal(move)) return false;
    const order = orderOf(move);
    if (this.host) return this.decide(order);
    this.session.holdSettle(true);
    if (!this.session.order(move)) { this.release(); return false; }
    const item = { order, timer: setTimeout(() => { if (this.predicted[0] === item) this.denied(); }, patience) };
    this.predicted.push(item);
    if (!this.line.command(order[1], order[2], this.round)) this.denied(this.round);
    return true;
  }
  /** 房主：下一波。 */
  next(): boolean {
    if (!this.host || this.paused || this.restoring || !this.session.command({ kind: 'next' })) return false;
    this.renew(true);
    this.line.applied(this.me, 'advance', []);
    return true;
  }
  /** 房主：全隊回到這一波開頭。 */
  retry(): boolean {
    if (!this.host || this.paused || this.restoring || !this.session.rewind(entry => this.missed(entry))) return false;
    this.renew(false);
    this.line.applied(this.me, 'retry', []);
    return true;
  }
  /** 房主：打完了，帶大家回房間。 */
  finish() { if (this.host && !this.paused) this.line.finish(); }

  // ── 收到的訊息 ──
  /** 房主收到訪客的指令，或訪客收到房主排好順序的指令。 */
  receive(seat: number, kind: string, indices: number[], round?: number) {
    if (this.closed) return;
    const order: Order = [seat, kind, indices];
    if (!this.host) { this.inbox.push(order); this.pump(); return; }
    if (this.paused || this.restoring || round !== undefined && round !== this.round || !this.decide(order)) this.line.rejected(seat, round);
  }
  /**
   * 訪客：房主沒採用我的預演，例如牌已經被別人先動過。
   * 換波或重試前送出的舊指令被拒時帶著舊的 round，不能收回新一波的預演。
   */
  denied(round?: number) {
    if (round !== undefined && round !== this.round) return;
    const item = this.predicted.shift();
    if (!item) return;
    clearTimeout(item.timer);
    this.reconcile();
    this.release();
  }
  /** 訪客：房主廣播的波初狀態，和自己算出來的核對。 */
  hear(snapshot: unknown) { this.hostWave = snapshot; this.check(); }
  /** 有人斷線：全部停住，不收操作。 */
  pause(on: boolean) {
    this.paused = on;
    if (on) this.session.hold('online'); else this.session.resume('online');
  }
  /** 房主：這些席位由電腦代打。 */
  proxy(seats: readonly number[]) {
    this.proxied.clear();
    for (const seat of seats) if (this.setup.seats[seat]) this.proxied.add(seat);
    for (const seat of this.thinking.keys()) if (!this.proxied.has(seat)) this.thinking.delete(seat);
  }
  /** 房主：有人重連，補一份目前的戰況給他。 */
  supply(to: number) {
    if (this.host) this.line.dump(to, { snapshot: this.battle.waveStart(), round: this.round, log: structuredClone(this.confirmed) });
  }
  /** 用房主補給的戰況接上。資料讀不懂時傳回 false，繼續等。 */
  restore(dump: unknown): boolean {
    const { snapshot, round, log } = dump && typeof dump === 'object' ? dump as Partial<Dump> : {};
    const battle = Array.isArray(log) ? joinBattle(this.setup, snapshot, this.paid) : null;
    if (!battle) return false;
    this.forget();
    this.round = Number.isInteger(round) ? round! : 1;
    this.confirmed.splice(0, Infinity, ...log!);
    if (log!.length) replay(battle, log!);
    this.session.adopt(battle, !log!.length);
    this.restoring = false;
    this.release();
    this.check();
    // 房主轉移：新房主把這一波重新廣播一次，其他人之後才有東西可以還原。
    if (this.host) this.announce(); else this.pump();
    return true;
  }

  /** 過了 ms 毫秒。watching 是有畫面在演，沒有的話規則照走、演出略過。 */
  tick(ms: number, watching = true) {
    if (this.closed) return;
    if (!this.paused && !this.restoring) {
      if (watching) this.session.tick(ms); else this.session.skim(ms, entry => this.missed(entry));
      this.think(ms);
    }
    this.pump();
    this.tellOver();
  }

  // ── 內部 ──
  private announce() { if (this.host) this.line.wave(this.battle.waveStart()); this.check(); }
  /** 開了新的一波或重試。 */
  private renew(next: boolean) {
    this.round++;
    this.confirmed.length = 0;
    this.forget();
    this.thinking.clear();
    this.tellOver();
    if (next) this.announce();
  }
  private forget() { for (const { timer } of this.predicted.splice(0)) clearTimeout(timer); }
  /** 沒有預演掛著就可以收招結算。 */
  private release() { this.session.holdSettle(this.pending); }
  private check() {
    const mine = this.battle.waveStart(), theirs = this.hostWave as WaveSnapshot | null;
    if (this.host || this.restoring || !theirs || theirs.wave !== mine.wave) return;
    this.waveCheck = plain(theirs) === plain(mine) ? 'ok' : 'mismatch';
  }
  /** 房主裁決一道指令，成立就記下並廣播。 */
  private decide(order: Order): boolean {
    const move = moveOf(order);
    if (!move || !this.session.order(move)) return false;
    this.confirmed.push(order);
    this.line.applied(...order);
    return true;
  }

  /** 訪客依房主的順序處理收到的指令。 */
  private pump() {
    if (this.host || this.restoring || this.closed) return;
    while (this.inbox.length) {
      const order = this.inbox[0]!, { phase } = this.battle.state();
      if (phase === 'busy') return;
      if (order[1] === 'advance') {
        if (phase !== 'end') return;
        this.inbox.shift();
        if (this.session.command({ kind: 'next' })) this.renew(true);
      } else if (order[1] === 'retry') {
        this.inbox.shift();
        if (this.session.rewind(entry => this.missed(entry))) this.renew(false);
      } else { this.inbox.shift(); this.ordered(order); }
    }
  }
  private ordered(order: Order) {
    const first = this.predicted[0];
    if (first && sameOrder(first.order, order)) {
      // 房主確認了我的預演：畫面早就播過了，什麼都不用動。
      clearTimeout(first.timer);
      this.predicted.shift();
      this.confirmed.push(order);
      return this.release();
    }
    this.confirmed.push(order);
    if (order[0] === this.me) this.forget();
    const move = moveOf(order), alone = !this.pending && order[0] !== this.me;
    // 別人的指令排在我的預演前面：先照到達順序套上去，再用房主的順序重算並比對。
    if (move) this.session.order(move);
    if (!alone) this.reconcile();
    this.release();
  }
  /** 以房主的順序為準重算；結果和現在不同，就整個換掉並重擺畫面。 */
  private reconcile() {
    // 已經在結算的波不重算：結算要等預演全部確認，這時和房主一致。
    if (this.battle.state().phase !== 'play') return;
    const fresh = joinBattle(this.setup, this.battle.waveStart(), this.battle.state().paid);
    if (!fresh) return;
    replay(fresh, [...this.confirmed, ...this.predicted.map(item => item.order)]);
    if (digest(fresh) === digest(this.battle)) return;
    this.repaints++;
    this.session.adopt(fresh);
  }

  /** 被代理的席位：每一招都像真人的指令一樣排進順序，大家照著套用。 */
  private think(ms: number) {
    if (!this.host || this.session.holding('cast')) return;
    for (const seat of this.proxied) {
      const { phase, boss, busySeats } = this.battle.state();
      if (phase !== 'play' || !boss || busySeats.includes(seat)) { this.thinking.delete(seat); continue; }
      const left = (this.thinking.get(seat) ?? this.pace(seat)) - ms;
      if (left > 0) { this.thinking.set(seat, left); continue; }
      this.thinking.delete(seat);
      // 沒有可行的招（例如等隊友）時，隔一會再看。
      const move = this.battle.advise(seat, this.proxied);
      if (move) this.decide(orderOf(move));
    }
  }
  private tellOver() {
    const over = this.finished && !this.inbox.length;
    if (over === this.over) return;
    this.over = over;
    this.line.over(over);
  }
}
