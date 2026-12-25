// 上次討伐打到一半就中斷（關掉頁面、被系統關掉、按上一頁離開）：走進港口時問要不要接著打。
import { bosses } from '../../hunt/roster';
import { dropHunt, pickUp } from '../battle/keeper';
import { requestBattle } from '../battle/request';
import { openCampaign } from '../campaign/store';
import { replayWanted, tried } from '../screens/results/flow';
import { html, icon } from '../ui/dom';
import './interrupted.css';

export interface InterruptedHost {
  /** 港口的根元素。 */
  readonly root: HTMLElement;
  /** 首領小圖的網址，沒有是 null。 */
  picture(boss: keyof typeof bosses): string | null;
  /** 出發。呼叫時詢問已經收掉。 */
  depart(): void;
  /** 詢問打開（true）和收掉（false）時，讓港口擋住底下的按鈕。 */
  block(on: boolean): void;
}

export function interruptedPrompt({ root, picture, depart, block }: InterruptedHost) {
  let box: HTMLElement | null = null;
  const close = () => { if (!box) return; box.remove(); box = null; removeEventListener('keydown', keys, { capture: true }); block(false); };
  /** Tab 只在這張牌上走；Esc 是「先不決定」，下次走進港口再問。 */
  const keys = (event: KeyboardEvent) => {
    if (root.closest('[inert]')) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); return close(); }
    if (event.key !== 'Tab') return;
    const all = [...box!.querySelectorAll('button')], at = all.indexOf(document.activeElement as HTMLButtonElement);
    event.preventDefault();
    all[(at + (event.shiftKey ? all.length - 1 : 1)) % all.length]!.focus();
  };
  const show = (content: string, label: string) => {
    close();
    box = html(`<div class="port-resume" role="dialog" aria-modal="true" aria-label="${label}"><div class="port-resume-sheet">${content}</div></div>`);
    root.append(box);
    block(true);
    addEventListener('keydown', keys, { capture: true });
    box.querySelector<HTMLElement>('[data-main]')!.focus({ preventScroll: true });
  };

  return {
    close,
    /** 有中斷的討伐就問。劇情還等著自動接播時先讓它播，播完回到港口再問。 */
    ask: function ask() {
      if (box) return;
      const { save } = openCampaign(), left = save.interrupted;
      if (!left || replayWanted() && save.pending.some(id => !tried.has(id))) return;
      const boss = bosses[left.trip.boss], image = picture(left.trip.boss);
      show(`<h2 class="ol">討伐還沒結束</h2>
        ${image ? `<img src="${image}" alt="" draggable="false">` : ''}
        <p class="port-resume-line">上次的討伐打到第 <b>${left.wave}</b> 波</p><p class="port-resume-boss">${boss.name}　${boss.place}</p>
        <button class="go" data-main><b class="ol">繼續討伐</b></button>
        <button class="plate sail" data-drop><span class="plate-row">不打了</span></button>`, `上次的討伐打到第 ${left.wave} 波`);
      box!.querySelector<HTMLElement>('[data-drop]')!.onclick = () => { dropHunt(openCampaign(), left.trip); close(); };
      box!.querySelector<HTMLElement>('[data-main]')!.onclick = () => {
        const campaign = openCampaign(), now = campaign.save.interrupted, found = pickUp(campaign.save);
        // 問的時候別的分頁已經打完，或換了一場：照現在的紀錄重問。
        if (now?.trip.id !== left.trip.id || !found) { close(); return ask(); }
        if (found === 'broken') {
          dropHunt(campaign, left.trip);
          show(`<h2 class="ol">接不回去了</h2><p class="port-resume-line">${icon('hint')}上次的紀錄讀不出來</p>
            <p class="port-resume-boss">拿到的素材都還在，從頭再出發一次吧。</p><button class="go" data-main><b class="ol">知道了</b></button>`, '上次的討伐紀錄讀不出來');
          box!.querySelector<HTMLElement>('[data-main]')!.onclick = close;
          return;
        }
        requestBattle(found);
        close();
        depart();
      };
    },
  };
}
