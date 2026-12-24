import type { Stage } from '../../stage/stage';
import { html, icon } from '../../ui/dom';

type At = readonly [x: number, y: number, z: number];
type Box = readonly [left: number, top: number, right: number, bottom: number];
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
    this.put(at, text.length > 2 ? 50 : 42, 24, 24, false, place => `<b class="ol tally" data-seat="${seat}" style="${place};--stroke:${tint}">${text}</b>`, 900);
  }
  damage(points: number, at: At, { mine, heat, tint, seat = -1, more }: { readonly mine: boolean; readonly heat: number; readonly tint?: string; readonly seat?: number; /** 附加的傷害，前一個數字留著。 */ readonly more?: boolean }) {
    if (!points) return;
    // 新的數字出來，前一個就讓開，每個人只看得到最新的一下。
    // 玩家的字大，馬上收掉，不然兩個 13 會看成 113。
    if (!more) this.fx.querySelectorAll<HTMLElement>(mine ? '.damage.mine' : `.damage[data-seat="${seat}"]:not(.old)`).forEach(el => { if (mine) el.remove(); else el.classList.add('old'); });
    // 連著打時一個往左一個往右，數字才不會疊在一起。
    const lane = this.rows++ % 3 - 1, size = mine ? [26, 31, 40, 44, 58][heat - 1]! : heat >= 3 ? 22 : 18;
    this.put(at, String(points).length * size * .66 + 6, size, size / 2, mine, place => `<b class="ol damage ${mine ? 'mine' : ''}" data-heat="${heat}" data-seat="${seat}" style="${place};--size:${size}px;--dx:${lane * (mine ? 26 : 0)}px${tint ? `;--stroke:${tint}` : ''}">${points}</b>`, 900);
  }
  heal(points: number, at: At) { this.put(at, 60, 26, 13, true, place => `<b class="ol damage heal" style="${place};--size:26px;--dx:0px">＋${points}</b>`, 900); }
  loss(points: number, at: At) { this.put(at, 68, 41, 41, true, place => `<b class="ol loss" style="${place}">−${points}</b>`, 1100); }
  held(at: At) { this.put(at, 40, 41, 41, true, place => `<b class="held" style="${place}">${icon('shield')}</b>`, 1000); }
  /** 新的一波開始，上一波的字全部收掉。 */
  clear() { this.fx.replaceChildren(); this.boxes.clear(); this.plate = null; }
  dispose() { for (const timer of this.timers) clearTimeout(timer); this.timers.clear(); }

  /**
   * 把一個字放到場景裡的一點。跳得再高，字也不會跑到血條上面，或壓到「下一招」和右邊的按鈕。
   * wide、tall 是字的大小，up 是字從那一點往上占多少（像素，放大前）。firm 是一定放在原位；其他的會讓開還在畫面上的字。
   */
  private put(at: At, wide: number, tall: number, up: number, firm: boolean, make: (place: string) => string, life: number) {
    const [u, v] = this.stage.screen(...at), { scale: k } = this, x = Math.min(.86, Math.max(.05, u)) * this.wide, half = wide * k / 2, plate = this.plate ?? this.next();
    const top = Math.max(.27 * this.tall, v * this.tall, x + half > plate.left ? plate.bottom + 3 + up * k : 0), box = (dx: number, dy: number): Box => [x + dx - half, top + dy - up * k, x + dx + half, top + dy + (tall - up) * k];
    const taken = [...this.boxes].filter(([el]) => el.isConnected && !el.classList.contains('old')).map(([, box]) => box);
    let best: readonly [number, number] = [0, 0], least = Infinity;
    // 先往旁邊、再往下找空位；都滿了就放在疊得最少的地方。
    if (!firm) for (const dy of [0, 20, 40]) for (const dx of [0, 34, -34, 62]) {
      const [a, b, c, d] = box(dx * k, dy * k), over = taken.reduce((sum, [e, f, g, h]) => sum + Math.max(0, Math.min(c, g) - Math.max(a, e)) * Math.max(0, Math.min(d, h) - Math.max(b, f)), 0) + (c > .9 * this.wide ? 1e6 : 0);
      if (over < least - 1) { least = over; best = [dx * k, dy * k]; }
    }
    this.boxes.set(this.add(make(`left:${((x + best[0]) / this.wide * 100).toFixed(2)}%;top:${((top + best[1]) / this.tall * 100).toFixed(2)}%`), life), box(...best));
  }
  /** 還在畫面上的字各占哪裡：左、上、右、下。 */
  private readonly boxes = new Map<HTMLElement, Box>();
  private add(source: string, life: number) {
    const el = html(source);
    this.fx.append(el);
    const timer = window.setTimeout(() => { el.remove(); this.boxes.delete(el); this.timers.delete(timer); }, life);
    this.timers.add(timer);
    return el;
  }
}
