// 連線的結算：和單人同一套樣式，按鈕換成房主帶大家重試或回房間，其他人等房主。
import type { BattleSetup } from '../core';
import { bosses } from '../battle/facts';
import { unsavedText } from '../campaign/store';
import { face, oreStyle } from '../screens/results/art';
import type { Summary } from '../screens/results/data';
import '../screens/results/results.css';
import { html, icon } from '../ui/dom';
import type { Crew } from './crew';

export interface CrewResults {
  readonly crew: Crew;
  readonly setup: BattleSetup;
  readonly host: boolean;
  /** 收穫有沒有真的寫進存檔。 */
  readonly stored: boolean;
  readonly textures: 'full' | 'small';
  /** 房主：全隊回到這一波開頭。 */
  retry(): void;
  /** 房主：帶大家回房間。 */
  finish(): void;
}

/** 剛蓋上時多久不收按鈕（毫秒），擋住戰鬥中的連點。 */
const settle = 320;

export function showCrewResults(host: HTMLElement, summary: Summary, { crew, setup, host: leading, stored, textures, retry, finish }: CrewResults) {
  const { won, boss } = summary, about = bosses[boss], core = won ? summary.core : 0;
  const stat = (label: string, value: number, unit: string) => `<div class="results-stat"><small>${label}</small><p><b>${value}</b>${unit}</p></div>`;
  const item = (kind: 'ore' | 'core', name: string, count: number) => count ? `<span class="results-item" role="img" aria-label="${name}，${count} 個"><i style="${oreStyle(boss, kind, textures)}"></i><span><b>${name}</b><strong>×${count}</strong></span></span>` : '';
  // 單人的建議會叫人點頭像幫忙斬，連線時只能請隊友斬自己的牌。
  const advice = won ? '' : summary.advice.includes('頭像') ? '援護斬還沒用，沒守住的人可以請隊友斬一張。' : summary.advice;
  const el = html(`<div class="results crew-results ${won ? 'win' : 'lose'}" role="dialog" aria-label="${won ? '討伐成功' : '有人倒下了'}"><div class="results-side">
    <h1 class="results-shout ol">${won ? '討伐成功！' : '重整旗鼓！'}</h1>
    <p class="results-boss"><span class="ol">${won ? `${about.name}　${about.place}` : `第 ${summary.wave} 波　${about.name}還剩 ${summary.left} 血`}</span></p>
    <div class="results-crew" aria-label="出戰隊伍">${setup.seats.map(({ hero }) => `<span>${face(hero)}<small class="ol"></small></span>`).join('')}</div>
    ${won ? `<div class="results-stats">${stat('最高連數', summary.peak, '連')}${stat('打倒用了', summary.wave, '波')}${summary.flawless ? `<div class="results-stat results-flawless">${icon('shield')}<p><b>無傷</b></p></div>` : ''}</div>`
      : `<p class="note results-advice">${icon('hint')}<span>${advice}</span></p>`}
    ${summary.ore || core ? `<div class="results-loot" role="group" aria-label="戰利品">${item('ore', about.ore, summary.ore)}${item('core', about.core, core)}</div>` : ''}
    ${stored ? '' : `<p class="results-kept ol" role="alert">${unsavedText}</p>`}
    <div class="results-actions">${!leading ? '<button class="go results-main" disabled><b class="ol">等待房主</b></button>'
      : won ? '<button class="go results-main" data-act="finish" autofocus><b class="ol">回房間</b></button>'
      : '<button class="plate" data-act="finish"><span class="plate-row">回房間</span></button><button class="go results-main" data-act="retry" autofocus><b class="ol">重試這波</b></button>'}</div></div></div>`);
  el.querySelectorAll('.results-crew small').forEach((label, seat) => { label.textContent = crew.name(seat); });
  el.classList.add('fresh');
  const ready = setTimeout(() => el.classList.remove('fresh'), settle);
  el.addEventListener('click', event => {
    const act = (event.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'retry') retry(); else finish();
  });
  host.append(el);
  el.querySelector<HTMLElement>('[autofocus]')?.focus({ preventScroll: true });
  return { el, dispose: () => { clearTimeout(ready); el.remove(); } };
}
