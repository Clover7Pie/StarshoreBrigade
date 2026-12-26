import type { BossId } from '../../../hunt/roster';
import { battleOf, type Flow } from '../../bosses/battle';
import { assets, assetUrl } from '../../shell/catalog';
import { html } from '../../ui/dom';
import { type HandLayout, slotAt } from '../layout';

// 流沙：鋪在牌底下的範圍、兩端的坑、移動時的輸送帶，還有預覽裡「流沙後」的框。移到哪裡由核心算，這裡只管畫。
const picture = (id: string) => assetUrl(assets.get(id)!, 'full');
export const flowOf = (boss: BossId): Flow | undefined => battleOf(boss).mechanic?.flow;
/** 流沙從第幾張到第幾張、往哪邊。 */
export interface Zone { readonly from: number; readonly to: number; readonly way: -1 | 1 }
/** 手上哪一段在流沙上。只剩一張也算，但它不會動。 */
export function zoneOf(boss: BossId, hand: readonly { readonly mark?: { readonly icon: string } | null }[]): Zone | null {
  const flow = flowOf(boss);
  if (!flow) return null;
  const on = hand.flatMap(({ mark }, i) => mark && flow.ways[mark.icon] ? [i] : []);
  return on.length ? { from: on[0]!, to: on.at(-1)!, way: flow.ways[hand[on[0]!]!.mark!.icon]! } : null;
}
/** 每一排各占哪幾格：[第幾排, 第一格, 最後一格]。 */
export const spans = ({ per }: Pick<HandLayout, 'per'>, { from, to }: Zone) =>
  Array.from({ length: Math.floor(to / per) - Math.floor(from / per) + 1 }, (_, k) => { const row = Math.floor(from / per) + k; return [row, Math.max(from, row * per) % per, Math.min(to, row * per + per - 1) % per] as const; });

const ink = '#3a1a3c', sand = '#f2b23e';
/** 沙比牌往外多鋪多少：左右最多 6，不會鋪到隔壁那張的底下。 */
const spill = ({ gapX }: HandLayout) => Math.min(6, gapX + 2.5);

/** 一席手牌的流沙。`bed` 放在牌底下，`rim` 放在牌上面。 */
export class FlowBed {
  readonly bed = html(`<div class="flow-bed" aria-hidden="true" hidden><div class="flow-rows"></div><div class="flow-turns"></div></div>`);
  readonly rim = html(`<div class="flow-rim" aria-hidden="true" hidden></div>`);
  private readonly rows = this.bed.querySelector<HTMLElement>('.flow-rows')!;
  private readonly turns = this.bed.querySelector<HTMLElement>('.flow-turns')!;
  private key = '';

  constructor(private readonly boss: BossId) {}

  render(layout: HandLayout, zone: Zone | null) {
    const flow = flowOf(this.boss), { cw, ch, gapX, gapY, per, w, h } = layout, key = zone && flow ? [cw, per, w, h, zone.from, zone.to, zone.way].join() : '';
    if (key === this.key) return;
    this.key = key;
    this.bed.hidden = this.rim.hidden = !key;
    if (!zone || !flow) { this.rows.replaceChildren(); this.turns.replaceChildren(); this.rim.replaceChildren(); return; }
    const list = spans(layout, zone), m = spill(layout), pw = Math.max(18, cw * .42);
    // 同一排沿用同一塊，牌打掉時沙跟著縮，不會閃一下換掉。
    const old = new Map([...this.rows.children].map(el => [(el as HTMLElement).dataset.row, el as HTMLElement]));
    for (const [row, first, last] of list) {
      const el = old.get(String(row)) ?? this.rows.appendChild(html(`<i data-row="${row}"></i>`)), [x, y] = slotAt(layout, row * per + first);
      old.delete(String(row));
      el.style.cssText = `translate:${x - m}px ${y - 4}px;width:${(last - first) * (cw + gapX) + cw + m * 2}px;height:${ch + 8}px`;
    }
    for (const el of old.values()) el.remove();
    // 換排的地方：兩側的繩帶也變成沙，箭頭照流的方向。
    let art = '';
    for (let k = 1; k < list.length; k++) {
      const top = list[k - 1]![0] * (ch + gapY), a = top + ch / 2, y = top + ch + gapY / 2, c = top + ch * 1.5 + gapY, right = w + 11;
      const path = `M${w + 2} ${a}H${right - 6}Q${right} ${a} ${right} ${a + 7}V${y - 5}Q${right} ${y} ${right - 6} ${y}H${w - 4}M0 ${y}H-5Q-11 ${y} -11 ${y + 6}V${c - 6}Q-11 ${c} -7 ${c}H0`;
      art += `<path d="${path}" stroke="${ink}" stroke-width="13"/><path d="${path}" stroke="${sand}" stroke-width="9"/>`;
      for (const [tx, ty] of [[right, (a + y) / 2 + 2], [-11, (y + c) / 2]] as const) art += `<path d="M-8-6 0 6 8-6Z" transform="translate(${tx} ${ty}) scale(1 ${zone.way})" fill="#fff" stroke="${ink}" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/>`;
    }
    this.turns.innerHTML = art && `<svg width="${w}" height="${h}">${art}</svg>`;
    // 兩端的坑：牌從這一頭沉下去，從另一頭冒出來。
    const [x0, y0] = slotAt(layout, zone.from), [x1, y1] = slotAt(layout, zone.to);
    this.rim.innerHTML = ([[x0 - m, y0], [x1 + cw + m, y1]] as const).map(([x, y]) => `<img class="flow-pit" src="${picture(flow.pit)}" alt="" style="width:${pw}px;translate:${x - pw / 2}px ${y + 1 - pw * .42}px">`).join('');
  }
}

/** 流沙開始移到停下來多久，毫秒。倍速時跟著快一點，再快也留時間看清楚。 */
export const flowTime = (speed: number) => speed > 1 ? 330 : 460;
/** 牌怎麼到新的位置：同一排的隔壁就滑過去；繞到另一頭或換排，從這裡沉下去、從那裡冒出來。 */
export const slides = ({ per }: Pick<HandLayout, 'per'>, from: number, to: number) => Math.abs(from - to) === 1 && Math.floor(from / per) === Math.floor(to / per);
/** 沉下去再冒出來。from、to 是牌的左上角。 */
export function dive(card: HTMLElement, { cw, ch }: HandLayout, from: readonly [number, number], to: readonly [number, number], way: -1 | 1, time: number) {
  const at = ([x, y]: readonly [number, number], side: number, deep: number) => `${x + side * cw * .3}px ${y + ch * deep}px`, whole = 'inset(-30% -30% -30% -30%)', half = 'inset(-30% -30% 62% -30%)', gone = 'inset(-30% -30% 100% -30%)';
  return card.animate([
    { translate: at(from, 0, 0), scale: '1', clipPath: whole, easing: 'ease-in' }, { translate: at(from, way, .34), scale: '.82', clipPath: half, offset: .3 }, { translate: at(from, way, .62), scale: '.7', clipPath: gone, offset: .42 },
    { translate: at(to, -way, .62), scale: '.7', clipPath: gone, offset: .46 }, { translate: at(to, -way, .34), scale: '.82', clipPath: half, offset: .62, easing: 'ease-out' }, { translate: at(to, 0, 0), scale: '1', clipPath: whole },
  ], { duration: time });
}
/** 牌沉下去和冒出來的地方拱起來的一堆沙，蓋住牌的下半截。late 是晚多久才出現。 */
export const mound = ({ cw, ch }: HandLayout, [x, y]: readonly [number, number], side: number, late: number) => {
  const wide = cw * 1.2;
  return html(`<svg class="flow-mound" viewBox="0 0 100 46" aria-hidden="true" style="width:${wide}px;translate:${x + side * cw * .3 + cw / 2 - wide / 2}px ${y + ch * .66}px;--late:${late}ms"><path d="M4 22Q10 6 30 14 50 4 70 14 92 6 96 22 92 42 50 43 8 42 4 22Z" fill="${sand}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/><path d="M12 22Q22 12 34 20 50 12 66 20 80 12 88 22 70 30 50 29 28 30 12 22Z" fill="#fff0b0"/></svg>`);
};
/** 移動時蓋在牌上緣的輸送帶：一整排箭頭往同一個方向捲過去。 */
export const belts = (boss: BossId, layout: HandLayout, zone: Zone) => {
  const flow = flowOf(boss)!, icon = Object.keys(flow.ways).find(key => flow.ways[key] === zone.way)!, { cw, ch, gapX, per } = layout, step = cw + gapX, wide = cw * 1.14;
  return spans(layout, zone).map(([row, first, last]) => { const [x, y] = slotAt(layout, row * per + first), count = last - first + 1; return html(`<div class="flow-belt" aria-hidden="true" style="width:${step * (count - 1) + wide}px;height:${ch * .347}px;translate:${x - cw * .07}px ${y - ch * .14}px"><i style="--step:${step * zone.way}px">${Array.from({ length: count + 2 }, (_, i) => `<img src="${picture(battleOf(boss).mechanic!.marks![icon]!.image)}" alt="" style="left:${(i - 1) * step}px;width:${wide}px">`).join('')}</i></div>`); });
};

/** 預覽裡移過位置的那幾張：一個框加一個箭頭。moved 是第幾格。 */
export const flowRing = (way: -1 | 1, moved: readonly number[], mini: number) => {
  const first = Math.min(...moved), last = Math.max(...moved);
  return `<span class="flow-ring" style="left:${(first * (mini + 2) - 4).toFixed(2)}px;width:${((last - first + 1) * (mini + 2) + 6).toFixed(2)}px"><svg viewBox="0 0 26 16"><path d="M2 5H13V0L25 8 13 16V11H2Z"${way < 0 ? ' transform="matrix(-1 0 0 1 26 0)"' : ''}/></svg></span>`;
};
/** 「流沙後」。small 是最窄的手機，只留小圖。 */
export const flowTag = ({ chip, name }: Flow, small: boolean) => `<span class="flowed"><img src="${picture(chip)}" alt="">${small ? '' : name + '後'}</span>`;
/** 唸給螢幕閱讀器的：哪幾張換了位置。 */
export const flowSaid = ({ name }: Flow, moved: readonly number[]) => moved.length ? `${name}移動後，第 ${Math.min(...moved) + 1} 到 ${Math.max(...moved) + 1} 張換了位置` : '';
