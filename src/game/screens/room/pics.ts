// 房間畫面用的小圖：劍、被動的核心、首領、衣服半身圖。畫法和編成、地圖相同。
import type { Hero } from '../../../hunt/heroes';
import type { BossId } from '../../../hunt/roster';
import { beast, kindIcon, kinds } from '../../battle/facts';
import { defaultCostume } from '../../campaign/save';
import type { PortraitLayout } from '../../portrait/types';
import { dressed } from '../../portrait/worn';
import { assets, assetUrl } from '../../shell/catalog';
import { icon } from '../../ui/dom';

const text = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, content = '') => Object.assign(document.createElement(tag), { className, textContent: content });
/** 一個只有文字的元素。玩家打的字都走這裡，不會變成網頁的一部分。 */
export { text };

export const shirt = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M22 6C25 14 39 14 42 6L60 16 53 32 46 29V58H18V29L11 32 4 16Z"/><path fill="none" stroke="var(--cut,#0005)" stroke-width="4" d="M32 18V54"/></svg>';
export const person = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="19" r="14" fill="currentColor"/><path fill="currentColor" d="M6 60C6 44 16 36 32 36S58 44 58 60Z"/></svg>';
export const tag = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M4 14H60V50H4Z"/><circle cx="18" cy="29" r="6" fill="var(--cut,#0007)"/><path d="M9 44C9 34 27 34 27 44M34 25H52M34 36H48" fill="none" stroke="var(--cut,#0007)" stroke-width="5"/></svg>';
export const eye = (shut: boolean) => `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M2 32C14 10 50 10 62 32 50 54 14 54 2 32Z"/><circle cx="32" cy="32" r="9" fill="var(--cut,#0009)"/>${shut ? '<path d="M10 56 54 8" stroke="currentColor" stroke-width="7"/>' : ''}</svg>`;

export const bladeIcon = (id: string) => assetUrl(assets.get('swords/' + id) ?? assets.get('swords/basic')!, 'icon');
export const medal = (element: number) => { const kind = kinds[element]!; return `<i class="fm-element" style="--m:var(--${kind});--m-lo:var(--${kind}-lo)">${icon(kindIcon[kind])}</i>`; };
/** 被動用那隻首領的核心當圖示，和工坊同一張拼圖。 */
const cores: readonly BossId[] = ['crab', 'dragon', 'lava', 'frost', 'forest', 'thunder', 'sand', 'silk', 'stone', 'eclipse'];
export const core = (id: BossId) => { const i = cores.indexOf(id); return `<i class="fm-core" style="background-position:${i % 5 * 25}% ${((Math.floor(i / 5) + 2) * 100 / 3).toFixed(2)}%"></i>`; };
export function foe(boss: BossId): string {
  const image = assets.get('scenes/harbor-foe-' + boss);
  return image ? `<img src="${assetUrl(image, 'full')}" alt="" draggable="false">` : beast(boss, 0);
}

const layouts = import.meta.glob<PortraitLayout>('../../../assets/portraits/*/layout.json', { eager: true, import: 'default' });
/** 衣服卡上的半身圖：從大立繪的拼圖裁出頭到腰。 */
export function bust(hero: Hero, costume: string): string {
  const id = dressed('portraits', hero, costume), layout = layouts[`../../../assets/portraits/${id}/layout.json`], entry = assets.get('portraits/' + id);
  if (!layout || !entry || costume !== defaultCostume && id === hero) return '';
  const { body: { box: [bx, by], at: [ax, ay] }, face: { box: [fx, , fw] }, sheet: [wide, tall] } = layout, w = 760, h = 900, left = fx + fw / 2 - w / 2 - bx + ax - 40, top = Math.max(0, -by) + ay;
  return `background-image:url('${assetUrl(entry, 'small')}');background-size:${(wide / w * 100).toFixed(2)}% ${(tall / h * 100).toFixed(2)}%;background-position:${(left / (wide - w) * 100).toFixed(2)}% ${(top / (tall - h) * 100).toFixed(2)}%`;
}

/** 打字時按鍵不傳到外面的快捷鍵；Esc 先離開輸入框，不會跳去退出房間。 */
export function quiet(root: HTMLElement) {
  for (const type of ['keydown', 'keyup', 'keypress'] as const) root.addEventListener(type, event => {
    if (!(event.target instanceof HTMLInputElement)) return;
    event.stopPropagation();
    if (type === 'keydown' && event.key === 'Escape') event.target.blur();
  });
}
