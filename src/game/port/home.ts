// 一鍵回港口。每個畫面都用這裡的按鈕，位置、樣子和行為才會一致。
import type { Navigator } from '../shell/navigator';
import { html } from '../ui/dom';
import './home.css';

/** 不管疊了幾層，一次回到港口。港口不在下面時（例如從標題直接打開）就換成港口。 */
export const goHome = (nav: Navigator) => nav.backTo('port');

export const homeIcon = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M32 5 60 30H52V58H12V30H4Z"/><path fill="var(--cut,#0005)" d="M32 26A5 5 0 0 1 34.500 35.300V38H40V42.500H34.500V49C38.500 48.500 41.500 46.500 43 43L46 48C43 53 37.500 55 32 55 26.500 55 21 53 18 48L21 43C22.500 46.500 25.500 48.500 29.500 49V42.500H24V38H29.500V35.300A5 5 0 0 1 32 26Z"/></svg>';

/**
 * 「回港口」按鈕，放在自己畫面的右上角：
 *
 *     el.append(homeButton(nav));
 *
 * `wide` 是帶文字的寬版，結算這類要玩家明確選擇的地方用。
 */
export function homeButton(nav: Navigator, { wide = false }: { readonly wide?: boolean } = {}): HTMLButtonElement {
  const button = html<HTMLButtonElement>(wide
    ? `<button class="plate home-button wide"><span class="plate-row">${homeIcon}回港口</span></button>`
    : `<button class="plate plate-icon home-button" aria-label="回港口">${homeIcon}</button>`);
  button.onclick = () => goHome(nav);
  return button;
}
