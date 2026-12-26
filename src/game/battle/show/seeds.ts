import type { Mend } from '../../bosses/battle';
import { assets, assetUrl } from '../../shell/catalog';
import { html } from '../../ui/dom';

type Spot = readonly [x: number, y: number];
/** 從牌上彈起來、飛到首領身上各幾毫秒；一次好幾顆時一顆接一顆差多少。 */
export const flight = { rise: 110, fly: 330, gap: 70 } as const;
interface Seed { readonly el: HTMLElement; readonly tail: HTMLElement; readonly from: Spot; readonly to: () => Spot; readonly side: number; past: number; readonly done?: () => void }

/**
 * 首領回血時，從打掉的牌飛到牠身上的東西。畫在手牌上面，座標是戰鬥畫面的介面像素。
 * 時間由外面一格一格給，暫停和倍速才會跟著場上走。
 */
export class Seeds {
  readonly el = html('<div class="seeds" aria-hidden="true"></div>');
  /** 每一招打掉的標記在哪裡，等那一招真的讓首領回血才飛。滿血時不會回血，記著的就不能留給下一招。 */
  private picked = new Map<object, Spot[]>();
  private flying: Seed[] = [];
  constructor(private readonly look: Mend | undefined) {}

  /** 打掉幾張牌：記下有標記的在哪裡。牌已經在爆開，但還在畫面上。 */
  pick(move: object, cards: readonly { readonly id: number }[], battle: Element | null) {
    if (!this.look || !battle) return;
    const base = battle.getBoundingClientRect(), zoom = base.width / (battle as HTMLElement).offsetWidth || 1;
    const spots = this.picked.get(move) ?? [];
    this.picked.set(move, spots);
    for (const { id } of cards) {
      const mark = battle.querySelector(`.hand .hc[data-id="${id}"][data-seal]:not([data-seal=""])`)?.getBoundingClientRect();
      // 種莢在牌的右上角。
      if (mark?.width) spots.push([(mark.left + mark.width * .8 - base.left) / zoom, (mark.top + mark.height * .2 - base.top) / zoom]);
    }
  }
  /** 首領回血了。other 是看不到牌時改從哪裡飛出來，still 是玩家要求減少動態：不飛，直接到。 */
  fly(move: object, other: Spot | null, to: () => Spot, still: boolean, done: () => void) {
    const picked = this.picked.get(move) ?? [];
    this.picked.delete(move);
    if (!this.look || still) return done();
    const from = other ? [other] : picked;
    if (!from.length) return done();
    from.forEach((spot, i) => {
      const image = assetUrl(assets.get(this.look!.image)!, 'full'), el = html(`<img src="${image}" alt="">`), tail = html(`<i style="--light:${this.look!.light[0]};--main:${this.look!.light[1]}"></i>`);
      this.el.append(tail, el);
      // 最後一顆到了才寫總共補幾血。
      this.flying.push({ el, tail, from: spot, to, side: i % 2 ? 1 : -1, past: -i * flight.gap, ...i === from.length - 1 ? { done } : {} });
    });
    this.step(0);
  }
  step(ms: number) {
    if (!this.flying.length) return;
    for (const seed of [...this.flying]) {
      seed.past += ms;
      const { past, el, tail, from: [x, y], side } = seed, up = Math.min(1, Math.max(0, past / flight.rise)), t = Math.min(1, Math.max(0, (past - flight.rise) / flight.fly)), k = t * t * (1.6 - .6 * t);
      if (t >= 1) { this.flying.splice(this.flying.indexOf(seed), 1); el.remove(); tail.remove(); seed.done?.(); continue; }
      // 先往上彈一點，再沿弧線飛過去，越飛越快。
      const [tx, ty] = seed.to(), sy = y - 16 * Math.sin(up * Math.PI / 2), bx = x + (tx - x) * .3 + side * 14, by = Math.min(sy, ty) - 14;
      const at = (k: number): Spot => [(1 - k) ** 2 * x + 2 * k * (1 - k) * bx + k * k * tx, (1 - k) ** 2 * sy + 2 * k * (1 - k) * by + k * k * ty];
      const [px, py] = at(k), [qx, qy] = at(Math.max(0, k - .22)), long = Math.hypot(px - qx, py - qy);
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -60%) rotate(${(side * 200 * k).toFixed(0)}deg) scale(${((1 + .25 * Math.sin(up * Math.PI)) * (1 - .45 * k)).toFixed(3)})`;
      tail.style.transform = `translate(${qx.toFixed(1)}px, ${qy.toFixed(1)}px) rotate(${Math.atan2(py - qy, px - qx).toFixed(3)}rad) scaleX(${(long / 100).toFixed(3)})`;
      el.style.opacity = past < 0 ? '0' : '1'; tail.style.opacity = t > 0 ? '1' : '0';
    }
  }
  clear() { this.picked.clear(); this.flying = []; this.el.replaceChildren(); }
}
