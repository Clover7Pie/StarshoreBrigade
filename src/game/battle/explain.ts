import { html } from '../ui/dom';

/** 一顆按鈕的一句說明。 */
export interface Told {
  readonly name: string;
  readonly what: string;
  /** 現在不能用的原因。 */
  readonly why?: string | undefined;
}

const holdTime = 380, hoverTime = 220;
/** 放開之後說明再留多久，手指移開才讀得完（毫秒）。 */
const lingerTime = 1800;

/**
 * 按鈕說明：按住、滑鼠停留、鍵盤聚焦都看得到。按住看過說明之後放開，不算按下按鈕。
 * 全部共用戰況列上方同一個位置，一次只有一句。
 */
export class Explain {
  readonly el = html(`<p class="note told" role="tooltip" hidden><b></b><span></span><em></em></p>`);
  private from: { button: HTMLElement; read: () => Told } | null = null;
  /** 按住或停留多久才出現。 */
  private timer = 0;
  /** 多久後自己收掉。和上面分開，手指或滑鼠移開時才不會把它一起取消。 */
  private leaving = 0;
  /** 滑鼠沒動，是按鈕自己跑到游標底下。動了才算停留。 */
  private resting = false;

  /** say 是唸給螢幕閱讀器，changed 是說明出現或收掉。 */
  constructor(private readonly say: (text: string) => void, private readonly changed: () => void) {}

  get showing() { return !this.el.hidden; }

  attach(button: HTMLElement, read: () => Told) {
    const source = { button, read };
    let held = false;
    const wait = (ms: number, press: boolean) => { clearTimeout(this.timer); this.timer = window.setTimeout(() => { if (!button.isConnected) return; held = press; this.show(source); }, ms); };
    button.addEventListener('pointerdown', event => { held = false; if (event.button <= 0) wait(holdTime, true); });
    for (const kind of ['pointerup', 'pointercancel', 'pointerleave'] as const) button.addEventListener(kind, event => {
      // 滑鼠放開時還停在上面，說明繼續留著。
      if (kind === 'pointerup' && event.pointerType === 'mouse' && this.from === source) return;
      clearTimeout(this.timer);
      if (this.from === source) { if (event.pointerType === 'mouse') this.hide(); else this.leave(); }
    });
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse' && !this.resting) wait(hoverTime, false); });
    button.addEventListener('pointermove', event => { if (event.pointerType === 'mouse' && this.resting) wait(hoverTime, false); });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) this.show(source); });
    button.addEventListener('blur', () => { if (this.from === source) this.close(); });
    button.addEventListener('contextmenu', event => event.preventDefault());
    // 比按鈕自己的 onclick 早收到。鍵盤和螢幕閱讀器的 detail 是 0，一律有效。
    button.addEventListener('click', event => {
      if (event.detail && held) event.stopImmediatePropagation(); else clearTimeout(this.timer);
      held = false;
    }, { capture: true });
  }

  /** 按了不能用的按鈕：只說原因。 */
  refuse({ name, why }: Told) {
    this.settle();
    this.from = null;
    this.write(name, '', why ?? '現在不能用');
    this.say(`${name}：${why ?? '現在不能用'}`);
    this.leave();
  }
  /** 點一下就看一句，過一會自己收掉。 */
  peek({ name, what, why }: Told) {
    this.settle();
    this.from = null;
    this.write(name, what, why ?? '');
    this.say([name, what, why].filter(Boolean).join('，'));
    this.leave();
  }
  /** 每次畫面更新時呼叫：說明跟著戰況換，按鈕不見了就收掉。 */
  refresh() {
    if (!this.from) return;
    if (!this.from.button.isConnected || !this.from.button.checkVisibility({ visibilityProperty: true })) return this.close();
    const { name, what, why } = this.from.read();
    this.write(name, what, why ?? '');
  }
  /** 介面剛收起來又回來：滑鼠再動之前，不把停在上面當成想看說明。 */
  rest() { this.resting = true; if (this.from) this.hide(); }
  wake() { this.resting = false; }
  hide() { clearTimeout(this.timer); this.close(); }

  /** 只收掉現在這一句。手指可能正按著另一顆等它的說明，不能取消那邊的計時。 */
  private close() {
    clearTimeout(this.leaving);
    this.from = null;
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.changed();
  }

  private settle() { clearTimeout(this.timer); clearTimeout(this.leaving); }
  private show(source: NonNullable<Explain['from']>) { this.settle(); this.from = source; this.refresh(); }
  private leave() { clearTimeout(this.leaving); this.leaving = window.setTimeout(() => this.close(), lingerTime); }
  private write(name: string, what: string, why: string) {
    const [title, body, reason] = [...this.el.children] as [HTMLElement, HTMLElement, HTMLElement];
    if (title.textContent !== name) title.textContent = name;
    if (body.textContent !== what) body.textContent = what;
    if (reason.textContent !== why) reason.textContent = why;
    if (!this.el.hidden) return;
    this.el.hidden = false;
    this.changed();
  }
}
