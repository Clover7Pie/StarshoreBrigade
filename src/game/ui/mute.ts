// 一鍵靜音的喇叭鈕。標題、港口和暫停選單共用，和設定裡的「全部靜音」是同一個狀態。
import { audio } from '../audio';
import { html, icon } from './dom';

/** `wide` 是帶文字的寬版，放在選單裡。離開畫面時要呼叫 `dispose`。 */
export function muteButton({ wide = false }: { readonly wide?: boolean } = {}) {
  const el = html<HTMLButtonElement>(`<button class="plate ${wide ? '' : 'plate-icon '}mute-button"></button>`);
  const paint = () => {
    const { muted } = audio.settings, mark = icon(muted ? 'mute' : 'sound');
    el.classList.toggle('on', muted);
    el.innerHTML = wide ? `<span class="plate-row">${mark}${muted ? '靜音中' : '關掉聲音'}</span>` : mark;
    if (!wide) el.setAttribute('aria-label', muted ? '靜音中，按一下打開聲音' : '關掉聲音');
  };
  el.onclick = () => audio.toggleMute();
  const dispose = audio.onChange(paint);
  paint();
  return { el, dispose };
}
