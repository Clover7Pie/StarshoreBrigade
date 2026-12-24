// 自動降畫質時告訴玩家，並可以改回。不擋操作，同一場最多一次，過一會自己收起來。
import type { Level } from '../stage/quality';
import { html, icon } from '../ui/dom';
import type { Settings } from './settings';
import './downgrade.css';

export const noticeMs = 9000;

interface Parts {
  readonly stage: { onDowngrade(listener: (level: Level) => void): () => void };
  readonly settings: { set(change: Partial<Settings>): unknown; on(listener: (now: Settings) => void): () => void };
  show(restore: () => void): () => void;
}

/** 什麼時候顯示、什麼時候收起。回傳的 `nextScene` 在換場景時呼叫。 */
export function watchDowngrade({ stage, settings, show }: Parts) {
  let told = false, hide: (() => void) | null = null;
  const close = () => { hide?.(); hide = null; };
  stage.onDowngrade(() => {
    if (told) return;
    told = true;
    hide = show(() => { close(); settings.set({ quality: 'high' }); });
  });
  // 玩家自己改了畫質，提示就沒有用了。
  settings.on(now => { if (now.quality !== 'auto') close(); });
  return { nextScene() { told = false; close(); } };
}

/** 提示本身。放在介面最上層。 */
export function slowNotice(ui: HTMLElement) {
  return (restore: () => void) => {
    const el = html(`<div class="slow-note">
      <p role="status" class="note">已自動調低畫質</p>
      <button class="plate" data-do="restore"><span class="plate-row">改回高畫質</span></button>
      <button class="plate plate-icon" data-do="close" aria-label="知道了">${icon('close')}</button>
    </div>`);
    let timer = 0;
    const remove = () => { clearTimeout(timer); el.remove(); };
    el.querySelector<HTMLElement>('[data-do=restore]')!.onclick = restore;
    el.querySelector<HTMLElement>('[data-do=close]')!.onclick = remove;
    timer = window.setTimeout(remove, noticeMs);
    ui.append(el);
    return remove;
  };
}
