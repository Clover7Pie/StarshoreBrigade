// 開設定的齒輪按鈕。任何畫面放一顆就好：`工具列.append(settingsButton(nav))`。
import { html, icon } from '../ui/dom';
import type { Navigator } from './navigator';

export function settingsButton(nav: Navigator): HTMLButtonElement {
  const button = html<HTMLButtonElement>(`<button class="plate plate-icon" data-act="settings" aria-label="設定">${icon('gear')}</button>`);
  button.onclick = () => nav.open('settings');
  return button;
}
