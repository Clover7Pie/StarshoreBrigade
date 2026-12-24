/** 選牌需要知道的事。牌一律用代號，不用位置：牌會補位，位置隨時在變。 */
export interface PickerHost {
  /** 還在核心手牌裡、輪得到這一席選的牌。出招途中問的是播完之後的手牌。 */
  has(id: number): boolean;
  can(first: number, second: number): boolean;
  /** 手牌的指紋，變了代表畫面上的預覽已經不是同一回事。 */
  print(): string;
  /** 出招。不成立時傳回 false。 */
  commit(first: number, second: number): boolean;
  changed(): void;
}
interface Gesture { id: number; before: number | null; fresh: boolean; print: string; hold: ReturnType<typeof setTimeout> | null; spoiled: boolean }

export const holdTime = 300;

/**
 * 選牌的狀態：點、按住、拖曳、滑鼠停留、鍵盤都收斂成 `pick`（選了哪張）和 `target`（正在預覽哪張）。
 * 只有三種情況會出招：點能配的牌後短按放開、拖到能配的牌上放開、鍵盤確認。
 * 按住看過預覽之後放開，不管滑到哪裡都只是關掉預覽。
 */
export class Picker {
  pick: number | null = null;
  target: number | null = null;
  mode: 'idle' | 'press' | 'hold' | 'drag' = 'idle';
  private gesture: Gesture | null = null;
  /** 按住預覽剛放開的那張：滑鼠還停在上面，要先離開才再顯示。 */
  private rested: number | null = null;

  constructor(private readonly host: PickerHost) {}

  private get canTarget() { return this.pick !== null; }
  private aim(id: number | null) {
    this.target = id !== null && this.canTarget && id !== this.pick && this.host.can(this.pick!, id) ? id : null;
  }

  down(id: number) {
    if (this.gesture || !this.host.has(id)) return;
    const before = this.pick, pairable = before !== null && before !== id && this.host.can(before, id);
    const fresh = !pairable && before !== id;
    this.gesture = { id, before, fresh, print: this.host.print(), hold: setTimeout(() => this.hold(), holdTime), spoiled: false };
    this.mode = 'press';
    this.rested = null;
    // 按下當場就選起來，不等放開，才跟手。
    if (fresh) { this.pick = id; this.target = null; }
    this.host.changed();
  }

  private hold() {
    const gesture = this.gesture;
    if (!gesture || gesture.spoiled || this.mode !== 'press') return;
    this.aim(gesture.id);
    if (this.target === null) return;
    this.mode = 'hold';
    this.host.changed();
  }

  /** over 是手指下的牌；left 是已經離開按下的那張。 */
  move(over: number | null, left: boolean) {
    const gesture = this.gesture;
    if (!gesture || gesture.spoiled) return;
    if (this.mode === 'press' && left) {
      if (gesture.hold) clearTimeout(gesture.hold);
      this.mode = 'drag';
      // 拖曳從按下的那張算起，不是之前選的那張。
      this.pick = gesture.id;
    }
    if (this.mode === 'press') return;
    const was = this.target;
    this.aim(over);
    if (was !== this.target || this.mode === 'drag') this.host.changed();
  }

  up() {
    const gesture = this.gesture, { mode, target, pick } = this;
    this.end();
    this.target = null;
    if (!gesture || gesture.spoiled || gesture.print !== this.host.print()) return this.host.changed();
    if (mode === 'hold') this.rested = target ?? gesture.id;
    else if (mode === 'drag') { if (target !== null) this.commit(pick!, target); }
    else if (!gesture.fresh) this.tap(gesture.id);
    this.host.changed();
  }

  /** 沒有按住與拖曳的一次點擊，鍵盤和螢幕閱讀器也走這裡。 */
  tap(id: number) {
    if (!this.host.has(id)) return;
    if (this.pick === id) this.pick = null;
    else if (this.pick !== null && this.host.can(this.pick, id)) return this.commit(this.pick, id);
    else this.pick = id;
    this.target = null;
    this.host.changed();
  }

  /** 滑鼠停在、或鍵盤移到某張牌上。null 是離開。 */
  hover(id: number | null) {
    if (this.gesture) return;
    if (id === this.rested && id !== null) return;
    this.rested = null;
    const was = this.target;
    this.aim(id);
    if (was !== this.target) this.host.changed();
  }

  /** 手勢被打斷（來電、轉向、切到背景）：放回按下之前的樣子，不出招。 */
  cancel() {
    const gesture = this.gesture;
    this.end();
    this.target = null;
    if (gesture) this.pick = gesture.before;
    if (this.pick !== null && !this.host.has(this.pick)) this.pick = null;
    this.host.changed();
  }

  /** 全部放掉。 */
  clear() { this.end(); this.pick = this.target = this.rested = null; this.host.changed(); }

  /** 戰況變了：不在手上的牌放掉；預覽到一半手牌變了，這次手勢就作廢。 */
  sync() {
    const { gesture } = this;
    if (gesture && gesture.print !== this.host.print()) {
      if (this.mode === 'press' && this.host.has(gesture.id)) gesture.print = this.host.print();
      else { gesture.spoiled = true; this.mode = 'idle'; this.target = null; }
    }
    if (this.pick !== null && !this.host.has(this.pick)) this.pick = null;
    if (this.target !== null) this.aim(this.target);
  }

  private commit(first: number, second: number) {
    if (this.host.commit(first, second)) this.pick = null;
    this.target = null;
    this.host.changed();
  }
  private end() {
    if (this.gesture?.hold) clearTimeout(this.gesture.hold);
    this.gesture = null;
    this.mode = 'idle';
  }
}
