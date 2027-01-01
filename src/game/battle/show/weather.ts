// 輪流換的天象（魔狼）：這一波哪兩種牌打得更重、下一波換哪兩種。首領名字右邊的一條、牌上的光框、預覽的標籤。
// 是哪兩種、多幾 % 一律讀 `mechanic.weather`，它讀的是規則核心自己寫的預告。
import type { BossId } from '../../../hunt/roster';
import { battleOf, type Forecast, type Sky } from '../../bosses/battle';
import type { BattleState } from '../../core';
import { assets, assetUrl } from '../../shell/catalog';
import { html } from '../../ui/dom';
import type { Told } from '../explain';
import { cardImage } from '../faces';
import { cardName } from '../facts';

const picture = (id: string) => assetUrl(assets.get(id)!, 'full');
const named = (boss: BossId, { colors }: Sky) => colors.map(color => cardName(boss, color)).join('、');

/** 這一波和下一波的天象。沒有天象的首領、已經打贏都是 null。 */
export const forecastOf = (boss: BossId, state: BattleState): Forecast | null => battleOf(boss).mechanic?.weather?.(state) ?? null;
/** 天象的小圖。 */
export const skyIcon = ({ icon }: Sky) => `<img class="orb" src="${picture(icon)}" alt="">`;
/** 這張牌這一波有沒有加強。 */
export const favored = (sky: Sky | undefined, color: number) => !!sky?.colors.includes(color);
/** 加強的牌套上日光或月光的框，其他的牌照舊。同一張牌換了天象就換框。 */
export function shine(card: HTMLElement, sky: Sky | undefined, color: number) {
  const want = favored(sky, color) ? sky!.light : '';
  if ((card.dataset.light ?? '') === want) return;
  card.dataset.light = want;
  card.querySelector('.shine')?.remove();
  if (want) card.querySelector('.face')!.append(html(`<img class="shine" src="${picture(want)}" alt="" draggable="false">`));
}
/** 這樣打會消掉加強的牌才有標籤。before 是現在的手牌，after 是核心預覽剩下的牌。 */
export function raised(sky: Sky | undefined, before: readonly { readonly id: number; readonly color: number }[], after: readonly { readonly id: number }[]) {
  const stays = new Set(after.map(({ id }) => id));
  return before.some(({ id, color }) => !stays.has(id) && favored(sky, color));
}
/** 預覽列上的「威力↑」。 */
export const raisedTag = (sky: Sky) => `<span class="sky-tag" data-sky="${sky.tone}">${skyIcon(sky)}威力↑</span>`;

/** 按住橫條看到的說明，只有這裡寫多幾 %。 */
export const skyTold = (boss: BossId, { now, next }: Forecast): Told => ({ name: now.name, what: `${named(boss, now)}傷害多 ${now.percent}%。下一波${next.name}，換${named(boss, next)}` });

/** 首領名字右邊的一條：「日蝕 火 雷 威力↑ ▸ 下波 冰 暗」。按住才寫多幾 %。換波的同一刻閃一下換成新的。 */
export class SkyBar {
  readonly el = html(`<div class="sky-bar" role="img" hidden></div>`);
  private key = '';
  private tone = '';
  private now: Forecast | null = null;

  constructor(private readonly boss: BossId) {}

  /** 傳回有沒有換過內容。 */
  render(state: BattleState): boolean {
    const now = this.now = forecastOf(this.boss, state), key = JSON.stringify(now);
    if (key === this.key) return false;
    this.key = key;
    this.el.hidden = !now;
    if (!now) return true;
    const { now: sky, next } = now, card = (color: number, light = '') => `<i class="suit"><img src="${cardImage(this.boss, color)}" alt="">${light && `<img src="${picture(light)}" alt="">`}</i>`;
    this.el.dataset.sky = sky.tone;
    this.el.ariaLabel = `這一波${sky.name}，${named(this.boss, sky)}威力上升；下一波${next.name}，${named(this.boss, next)}威力上升`;
    this.el.innerHTML = `${skyIcon(sky)}<b class="name">${sky.name}</b>${sky.colors.map(color => card(color, sky.light)).join('')}<b>威力↑</b><i class="then"></i><b class="later">下波</b>${skyIcon(next)}${next.colors.map(color => card(color)).join('')}`;
    this.el.classList.remove('turn');
    if (this.tone && this.tone !== sky.tone) { void this.el.offsetWidth; this.el.classList.add('turn'); }
    this.tone = sky.tone;
    return true;
  }
  /** 開波時接著唸的一句。沒有天象是空的。 */
  announce(state: BattleState) { const sky = forecastOf(this.boss, state)?.now; return sky ? `。${sky.name}，${named(this.boss, sky)}威力上升` : ''; }
  told(): Told { return this.now ? skyTold(this.boss, this.now) : { name: '', what: '' }; }
}
