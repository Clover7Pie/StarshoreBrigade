import { html, icon } from '../../../ui/dom';
import type { ScreenDef } from '../../types';

// 還沒有建築的港口。票 23（港口）新增 src/game/port/screen.ts 後，這一份會自動讓位。
export default {
  id: 'port', name: '星岸港', kind: 'scene', placeholder: true,
  view: { set: 'harbor', shot: 'port' },
  open({ nav }) {
    const el = html(`<div class="port-empty">
      <h1 class="plate"><span>星岸港</span></h1>
      <div class="port-tools">
        <button class="plate plate-icon" data-act="back" aria-label="回標題">${icon('back')}</button>
        <button class="plate plate-icon" data-act="settings" aria-label="設定">${icon('gear')}</button>
      </div>
    </div>`);
    el.querySelector<HTMLElement>('[data-act=back]')!.onclick = () => nav.back();
    el.querySelector<HTMLElement>('[data-act=settings]')!.onclick = () => nav.open('settings');
    return { el };
  },
} satisfies ScreenDef;
