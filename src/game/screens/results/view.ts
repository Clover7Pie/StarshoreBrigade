// 勝利和失敗的結算，疊在戰場上。左邊留給歡呼的小人，內容排在右邊，右下角是現在最該按的那一顆。
import { bosses } from '../../../hunt/roster';
import { audio } from '../../audio';
import { openCampaign, unsavedText } from '../../campaign/store';
import type { BattleSetup } from '../../core';
import { gotoAfterReload } from '../../shell/goto';
import type { Navigator } from '../../shell/navigator';
import { html, icon } from '../../ui/dom';
import { heldOpening } from '../trial/record';
import { requestTrial } from '../trial/request';
import '../trial/results-entry.css';
import { face, oreStyle } from './art';
import type { Defeat, Summary, Victory } from './data';
import { goAgain, goForge, goHome, playEvents, retryText, type Campaign, type Then } from './flow';
import './results.css';

export interface ResultsOptions {
  readonly nav: Navigator;
  readonly setup: BattleSetup;
  /** 「重試這波」：戰鬥送出 retry。畫面會自己收掉。 */
  retry(): void;
  /** 事件記在哪一份存檔。不寫就是本機的。 */
  readonly campaign?: Campaign;
  /** 素材圖用哪一張。 */
  readonly textures?: 'full' | 'small';
  /** 這一波已經倒下幾次，含這一次。殘血重試可能怎麼打都贏不了，第二次起改推「從頭再打」。 */
  readonly falls?: number;
  /** 練習：不發素材、不比紀錄、不接劇情，離開就回到原本的畫面。 */
  readonly practice?: boolean;
}

/** 全部出現要多久；點一下提早出現後，隔多久才收按鈕（毫秒）。 */
const whole = 1900, settle = 320;

/** 回到打這場之前的地方，換成試劍。 */
const goTrial: Then = nav => { if (nav.path.at(-1) === 'port') nav.open('trial'); else nav.backTo('trial'); };
/** 這一場記下了起手，而且底下有港口可以回。 */
const trialButton = (nav: Navigator, s: Summary, practice: boolean) => !practice && nav.path.includes('port') && heldOpening()?.boss === s.boss
  ? '<button class="plate results-trial" data-act="trial"><span class="plate-row">拿這一手試劍</span></button>' : '';

const stamp = '<em class="results-record">新紀錄！</em>';
const stat = (label: string, value: number, unit: string, record: boolean, step: number) =>
  `<div class="results-stat results-in" style="--d:${step}s">${record ? stamp : ''}<small>${label}</small><p><b>${value}</b>${unit}</p></div>`;

/** 進度沒寫進去：照實說。是別的分頁改過的話，重新整理就能接上。 */
const unsaved = ({ unsaved: why }: Summary, step: number) => `<p class="results-kept results-unsaved results-in" role="alert" style="--d:${step}s"><span class="ol">${unsavedText}</span>${why?.code === 'conflict'
  ? '<button class="plate" data-act="reload"><span class="plate-row">重新整理</span></button>' : ''}</p>`;

function victory(s: Summary & Victory, textures: 'full' | 'small', practice: boolean) {
  const boss = bosses[s.boss];
  const loot = [...s.ore ? [['ore', boss.ore, s.ore] as const] : [], ...s.core ? [['core', boss.core, s.core] as const] : []];
  return `
    <h1 class="results-shout ol">討伐成功！</h1>
    <p class="results-boss results-in" style="--d:.2s"><span class="ol">${boss.name}　${boss.place}</span>${s.records.first && !practice ? '<em class="results-record">首次討伐！</em>' : ''}</p>
    <div class="results-crew" aria-label="出戰隊伍">${s.team.map((hero, i) => `<span class="results-in" style="--d:${(.28 + i * .08).toFixed(2)}s">${face(hero)}</span>`).join('')}</div>
    <div class="results-stats ${s.records.peak || s.records.wave || s.records.flawless ? 'has-record' : ''}">
      ${stat('最高連數', s.peak, '連', s.records.peak, .6)}
      ${stat('打倒用了', s.wave, '波', s.records.wave, .7)}
      ${s.flawless ? `<div class="results-stat results-flawless results-in" style="--d:.8s">${s.records.flawless ? stamp : ''}${icon('shield')}<p><b>無傷</b></p></div>` : ''}
    </div>
    ${practice ? '<p class="results-kept results-in ol" style="--d:.95s">練習不會拿到素材</p>' : `<div class="results-loot" role="group" aria-label="戰利品">
      ${loot.map(([kind, name, count], i) => `<span class="results-item" style="--d:${(.95 + i * .2).toFixed(2)}s" role="img" aria-label="${name}，${count} 個"><i style="${oreStyle(s.boss, kind, textures)}"></i><span><b>${name}</b><strong>×${count}</strong></span></span>`).join('')}
    </div>${s.unsaved ? unsaved(s, 1.2) : ''}`}
    <div class="results-actions results-in" style="--d:1.45s">
      ${practice ? '<button class="go results-main" data-act="back" autofocus><b class="ol">完成</b></button>' : `${s.forge ? '<button class="plate" data-act="home"><span class="plate-row">回港口</span></button>' : ''}
      <button class="plate" data-act="again"><span class="plate-row">再打一次</span></button>
      ${s.forge ? '<button class="go results-main" data-act="forge" autofocus><b class="ol">去鍛造</b></button>' : '<button class="go results-main" data-act="home" autofocus><b class="ol">回港口</b></button>'}`}
    </div>`;
}

function defeat(s: Summary & Defeat, practice: boolean, falls: number) {
  const boss = bosses[s.boss], anew = !practice && falls > 1;
  const button = (act: string, text: string, main: boolean) => main ? `<button class="go results-main" data-act="${act}" autofocus><b class="ol">${text}</b></button>` : `<button class="plate" data-act="${act}"><span class="plate-row">${text}</span></button>`;
  return `
    <h1 class="results-shout ol">重整旗鼓！</h1>
    <p class="results-boss results-in" style="--d:.2s"><span class="ol">第 ${s.wave} 波　${boss.name}還剩 ${s.left} 血</span></p>
    <div class="results-crew" aria-label="出戰隊伍">${s.team.map((hero, i) => { const down = s.fallen.includes(hero);
      return `<span class="results-in ${down ? 'down' : ''}" style="--d:${(.28 + i * .08).toFixed(2)}s">${face(hero)}${down ? '<small class="ol">倒下</small>' : ''}</span>`; }).join('')}</div>
    <p class="note results-advice results-in" style="--d:.7s">${icon('hint')}<span>${s.advice}</span></p>
    ${s.unsaved ? unsaved(s, .9) : s.ore && !practice ? `<p class="results-kept results-in ol" style="--d:.9s">這場拿到的${boss.ore} ×${s.ore} 已經收好</p>` : ''}
    <div class="results-actions results-in" style="--d:1.1s">
      ${practice ? button('back', '離開', false) : button('home', '回港口', false)}
      ${practice ? '' : anew ? button('retry', '重試這波', false) : button('again', '從頭再打', false)}
      ${anew ? button('again', '從頭再打', true) : button('retry', '重試這波', true)}
    </div>`;
}

/**
 * 在戰場上蓋上結算。`host` 是戰鬥畫面的根元素；戰鬥的手牌和按鈕會由樣式藏起來，場上的小人照常看得到。
 * 傳回的 `dispose` 收掉畫面（離開畫面時外殼拆掉整個元素，不必另外呼叫）。
 */
export function showResults(host: HTMLElement, summary: Summary, options: ResultsOptions) {
  const { nav, setup, textures = 'full', practice = false, falls = 1 } = options;
  const el = html(`<div class="results ${summary.won ? 'win' : 'lose'}" role="dialog" aria-label="${summary.won ? '討伐成功' : '有人倒下了'}">
    <div class="results-side">${summary.won ? victory(summary, textures, practice) : defeat(summary, practice, falls)}</div>${trialButton(nav, summary, practice)}</div>`);
  let armed = false, left = false, timer = 0;
  const arm = () => { armed = true; el.dataset.armed = ''; };
  timer = window.setTimeout(arm, matchMedia('(prefers-reduced-motion: reduce)').matches ? settle : whole);
  const rush = () => {
    if (armed || el.classList.contains('rushed')) return;
    el.classList.add('rushed');
    clearTimeout(timer);
    timer = window.setTimeout(arm, settle);
  };
  const dispose = () => { clearTimeout(timer); el.remove(); };
  const leave = (then: Then) => {
    if (left) return;
    left = true;
    // 輸了沒有待播事件要接，但之前沒播完的照樣先播。
    el.querySelector('.results-error')?.remove();
    playEvents(nav, then, options.campaign).catch(cause => {
      console.warn('下一件事沒接上', cause);
      left = false;
      el.append(html(`<p class="note results-error" role="alert">${retryText}</p>`));
    });
  };
  el.addEventListener('pointerdown', rush);
  // 戰鬥中按住確認鍵沒放，不能一路按掉還沒看到的結算。
  el.addEventListener('keydown', event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault(); });
  // 按鈕出現完之前，點擊只用來讓東西全部出現。
  el.addEventListener('click', event => {
    if (!armed) { event.stopPropagation(); return rush(); }
    const act = (event.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!act) return;
    audio.play('button');
    if (act === 'reload') gotoAfterReload('port');
    else if (act === 'retry') { dispose(); options.retry(); }
    else if (act === 'back') { if (!left) { left = true; nav.back(); } }
    else if (act === 'trial') { requestTrial({ held: true }); leave(goTrial); }
    else leave(act === 'forge' && summary.won && summary.forge ? goForge(summary.forge) : act === 'again' ? goAgain(setup, !summary.won && (options.campaign ?? openCampaign()).save.scene === 'tutorial', options.campaign ?? openCampaign()) : goHome);
  }, { capture: true });
  host.append(el);
  el.querySelector<HTMLElement>('[autofocus]')!.focus({ preventScroll: true });
  return { el, dispose };
}
