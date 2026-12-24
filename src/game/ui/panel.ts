import type { Navigator } from '../shell/navigator';
import { html, icon } from './dom';

/** 疊在畫面上的帆布面板：標題、內容、關閉。點旁邊、返回手勢和 Esc 也會關。 */
export function panel(nav: Navigator, title: string, body: string | HTMLElement): HTMLElement {
  const root = html(`<div class="sheet-back"><div class="sheet">
    <h2 class="sheet-title plate"><span>${title}</span></h2>
    <button class="sheet-close plate" aria-label="關閉" autofocus>${icon('close')}</button>
    <div class="sheet-body"></div>
  </div></div>`);
  root.querySelector('.sheet-body')!.append(typeof body === 'string' ? html(`<div>${body}</div>`) : body);
  root.addEventListener('click', event => {
    if (event.target === root || (event.target as Element).closest('.sheet-close')) nav.back();
  });
  return root;
}
