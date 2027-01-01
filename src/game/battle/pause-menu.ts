// 暫停選單的畫面。重試和離開各再確認一次。
import type { ScreenContext, ScreenView } from '../shell/types';
import { html, icon } from '../ui/dom';
import { muteButton } from '../ui/mute';
import { bookedPause } from './pause';
import './pause.css';

const confirms = {
  retry: { title: '重試這波？', text: '回到這一波開頭。\n這一波打出的傷害和扣掉的血都復原。', yes: '重試', no: '取消' },
  leave: { title: '離開戰鬥？', text: '拿到的素材會保留。\n這場討伐到此結束，下次從頭打起。', yes: '離開', no: '繼續戰鬥' },
} as const;

/** 連線時房主的說明：會影響到全隊。 */
const hostTexts = { retry: '全隊都回到這一波開頭。', leave: '房主會交給下一位玩家。\n之後可以從大廳回來接著打。' } as const;

export function openPauseMenu({ nav }: ScreenContext): ScreenView {
  const host = bookedPause(), online = host?.online ?? null;
  const el = html(`<div class="pause"><div class="pause-sheet">
    <h2 class="pause-title"><span class="ol">${online ? '選單' : '暫停'}</span></h2>
    <div class="pause-main">
      <p class="pause-where"></p>
      <button class="go pause-resume" data-do="resume" autofocus><b class="ol">繼續</b></button>
      <div class="pause-row">
        <button class="plate" data-do="retry"><span class="plate-row">${icon('back')}重試這波</span></button>
        <button class="plate" data-do="rules"><span class="plate-row">${icon('hint')}圖解規則</span></button>
        <button class="plate" data-do="settings"><span class="plate-row">${icon('gear')}設定</span></button>
      </div>
      <div class="pause-foot"><button class="plate sail pause-leave" data-do="leave"><span class="plate-row">${online ? '退出房間' : '離開戰鬥'}</span></button></div>
    </div>
    <div class="pause-confirm" hidden role="alertdialog" aria-labelledby="pause-ask" aria-describedby="pause-why">
      <h3 id="pause-ask"></h3><p id="pause-why"></p>
      <div class="pause-row"></div>
    </div></div></div>`);
  const find = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const mute = muteButton({ wide: true });
  find('.pause-foot').append(mute.el);
  const main = find('.pause-main'), confirm = find('.pause-confirm'), row = confirm.querySelector<HTMLElement>('.pause-row')!;
  find('.pause-where').textContent = host?.title ?? '';
  find<HTMLButtonElement>('[data-do=retry]').disabled = !host?.canRetry();
  find('[data-do=leave]').hidden = !host;
  if (online) { find('[data-do=retry]').hidden = !online.host; find('.pause-where').textContent += '　戰鬥還在進行'; }

  let asking: keyof typeof confirms | null = null;
  const back = () => {
    const from = asking;
    asking = null; confirm.hidden = true; main.hidden = false;
    if (from) find(`[data-do=${from}]`).focus({ preventScroll: true });
  };
  const ask = (kind: keyof typeof confirms) => {
    const { title, yes, no } = online && kind === 'leave' ? { title: '退出房間？', yes: '退出', no: '繼續戰鬥' } : confirms[kind], text = online ? online.host ? hostTexts[kind] : '席位會幫你留著。\n之後可以從大廳回來接著打。' : kind === 'leave' && host?.practice ? '練習到這裡結束。\n進度和素材都不受影響。' : confirms[kind].text;
    asking = kind; main.hidden = true; confirm.hidden = false;
    find('#pause-ask').textContent = title; find('#pause-why').textContent = text;
    // 橘色大按鈕給重試的「重試」和離開的「繼續戰鬥」：手快按到也不會虧。
    const act = kind === 'retry' ? `<button class="go" data-do="yes"><b class="ol">${yes}</b></button>` : `<button class="plate sail" data-do="yes"><span class="plate-row">${yes}</span></button>`;
    const stay = kind === 'retry' ? `<button class="plate" data-do="no"><span class="plate-row">${no}</span></button>` : `<button class="go" data-do="no"><b class="ol">${no}</b></button>`;
    row.innerHTML = kind === 'retry' ? stay + act : act + stay;
    row.querySelector<HTMLElement>('.go')!.focus({ preventScroll: true });
  };

  el.addEventListener('click', event => {
    const what = (event.target as Element).closest<HTMLButtonElement>('[data-do]')?.dataset.do;
    if (what === 'resume') nav.back();
    else if (what === 'settings' || what === 'rules') nav.open(what);
    else if (what === 'retry' || what === 'leave') ask(what);
    else if (what === 'no') { if (asking === 'leave') nav.back(); else back(); }
    else if (what === 'yes' && asking) { if (asking === 'retry') host?.retry(); else host?.leave(); }
  });
  // 確認中按 Esc 只退回選單，不整個關掉。
  el.addEventListener('keydown', event => { if (event.key === 'Escape' && asking) { event.stopPropagation(); back(); } });
  return { el, dispose: mute.dispose };
}
