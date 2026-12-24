import type { Stage } from '../../stage/stage';
import { html, icon } from '../../ui/dom';

type At = readonly [x: number, y: number, z: number];
/** 場上的字：連數、傷害、守住、扣血。跟著場景裡的位置出現，出現後就留在原地。 */
export class Words {
  readonly el = html(`<div class="actors" aria-hidden="true"><i class="here"></i><div class="fx"></div></div>`);
  private readonly fx = this.el.querySelector<HTMLElement>('.fx')!;
  private readonly here = this.el.querySelector<HTMLElement>('.here')!;
  private readonly timers = new Set<number>();
  private rows = 0;

  constructor(private readonly stage: Stage) {}

  /** ground 是地面在畫面上多高（像素）。場地越高，字越大。 */
  fit(ground: number) { this.el.style.setProperty('--ground', ground + 'px'); this.el.style.setProperty('--u', Math.min(1.7, Math.max(1, ground / 212)).toFixed(3)); }
  /** 玩家操作的是誰。null 是先收起來。 */
  point(at: At | null) {
    if (this.here.hidden !== !at) this.here.hidden = !at;
    if (!at) return;
    const [x, y] = this.stage.screen(...at);
    this.here.style.left = (x * 100).toFixed(2) + '%'; this.here.style.top = (y * 100).toFixed(2) + '%';
  }
  shout(text: string, tone: string) { this.fx.querySelector('.shout')?.remove(); this.add(`<b class="ol shout" data-tone="${tone}">${text}</b>`, 1500); }
  /** 連數下面補一句，例如追擊。 */
  extra(text: string) { this.fx.querySelector('.extra')?.remove(); this.add(`<b class="ol extra">${text}</b>`, 900); }
  /** 玩家自己的連數，一次只有一個。 */
  combo(depth: number) {
    this.fx.querySelectorAll('.combo-pop, .shout, .extra').forEach(el => el.remove());
    this.add(`<b class="ol combo-pop" data-heat="${Math.min(depth, 5)}"><i>${depth}</i><small>連${depth >= 3 ? '！' : ''}</small></b>`, depth >= 5 ? 1100 : 820);
  }
  /** 隊友的連數，跟在她旁邊。 */
  tally(text: string, at: At, tint: string, seat: number) {
    this.fx.querySelector(`.tally[data-seat="${seat}"]`)?.remove();
    this.add(`<b class="ol tally" data-seat="${seat}" style="${this.spot(at)};--stroke:${tint}">${text}</b>`, 900);
  }
  damage(points: number, at: At, { mine, heat, tint, seat = -1, more }: { readonly mine: boolean; readonly heat: number; readonly tint?: string; readonly seat?: number; /** 附加的傷害，前一個數字留著。 */ readonly more?: boolean }) {
    if (!points) return;
    // 新的數字出來，前一個就讓開，每個人只看得到最新的一下。
    if (!more) this.fx.querySelectorAll<HTMLElement>(mine ? '.damage.mine:not(.old)' : `.damage[data-seat="${seat}"]:not(.old)`).forEach(el => el.classList.add('old'));
    // 連著打時一個往左一個往右，數字才不會疊在一起。
    const lane = this.rows++ % 3 - 1, size = mine ? [26, 31, 40, 44, 58][heat - 1]! : heat >= 3 ? 22 : 18;
    this.add(`<b class="ol damage ${mine ? 'mine' : ''}" data-heat="${heat}" data-seat="${seat}" style="${this.spot(at)};--size:${size}px;--dx:${lane * (mine ? 26 : 16)}px${tint ? `;--stroke:${tint}` : ''}">${points}</b>`, 900);
  }
  heal(points: number, at: At) { this.add(`<b class="ol damage heal" style="${this.spot(at)};--size:26px;--dx:0px">＋${points}</b>`, 900); }
  loss(points: number, at: At) { this.add(`<b class="ol loss" style="${this.spot(at)}">−${points}</b>`, 1100); }
  held(at: At) { this.add(`<b class="held" style="${this.spot(at)}">${icon('shield')}</b>`, 1000); }
  /** 新的一波開始，上一波的字全部收掉。 */
  clear() { this.fx.replaceChildren(); }
  dispose() { for (const timer of this.timers) clearTimeout(timer); this.timers.clear(); }

  /** 場景裡的一點在畫面哪裡。跳得再高，字也不會跑到血條上面或被右邊的按鈕蓋住。 */
  private spot(at: At) { const [u, v] = this.stage.screen(...at), x = Math.min(.86, Math.max(.05, u)), y = Math.max(.27, v); return `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%`; }
  private add(source: string, life: number) {
    const el = html(source);
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); this.timers.delete(timer); }, life);
    this.timers.add(timer);
  }
}
