import type { Device } from '../shell/device';
import { html } from './dom';

/** 直拿時蓋上轉橫提示。轉回來時原本的畫面還在，直接接著玩。 */
export function watchOrientation(device: Device, blocked: (now: boolean) => void) {
  const unlock = device.apple ? '從右上角往下滑，關掉「直向鎖定」' : '從上方往下滑，打開「自動旋轉」';
  const gate = html(`<div id="rotate" role="alertdialog" aria-label="請把手機轉橫" hidden>
    <svg class="rotate-phone" viewBox="0 0 160 160" aria-hidden="true">
      <path class="rotate-arrow" d="M28 62A58 58 0 0 1 98 25M91 10 100 26 84 35"/>
      <g class="rotate-body"><rect x="49" y="26" width="62" height="108" rx="10"/><rect class="rotate-screen" x="56" y="37" width="48" height="84"/><circle cx="80" cy="128" r="3"/></g>
    </svg>
    <p class="rotate-title ol">請把手機轉橫</p>
    <p class="note">轉了沒反應？${unlock}</p>
  </div>`);
  document.body.append(gate);
  const portrait = matchMedia('(orientation: portrait)');
  const check = () => {
    // 電腦的窄視窗不擋，只有觸控裝置或手機寬度才需要轉。
    const now = portrait.matches && (device.touch || innerWidth < 600);
    if (gate.hidden !== now) return;
    gate.hidden = !now;
    blocked(now);
  };
  portrait.addEventListener('change', check);
  addEventListener('resize', check);
  check();
}
