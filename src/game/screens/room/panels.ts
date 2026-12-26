// 疊在大廳和房間上的三塊帆布：建房、選首領、退出前的確認。返回手勢、Esc 和點旁邊都會關掉。
import { bosses } from '../../../hunt/roster';
import { limitInput } from '../../../online/typing';
import { clampName } from '../../../online/identity';
import { isOpen, road, roadOrder } from '../../campaign/road';
import { openCampaign } from '../../campaign/store';
import { theClub } from '../../online/club';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { panel } from '../../ui/panel';
import { lockText } from '../map/data';
import { foe, quiet } from './pics';

export function openCreate({ nav }: ScreenContext): ScreenView {
  const club = theClub(), body = html(`<form class="rm-form" aria-label="建立房間">
    <label><span>房名</span><input name="roomName" autocomplete="off" autofocus></label>
    <div class="rm-pick" role="radiogroup" aria-label="人數上限"><span>人數上限</span>${[2, 3, 4].map(n => `<label><input type="radio" name="capacity" value="${n}"${n === 4 ? ' checked' : ''}><b>${n} 人</b></label>`).join('')}</div>
    <label><span>密碼</span><input name="roomPassword" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="4 位英數字，留空就是公開房"></label>
    <p class="rm-wrong" role="alert" hidden></p>
    <button class="go" type="submit"><b class="ol">開房</b></button></form>`) as HTMLFormElement;
  const name = body.querySelector<HTMLInputElement>('[name=roomName]')!, wrong = body.querySelector<HTMLElement>('.rm-wrong')!, go = body.querySelector<HTMLButtonElement>('.go')!;
  name.placeholder = club.mine.name + '的房間';
  limitInput(name, words => clampName(words, 32));
  body.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(body), problem = club.create({ name: String(data.get('roomName')), capacity: Number(data.get('capacity')), password: String(data.get('roomPassword')).trim() });
    wrong.textContent = problem; wrong.hidden = !problem;
    if (problem) return;
    go.disabled = true; go.querySelector('b')!.textContent = '正在開房…';
  };
  const el = panel(nav, '建立房間', body);
  el.classList.add('rm-sheet');
  quiet(body);
  return { el };
}

export function openFoe({ nav }: ScreenContext): ScreenView {
  const club = theClub(), body = html(`<div class="rm-foes" role="group" aria-label="討伐委託">${roadOrder.map(id => `<button data-boss="${id}"><span class="rm-beast">${foe(id)}</span><b>${bosses[id].short}</b><small></small></button>`).join('')}</div>`), { save } = openCampaign();
  const draw = () => {
    if (!club.current) return;
    for (const button of body.querySelectorAll<HTMLButtonElement>('button')) {
      const id = button.dataset.boss as typeof roadOrder[number], lacking = club.lacking(id), note = button.querySelector('small')!, alone = club.current.room.members.length === 1;
      button.setAttribute('aria-pressed', String(id === club.current.room.target));
      // 還沒解鎖的說出是誰，才知道要陪誰去打。
      button.setAttribute('aria-disabled', String(!!lacking.length));
      note.textContent = !lacking.length ? `第 ${road[id].chapter} 章` : alone && !isOpen(save, id) ? lockText(save, id) : lacking.join('、') + '還沒解鎖';
    }
  };
  body.onclick = event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.getAttribute('aria-disabled') === 'true') return;
    club.choose(button.dataset.boss as typeof roadOrder[number]);
    nav.back();
  };
  for (const button of body.querySelectorAll('button')) button.insertAdjacentHTML('beforeend', `<i class="rm-shut">${icon('lock')}</i>`);
  const off = club.on(draw), el = panel(nav, '要打哪一隻？', body);
  el.classList.add('rm-sheet', 'wide');
  draw();
  return { el, dispose: off };
}

export function openQuit({ nav }: ScreenContext): ScreenView {
  const club = theClub(), dissolves = club.hosting && (club.current?.room.members.length ?? 1) > 1;
  const body = html(`<div class="rm-quit"><p>${dissolves ? '你是房主，退出後這間房會解散，大家都會回到大廳。' : '退出後位子會讓出來，想回來要重新加入。'}</p><div><button class="plate sail" data-do="yes"><span class="plate-row">退出</span></button><button class="go" data-do="no" autofocus><b class="ol">留下</b></button></div></div>`);
  body.onclick = event => { const what = (event.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do; if (what === 'yes') club.leaveRoom(); else if (what === 'no') nav.back(); };
  const el = panel(nav, '退出房間？', body);
  el.classList.add('rm-sheet');
  return { el };
}
