import type { BossId } from '../../../hunt/roster';
import { battleOf, type Casing } from '../../bosses/battle';
import { assets, assetUrl } from '../../shell/catalog';
import { html } from '../../ui/dom';

// 冰封牌：封住整張牌的標記怎麼裂、怎麼碎、怎麼標「破冰 N」。會破幾張由核心的預覽算，這裡只管畫。
const picture = (id: string) => assetUrl(assets.get(id)!, 'full');
/** 這個標記是不是把牌封住。 */
export const casingOf = (boss: BossId, icon: string | undefined): Casing | undefined => icon ? battleOf(boss).mechanic?.marks?.[icon]?.casing : undefined;
/** 首領有封住牌的標記時，是哪一種。每隻最多一種。 */
export const casingIn = (boss: BossId): Casing | undefined => Object.values(battleOf(boss).mechanic?.marks ?? {}).find(({ casing }) => casing)?.casing;
/** 「破冰 N」。small 是最窄的手機，只留小圖和數字。 */
export const freedTag = ({ chip, name }: Casing, count: number, small = false) => `<span class="freed"><img src="${picture(chip)}" alt="">${small ? '' : name + ' '}${count}</span>`;
/** 牌下緣的標籤：連數，會破冰時接著寫破幾張。cw 是牌多寬，太窄就用小圖代替字。 */
export const linkBody = (boss: BossId, chain: number | undefined, freed: number, cw: number) => {
  const casing = freed ? casingIn(boss) : undefined;
  return `${chain ? chain + ' 連' : '…'}${casing ? `<b>${cw < 50 ? `<img src="${picture(casing.chip)}" alt="">` : casing.name}${freed}</b>` : ''}`;
};
/** 牌上的標記換成快要破的樣子，或換回來。 */
export const crack = (card: HTMLElement, casing: Casing | undefined, on: boolean, whole: string | undefined) => {
  const seal = casing && card.querySelector<HTMLImageElement>('img.seal'), now = on ? '1' : '';
  if (!seal || !whole || (seal.dataset.crack ?? '') === now) return;
  seal.dataset.crack = now; seal.src = picture(on ? casing.crack : whole);
};

/** 碎冰從出現到收掉、搖頭從開始到收掉，毫秒。和 battle.css 的 shard、nope 一致。 */
export const shattering = 520, shaking = 420;
const star = (n: number, out: number, dip: number, turn: number) => Array.from({ length: n * 2 }, (_, i) => {
  const a = i / n * Math.PI + turn, r = i % 2 ? dip : out * (i % 4 ? .8 : 1);
  return `${(100 + r * Math.sin(a)).toFixed(1)} ${(100 - r * Math.cos(a)).toFixed(1)}`;
}).join(' ');
/** 一塊碎冰：深藍描邊、平塗，左上一片亮面。 */
const shard = (i: number, turn: number, bits: Casing['bits']) => {
  const a = i / 13 * 6.283 + turn, far = 52 + i * 29 % 40, s = 9 + i * 17 % 14, x = 100 + far * Math.sin(a), y = 100 - far * Math.cos(a);
  const at = (q: number, k: number) => `${(x + s * k * Math.sin(a + q)).toFixed(1)} ${(y - s * k * Math.cos(a + q)).toFixed(1)}`;
  return `<g class="shard" style="--x:${(100 - x).toFixed(0)}px;--y:${(100 - y).toFixed(0)}px;--turn:${(i % 2 ? 1 : -1) * (40 + i * 23 % 70)}deg"><path d="M${at(0, 1.7)}L${at(1.5, .75)}L${at(3, 1)}L${at(4.6, .7)}Z" fill="${bits[i % 5]}" stroke="#161c46" stroke-width="3.5" stroke-linejoin="round"/><path d="M${at(0, 1.2)}L${at(4.6, .4)}L${at(3, .5)}Z" fill="#fff" opacity=".8"/></g>`;
};
/** 冰碎開：中間一下亮的星形，十三片碎冰往外飛再掉下去。order 是同一刻的第幾張，方向錯開才不會像同一張圖。 */
export const shattered = ({ bits }: Casing, order: number) => {
  const turn = order * .7;
  return html(`<span class="shatter" aria-hidden="true" style="--wait:${Math.min(order, 4) * 35}ms"><svg viewBox="0 0 200 200"><g class="flare"><path d="M${star(9, 84, 34, turn)}Z" fill="#161c46"/><path d="M${star(9, 77, 32, turn)}Z" fill="${bits[2]}"/><path d="M${star(8, 52, 24, turn + .2)}Z" fill="#fff"/></g>${Array.from({ length: 13 }, (_, i) => shard(i, turn, bits)).join('')}</svg></span>`);
};
/** 點了封住的牌：兩邊各一道晃動的線。 */
export const jolt = () => html(`<svg class="jolt" viewBox="0 0 184 150" aria-hidden="true"><path d="M22 34 10 60 20 88M162 34 174 60 164 88" stroke="#161c46" stroke-width="13"/><path d="M22 34 10 60 20 88M162 34 174 60 164 88" stroke="#fff" stroke-width="7"/></svg>`);
