// 存檔出了問題時，在標題或港口用一張牌說清楚：發生什麼事、進度還在不在、可以做什麼。每種問題一次遊戲只說一次。
import { onSaveTrouble, type SaveIssue, saveTroubles } from '../campaign/store';
import { gotoAfterReload } from '../shell/goto';
import type { Navigator } from '../shell/navigator';
import { html } from './dom';
import './save-trouble.css';

type Code = SaveIssue['code'];
type Act = 'transfer' | 'reload';
const actText: Readonly<Record<Act, string>> = { transfer: '去進度轉移', reload: '重新整理' };
const findFile = '匯出過檔案的話，到「進度轉移」匯入就能接回來。', findRest = '少了東西的話，到「進度轉移」匯入以前匯出的檔案。';

/** 標題、可以怎麼辦和按鈕。由重到輕排：同時遇到好幾種時，照最重的那一種下標題。 */
const advice: readonly { readonly code: Code; readonly title: string; readonly hint: string; readonly act?: Act }[] = [
  { code: 'conflict', title: '另一個分頁改過進度', hint: '只留一個分頁玩，就不會再這樣。', act: 'reload' },
  { code: 'newer', title: '遊戲要更新了', hint: '關掉其他分頁，再重新整理一次。', act: 'reload' },
  { code: 'unreadable', title: '進度存不起來', hint: '到瀏覽器的設定，允許這個網站儲存資料，再重新整理。無痕視窗也可能這樣。', act: 'reload' },
  { code: 'unwritable', title: '進度存不起來', hint: '可能是裝置的空間不夠。清出一些空間再接著玩。' },
  { code: 'damaged', title: '進度壞掉了', hint: findFile, act: 'transfer' },
  { code: 'legacyDamaged', title: '舊版的進度壞掉了', hint: findFile, act: 'transfer' },
  { code: 'restored', title: '進度接回來了', hint: findRest, act: 'transfer' },
  { code: 'repaired', title: '進度修好了一部分', hint: findRest, act: 'transfer' },
  { code: 'legacyRepaired', title: '進度修好了一部分', hint: findRest, act: 'transfer' },
];

/** 把遇到的狀況收成一張牌的內容。有救回來時，只講救回來的結果，不先說壞掉嚇人。 */
export function troubleCard(issues: readonly SaveIssue[]) {
  const back = issues.some(({ code }) => code === 'restored');
  const found = advice.filter(({ code }) => issues.some(issue => issue.code === code));
  const main = found.find(({ code }) => !back || code !== 'damaged');
  if (!main) return null;
  return { title: main.title, lines: issues.filter(({ code }) => !back || code !== 'damaged').map(({ message }) => message), hint: main.hint, act: main.act ?? null, actText: main.act ? actText[main.act] : '' };
}

/** 玩家按掉的才算說過；還沒看就換畫面的，下次到標題或港口再說。 */
const told = new Set<Code>();
let watched: Navigator | null = null, shut: (() => void) | null = null;

/** 正在打或正在看時不插嘴：戰鬥的結算自己會說，其他等回到港口。 */
const busy = ['battle', 'story', 'room'];

/** 從標題開始看著。標題和港口是說的地方；分頁互相蓋掉的當下就說，不然會一直白做。 */
export function watchSaveTrouble(nav: Navigator) {
  if (watched === nav) return;
  watched = nav;
  const page = document.documentElement;
  const calm = () => page.dataset.screen === 'title' || page.dataset.screen === 'port';
  const due = (codes?: readonly Code[]) => saveTroubles().filter(({ code }) => !told.has(code) && (!codes || codes.includes(code)));
  let timer = 0;
  // 剛走到就要再去別處的（重新整理後回港口、先回港口再進工坊），等停下來才說。
  const later = () => { clearTimeout(timer); timer = window.setTimeout(() => { if (calm()) show(nav, due()); }, 60); };
  new MutationObserver(later).observe(page, { attributes: true, attributeFilter: ['data-screen'] });
  onSaveTrouble(code => {
    if (calm()) later();
    else if (code === 'conflict' && !busy.some(id => nav.path.includes(id))) setTimeout(() => show(nav, due(['conflict'])));
  });
  nav.onChange(() => shut?.());
  later();
}

function show(nav: Navigator, issues: readonly SaveIssue[]) {
  const card = shut ? null : troubleCard(issues);
  if (!card) return;
  const box = html(`<div class="trouble" role="alertdialog" aria-modal="true" aria-labelledby="trouble-title" aria-describedby="trouble-text"><div class="trouble-sheet">
    <h2 class="ol" id="trouble-title">${card.title}</h2>
    <div id="trouble-text">${card.lines.map(line => `<p>${line}</p>`).join('')}<p class="trouble-hint">${card.hint}</p></div>
    <div class="trouble-acts"></div></div></div>`);
  const before = document.activeElement as HTMLElement | null, below = [...document.querySelectorAll<HTMLElement>('#ui > .screen:not([inert])')];
  const close = () => {
    shut = null;
    box.remove();
    removeEventListener('keydown', keys, { capture: true });
    // 正在離開的畫面由外殼管，不要又放開。
    for (const screen of below) if (screen.dataset.state === 'shown') screen.inert = false;
  };
  const answered = () => { for (const { code } of issues) told.add(code); close(); if (before?.isConnected) before.focus({ preventScroll: true }); };
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); answered(); } };
  const ok = html<HTMLButtonElement>('<button class="go"><b class="ol">知道了</b></button>');
  ok.onclick = answered;
  // 要重新整理的事，重新整理才是主要按鈕。
  const reload = card.act === 'reload', acts = box.querySelector('.trouble-acts')!;
  if (card.act) {
    const other = html<HTMLButtonElement>(reload ? `<button class="go"><b class="ol">${card.actText}</b></button>` : `<button class="plate"><span class="plate-row">${card.actText}</span></button>`);
    other.onclick = () => { answered(); if (!reload) nav.open('transfer'); else if (nav.path.includes('port')) gotoAfterReload('port'); else location.reload(); };
    if (reload) { ok.className = 'plate'; ok.innerHTML = '<span class="plate-row">先不用</span>'; acts.append(ok, other); } else acts.append(other, ok);
  } else acts.append(ok);
  for (const screen of below) screen.inert = true;
  addEventListener('keydown', keys, { capture: true });
  shut = close;
  document.querySelector('#ui')!.append(box);
  acts.querySelector<HTMLElement>('.go')!.focus({ preventScroll: true });
}
