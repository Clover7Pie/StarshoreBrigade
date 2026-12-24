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
  fit(ground: number) {
    this.scale = Math.min(1.7, Math.max(1, ground / 212)); this.tall = this.el.clientHeight || 1; this.wide = this.el.clientWidth || 1;
    this.plate = null;
    this.el.style.setProperty('--ground', ground + 'px'); this.el.style.setProperty('--u', this.scale.toFixed(3));
  }
  private scale = 1;
  private tall = 1;
  private wide = 1;
  /** 「下一招」的牌子在哪裡，字不能壓到它。每一波、每次改畫面大小才量一次。 */
  private plate: { readonly left: number; readonly bottom: number } | null = null;
  private next() {
    const plate = this.el.closest('.battle')?.querySelector('.foe-next .big')?.getBoundingClientRect(), { left, top } = this.el.getBoundingClientRect();
    return plate?.width ? this.plate = { left: plate.left - left, bottom: plate.bottom - top } : { left: Infinity, bottom: 0 };
  }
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
    this.add(`<b class="ol tally" data-seat="${seat}" style="${this.spot(at, 24, 30)};--stroke:${tint}">${text}</b>`, 900);
  }
  damage(points: number, at: At, { mine, heat, tint, seat = -1, more }: { readonly mine: boolean; readonly heat: number; readonly tint?: string; readonly seat?: number; /** 附加的傷害，前一個數字留著。 */ readonly more?: boolean }) {
    if (!points) return;
    // 新的數字出來，前一個就讓開，每個人只看得到最新的一下。
    // 玩家的字大，馬上收掉，不然兩個 13 會看成 113。
    if (!more) this.fx.querySelectorAll<HTMLElement>(mine ? '.damage.mine' : `.damage[data-seat="${seat}"]:not(.old)`).forEach(el => { if (mine) el.remove(); else el.classList.add('old'); });
    // 連著打時一個往左一個往右，數字才不會疊在一起。
    const lane = this.rows++ % 3 - 1, size = mine ? [26, 31, 40, 44, 58][heat - 1]! : heat >= 3 ? 22 : 18;
    this.add(`<b class="ol damage ${mine ? 'mine' : ''}" data-heat="${heat}" data-seat="${seat}" style="${this.spot(at, size / 2, size / 2 + 16)};--size:${size}px;--dx:${lane * (mine ? 26 : 16)}px${tint ? `;--stroke:${tint}` : ''}">${points}</b>`, 900);
  }
  heal(points: number, at: At) { this.add(`<b class="ol damage heal" style="${this.spot(at, 13, 30)};--size:26px;--dx:0px">＋${points}</b>`, 900); }
  loss(points: number, at: At) { this.add(`<b class="ol loss" style="${this.spot(at, 41, 34)}">−${points}</b>`, 1100); }
  held(at: At) { this.add(`<b class="held" style="${this.spot(at, 41, 20)}">${icon('shield')}</b>`, 1000); }
  /** 新的一波開始，上一波的字全部收掉。 */
  clear() { this.fx.replaceChildren(); this.plate = null; }
  dispose() { for (const timer of this.timers) clearTimeout(timer); this.timers.clear(); }

  /** 場景裡的一點在畫面哪裡。跳得再高，字也不會跑到血條上面，或壓到「下一招」和右邊的按鈕。up、side 是字從那一點往上、往旁邊占多少像素。 */
  private spot(at: At, up: number, side: number) {
    const [u, v] = this.stage.screen(...at), x = Math.min(.86, Math.max(.05, u)), plate = this.plate ?? this.next(), under = x * this.wide + side * this.scale > plate.left;
    const y = Math.max(.27, v, under ? (plate.bottom + 3 + up * this.scale) / this.tall : 0);
    return `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%`;
  }
  private add(source: string, life: number) {
    const el = html(source);
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); this.timers.delete(timer); }, life);
    this.timers.add(timer);
  }
}
