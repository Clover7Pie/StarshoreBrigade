// 疊在戰鬥上的一層：聊天、斷線投票、房主轉移和代理的提示。內容和按鈕由房間頁管，這裡只管放在哪、長什麼樣子。
import { html, icon } from '../ui/dom';

const chat = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M6 8H58V44H34L20 58V44H6Z"/><path fill="none" stroke="var(--cut,#0007)" stroke-width="5" d="M16 21H48M16 32H38"/></svg>';

export class Hud {
  readonly el = html(`<div class="crew-hud" hidden><p class="crew-wait note" role="status" hidden>重新連線中，正在接回戰況…</p></div>`);
  private readonly homes: readonly { readonly part: HTMLElement; readonly mark: Comment }[];

  constructor(parts: readonly HTMLElement[]) {
    // 記住每一塊原本在頁面的哪裡，回房間時放回去。
    this.homes = parts.map(part => { const mark = document.createComment(part.id); part.before(mark); return { part, mark }; });
    const find = (id: string) => parts.map(part => part.querySelector<HTMLElement>('#' + id)).find(Boolean)!;
    const toggle = find('chatToggle'), leave = find('exitBattle');
    toggle.className = 'plate'; toggle.innerHTML = chat + '<i></i>';
    leave.className = 'plate'; leave.innerHTML = icon('back');
    find('chatForm').querySelector('button')!.className = 'plate';
  }

  enter() { for (const { part } of this.homes) this.el.append(part); delete this.el.dataset.moving; this.el.hidden = false; }
  /** 房主斷線，正在找新房主：畫面停在原地，不能操作。 */
  freeze() { this.el.dataset.moving = ''; }
  leave() { for (const { part, mark } of this.homes) mark.after(part); this.el.hidden = true; }
  /** 還在等房主補給戰況。 */
  waiting(on: boolean) { this.el.querySelector<HTMLElement>('.crew-wait')!.hidden = !on; }

  listen() {
    addEventListener('keydown', event => {
      if (event.target instanceof Node && this.el.contains(event.target) && event.key !== 'Escape') event.stopImmediatePropagation();
    }, { capture: true });
  }
}
