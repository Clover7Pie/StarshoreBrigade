import { applyChange, type Battle, type BattleState, type Command, type Entry, type SeatMove, type Show, type Step } from '../core';

type Wave = Extract<Entry, { type: 'wave' }>;
export type Move = Extract<Entry, { type: 'move' }>;
type Settle = Extract<Entry, { type: 'settle' }>;
export type End = Extract<Entry, { type: 'end' }>;
export type Hit = Extract<Step, { kind: 'hit' }>;

/** 畫面要演的事，在規則時間走到的那一刻送出。戰況 `shown` 已經更新到這一刻。 */
export type Cue =
  /** 開波或重試。規則時間停住，等 `resume('cast')` 才開始走。 */
  | { kind: 'wave'; entry: Wave }
  /** 一席開始行動。 */
  | { kind: 'act'; entry: Move }
  /** 一連開始合攏，牌還在手上。過 `step.impact` 毫秒命中。 */
  | { kind: 'windup'; entry: Move; step: Hit }
  /** 一步生效：命中、守備、扣血等，和戰況變化同一刻。 */
  | { kind: 'step'; entry: Move | Settle; step: Step }
  /** 一席的行動播完，可以接著操作。 */
  | { kind: 'rest'; entry: Move }
  /** 這一波結束，等玩家決定下一步。 */
  | { kind: 'end'; entry: End }
  | { kind: 'control' };

/**
 * 核心和畫面之間唯一的通道：推進規則時間、下指令，並照演出清單逐步更新畫面看到的戰況。
 * 核心在指令到達當下就算完整招，畫面只看 `shown`，才不會提早洩漏結果。這裡不碰網頁元素。
 */
export class BattleSession {
  /** 演到這一刻的戰況。 */
  shown: BattleState;
  /** 核心每次有變化就加一。查詢結果拿它判斷有沒有過期。 */
  version = 0;
  /** 規則時間的倍速。 */
  speed = 1;
  /** 畫面上正在出招的席位。 */
  readonly acting = new Set<number>();
  private readonly held = new Set<string>();
  private readonly cues: { at: number; order: number; run(): void; end?: End }[] = [];
  private readonly listeners = new Set<(cue: Cue) => void>();
  private readonly synced = new Set<() => void>();
  private count = 0;
  private settled = -1;
  private started = false;
  /** 略過了一段演出，下次有畫面時要重擺。 */
  private skimmed = false;
  private now: Battle;

  /** patient 是連線：畫面載入和開場演出期間，隊友已經出的招先等著，演完再依序播。 */
  constructor(battle: Battle, private readonly patient = false) {
    this.now = battle; this.shown = battle.state();
    if (patient) this.take(battle.opening);
  }
  get battle(): Battle { return this.now; }

  /** 訂閱完再開始，才收得到開場。畫面被叫回來時會再呼叫一次，開場只演一次。 */
  start() {
    if (this.started) return;
    this.started = true;
    if (!this.patient) this.take(this.battle.opening);
    // 畫面還沒好之前戰況就換過（重連）：直接照現在的擺好。
    if (this.skimmed) this.redraw();
    this.play();
  }
  on(listener: (cue: Cue) => void) { this.listeners.add(listener); }
  /** 連線：戰況整個換過（重連、被房主更正、從背景回來）。中間的演出都略過，畫面直接照 `shown` 重擺。 */
  onSync(listener: () => void) { this.synced.add(listener); }

  /** 停住規則時間。每個理由分開記，全部解除才繼續。 */
  hold(reason: string) { this.held.add(reason); }
  resume(reason: string) { this.held.delete(reason); }
  holding(reason: string) { return this.held.has(reason); }
  /** 除了這些理由以外，還有沒有別的理由停著。演出自己停的時候，用來分辨是不是玩家也停了。 */
  heldBy(...except: string[]) { return [...this.held].some(reason => !except.includes(reason)); }

  /** 成立才會改變戰況。開場演出還沒完就下指令，等同跳過演出。 */
  command(command: Command): boolean {
    const { accepted, show } = this.battle.command(command);
    if (!accepted) return false;
    this.version++;
    this.take(show);
    this.play();
    return true;
  }

  /** 連線：套用一道房主排好順序的指令。這一席上一招還在播也會成立，演出接在後面。 */
  order(move: SeatMove): boolean {
    const { accepted, show } = this.battle.order(move);
    if (accepted) this.changed(show);
    return accepted;
  }
  /** 連線：預演還沒被確認前先不收招結算。 */
  holdSettle(on: boolean) {
    const show = this.battle.holdSettle(on);
    if (show.length) this.changed(show);
  }
  /** 連線：換成另一份戰況。opening 是這一波從頭演起，不然就直接照新的戰況重擺畫面。 */
  adopt(battle: Battle, opening = false) {
    this.now = battle;
    if (opening) { this.drop(); this.version++; this.take(battle.opening); this.play(); }
    else this.redraw();
  }
  /**
   * 連線：畫面沒在演（切到背景、直拿），規則照走 ms 毫秒，演出略過。隊友不必等，回來時再重擺（`onSync`）。
   * 略過的裡面有波末回報時交給 `missed`。
   */
  skim(ms: number, missed: (entry: End) => void = () => {}) {
    if (!this.started && !this.patient) return;
    const show = this.battle.advance(ms * this.speed), ends = [...this.cues.flatMap(({ end }) => end ?? []), ...show.filter(entry => entry.type === 'end')];
    if (!show.length && !this.cues.length && !this.acting.size) return;
    this.drop();
    this.shown = this.battle.state(); this.version++; this.skimmed = true;
    for (const entry of ends) missed(entry);
  }
  private drop() { this.cues.length = 0; this.acting.clear(); for (const reason of ['cast', 'strike']) this.held.delete(reason); }
  private redraw() {
    this.drop();
    this.skimmed = !this.started; this.version++; this.settled = this.version;
    this.shown = this.battle.state();
    if (this.started) for (const listener of this.synced) listener();
  }
  private changed(show: Show) { this.version++; this.take(show); this.play(); }

  /**
   * 暫停選單的「重試這波」。招式播到一半核心不收重試：先把它們直接走完、不演，再回到波初。
   * 走完剛好分出勝負而不能重試時，照原樣演出來。
   * 略過的裡面有波末回報時交給 `missed`，那一波換階拿到的素材才不會漏記。
   */
  rewind(missed: (entry: End) => void = () => {}): boolean {
    const skipped: Show = [], waiting = () => ['busy', 'settling'].includes(this.battle.refusal({ kind: 'retry' })!);
    for (let i = 0; i < 1000 && waiting() && this.battle.nextIn !== null; i++) skipped.push(...this.battle.advance());
    if (this.battle.refusal({ kind: 'retry' })) {
      this.version++; this.take(skipped); this.play();
      return false;
    }
    const ends = [...this.cues.flatMap(({ end }) => end ?? []), ...skipped.filter(entry => entry.type === 'end')];
    this.cues.length = 0;
    for (const entry of ends) missed(entry);
    return this.command({ kind: 'retry' });
  }

  /** 過了 ms 毫秒的畫面時間。 */
  tick(ms: number) {
    if (this.patient && !this.started) return;
    if (this.skimmed) this.redraw();
    if (this.held.size) return;
    const show = this.battle.advance(ms * this.speed);
    if (show.length) { this.version++; this.take(show); }
    this.play();
  }

  private tell(cue: Cue) { for (const listener of this.listeners) listener(cue); }
  private cue(at: number, run: () => void, end?: End) { this.cues.push({ at, order: this.count++, run, ...end ? { end } : {} }); }

  private take(show: Show) {
    for (const entry of show) {
      if (entry.type === 'wave') this.cue(entry.at, () => { this.shown = entry.state; this.acting.clear(); this.hold('cast'); this.tell({ kind: 'wave', entry }); });
      else if (entry.type === 'end') this.cue(entry.at, () => { this.shown = applyChange(this.shown, entry.change); this.tell({ kind: 'end', entry }); }, entry);
      else if (entry.type === 'control') this.cue(entry.at, () => { this.shown = applyChange(this.shown, entry.change); this.tell({ kind: 'control' }); });
      else {
        if (entry.type === 'move') this.cue(entry.at, () => { this.acting.add(entry.seat); this.tell({ kind: 'act', entry }); });
        for (const step of entry.steps) {
          const hit = step.kind === 'hit' && entry.type === 'move';
          if (hit) this.cue(step.at, () => this.tell({ kind: 'windup', entry, step }));
          this.cue(step.at + (hit ? step.impact : 0), () => { this.shown = applyChange(this.shown, step.change); this.tell({ kind: 'step', entry, step }); });
        }
        if (entry.type === 'move') this.cue(entry.at + entry.length, () => { this.acting.delete(entry.seat); this.tell({ kind: 'rest', entry }); });
      }
    }
    this.cues.sort((a, b) => a.at - b.at || a.order - b.order);
  }

  private play() {
    if (this.patient && !this.started) return;
    while (this.cues.length && this.cues[0]!.at <= this.battle.time && !(this.patient && this.held.has('cast'))) this.cues.shift()!.run();
    // 兩席同時出招時，各步的變化是照時間穿插套用，和核心先算完一整招的順序不同，牌陣的排列和隊伍欄位途中會有短暫出入。
    // 全部演完就對齊核心，玩家停下來看的時候一定是準的。
    if (!this.cues.length && this.settled !== this.version) { this.settled = this.version; this.shown = this.battle.state(); }
  }
}
