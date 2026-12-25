// 疊在畫面上的小牌子：新版提示、備份提醒、不能出發的說明。
import { openCampaign } from '../campaign/store';
import type { Navigator } from '../shell/navigator';
import { html } from '../ui/dom';
import { applyUpdate, onOffline, snapshot } from './client';
import { backupDue, beatenCount, disk, standalone, writeBackup } from './install';
import './offline.css';

const reasons = {
  boss: ['還沒下載完', '這隻首領需要的資料還沒下載好。連上網路再出發，下載完就能離線玩。'],
  online: ['現在沒有網路', '連線共鬥要和朋友連線，請連上網路再試。單機討伐不受影響。'],
} as const;
export type Reason = keyof typeof reasons;

/** 說明為什麼現在不能去。按「知道了」、Esc 或換畫面就收掉。 */
let dismiss = () => {};
export function explain(nav: Navigator, reason: Reason) {
  // 上一張還開著就照正常方式收掉，監聽和計時器才不會留著。
  dismiss();
  const [title, text] = reasons[reason];
  const box = html(`<div class="off-why" role="alertdialog" aria-modal="true" aria-label="${title}"><div class="off-why-sheet">
    <h2>${title}</h2><p>${text}</p><button class="go"><b class="ol">知道了</b></button></div></div>`);
  let off = () => {};
  const close = () => { clearTimeout(timer); box.remove(); off(); removeEventListener('keydown', keys, { capture: true }); };
  dismiss = close;
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close(); } };
  // 被擋下來時導覽可能還在退回上一層，等它退完再開始看換畫面。
  const timer = setTimeout(() => { off = nav.onChange(close); }, 600);
  addEventListener('keydown', keys, { capture: true });
  box.querySelector('button')!.onclick = close;
  document.querySelector('#ui')!.append(box);
  box.querySelector('button')!.focus({ preventScroll: true });
}

/** 新版提示和備份提醒只出現在標題或港口，戰鬥、對話、鍛造和打開面板時都收著。 */
export function watchNotices(nav: Navigator, apple: boolean) {
  const bar = html('<div class="off-notices"></div>');
  document.querySelector('#ui')!.append(bar);
  let later = false, reminding = false;
  const update = html(`<div class="note off-note off-update" role="status"><p><b>有新版本</b></p>
    <div><button class="plate" data-do="later"><span>晚點</span></button><button class="go" data-do="apply"><b class="ol">更新</b></button></div></div>`);
  const backup = html(`<div class="note off-note off-backup" role="status"><p><b>打贏新首領了，備份一下進度？</b><br>瀏覽器版太久沒開，進度可能被清掉。</p>
    <div><button class="plate" data-do="never"><span>不再提醒</span></button><button class="plate" data-do="close"><span>這次不用</span></button><button class="go" data-do="export"><b class="ol">去備份</b></button></div></div>`);
  update.querySelector<HTMLElement>('[data-do=apply]')!.onclick = () => { update.inert = true; applyUpdate(); };
  update.querySelector<HTMLElement>('[data-do=later]')!.onclick = () => { later = true; paint(); };
  const answered = (change: { off?: boolean }) => { reminding = false; writeBackup(disk(), { ...change, count: beatenCount(openCampaign().save) }); paint(); };
  backup.querySelector<HTMLElement>('[data-do=never]')!.onclick = () => answered({ off: true });
  backup.querySelector<HTMLElement>('[data-do=close]')!.onclick = () => answered({});
  backup.querySelector<HTMLElement>('[data-do=export]')!.onclick = () => { answered({}); nav.open('transfer'); };

  function paint() {
    const top = nav.path.at(-1), home = top === 'title' || top === 'port';
    if (top === 'port' && !reminding) reminding = backupDue(apple, standalone(), openCampaign().save, disk());
    const wanted = home ? [snapshot().update && !later ? update : null, top === 'port' && reminding ? backup : null] : [];
    // 沒變就不重放，鍵盤焦點才不會掉。
    const now = wanted.filter((item): item is HTMLElement => !!item);
    if (now.length !== bar.children.length || now.some((item, i) => bar.children[i] !== item)) bar.replaceChildren(...now);
  }
  nav.onChange(paint);
  onOffline(paint);
  paint();
}
