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

  /** 玩家操作的是誰。null 是先收起來。 */
  point(at: At | null) {
    if (this.here.hidden !== !at) this.here.hidden = !at;
    if (!at) return;
    const [x, y] = this.stage.screen(...at);
    this.here.style.left = (x * 100).toFixed(2) + '%'; this.here.style.top = (y * 100).toFixed(2) + '%';
  }
  shout(text: string, tone: string) { this.fx.querySelector('.shout')?.remove(); this.add(`<b class="ol shout" data-tone="${tone}">${text}</b>`, 1500); }
  /** 玩家自己的連數，一次只有一個。 */
  combo(depth: number) {
    this.fx.querySelectorAll('.combo-pop, .shout').forEach(el => el.remove());
    this.add(`<b class="ol combo-pop" data-heat="${Math.min(depth, 5)}"><i>${depth}</i><small>連${depth >= 3 ? '！' : ''}</small></b>`, depth >= 5 ? 1100 : 820);
  }
  /** 隊友的連數，跟在她旁邊。 */
  tally(depth: number, at: At, tint: string, seat: number) {
    this.fx.querySelector(`.tally[data-seat="${seat}"]`)?.remove();
    this.add(`<b class="ol tally" data-seat="${seat}" style="${this.spot(at)};--stroke:${tint}">${depth} 連</b>`, 900);
  }
  damage(points: number, at: At, { mine, heat, tint }: { readonly mine: boolean; readonly heat: number; readonly tint?: string }) {
    if (!points) return;
    // 連著打時一個往左一個往右，數字才不會疊在一起。
    const lane = this.rows++ % 3 - 1, size = mine ? [26, 31, 40, 44, 58][heat - 1]! : heat >= 3 ? 22 : 18;
    this.add(`<b class="ol damage ${mine ? 'mine' : ''}" data-heat="${heat}" style="${this.spot(at)};--size:${size}px;--dx:${lane * (mine ? 26 : 16)}px${tint ? `;--stroke:${tint}` : ''}">${points}</b>`, 900);
  }
  heal(points: number, at: At) { this.add(`<b class="ol damage heal" style="${this.spot(at)};--size:26px;--dx:0px">＋${points}</b>`, 900); }
  loss(points: number, at: At) { this.add(`<b class="ol loss" style="${this.spot(at)}">−${points}</b>`, 1100); }
  held(at: At) { this.add(`<b class="held" style="${this.spot(at)}">${icon('shield')}</b>`, 1000); }
  dispose() { for (const timer of this.timers) clearTimeout(timer); this.timers.clear(); }

  private spot(at: At) { const [x, y] = this.stage.screen(...at); return `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%`; }
  private add(source: string, life: number) {
    const el = html(source);
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); this.timers.delete(timer); }, life);
    this.timers.add(timer);
  }
}
