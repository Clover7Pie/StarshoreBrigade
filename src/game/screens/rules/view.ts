// 圖解規則：左邊目錄，右邊一段會動的示意加一兩句話。首領那幾頁的招式和弱點取自首領資料。
import { huntAccess } from '../../../hunt/records';
import { heroes, type Hero } from '../../../hunt/heroes';
import { maxCharge } from '../../../hunt/balance';
import { bosses, type BossId, elements } from '../../../hunt/roster';
import { commissions } from '../../../hunt/commissions';
import { requestedBattle } from '../../battle/request';
import { kindIcon, kinds } from '../../battle/facts';
import { skillText } from '../../battle/skills';
import { roadOrder } from '../../campaign/road';
import { openCampaign } from '../../campaign/store';
import { assets, assetUrl } from '../../shell/catalog';
import { settings } from '../../shell/settings';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { bossDemos, concepts, type Demo } from './data';
import { createStage, height, width } from './stage';
import './rules.css';

interface Entry {
  readonly key: string;
  readonly name: string;
  readonly title: string;
  readonly art: string;
  readonly boss?: BossId;
  readonly known: boolean;
}

/** 首領小圖：有新版的圖就用，沒有就用舊版立繪。舊版是 SVG，每一份的內部編號要分開。 */
function portrait(id: BossId, key: string): string {
  const art = assets.get('scenes/harbor-foe-' + id);
  return art ? `<img src="${assetUrl(art, 'full')}" alt="" draggable="false">`
    : commissions.bossPortrait(id, 0).replaceAll(`${id}-0-`, `${key}-${id}-0-`);
}
/** 主動技那一頁接著介紹四個人各自的招式，話和戰鬥裡按鈕的說明同一份。 */
const withHeroes = (demo: Demo): Demo => ({ ...demo, frames: [...demo.frames, ...(Object.keys(heroes) as Hero[]).map(hero => (
  { ms: 3000, still: true, say: `${heroes[hero].name}：${skillText[hero]}`, faces: [{ hero, note: heroes[hero].active, tone: 'good' as const }], charge: maxCharge }))] });
const stillness = () => settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
const unknownText = '還沒遇過。出發討伐遇到牠，這裡才會寫上招式。';
/** 同一次遊玩裡，從港口再打開時停在上次看的那一頁。 */
let last = '';

export function openRules({ nav }: ScreenContext): ScreenView {
  const save = openCampaign().save;
  // 戰鬥中打開：正在打的那一隻排在目錄最上面，直接翻到牠。
  const fighting = nav.path.includes('battle') ? requestedBattle().setup.boss : null;
  const pageOfBoss = (id: BossId): Entry => {
    const known = id === fighting || huntAccess(save[id]).codex !== 'unknown';
    return { key: 'boss-' + id, boss: id, known, name: known ? bosses[id].short : '？？', title: known ? bosses[id].name : '還沒遇過的首領', art: portrait(id, 'nav') };
  };
  const ideas: Entry[] = concepts.map(page => ({ key: page.id, name: page.name, title: page.name, art: icon(page.icon), known: true }));
  const groups: [string, Entry[]][] = [
    ...fighting ? [['正在打', [pageOfBoss(fighting)]] as [string, Entry[]]] : [],
    ['基本', ideas],
    ['首領', roadOrder.filter(id => id !== fighting).map(pageOfBoss)],
  ];
  const entries = groups.flatMap(([, list]) => list);

  const el = html(`<div class="rules"><div class="rules-book">
    <header class="rules-top"><h2 class="plate">${icon('hint')}<b>圖解規則</b></h2><button class="plate plate-icon rules-close" aria-label="關閉" autofocus>${icon('close')}</button></header>
    <div class="rules-nav" role="tablist" aria-label="目錄" aria-orientation="vertical">${groups.map(([name, list]) => `<h3 aria-hidden="true">${name}</h3>${list.map(entry =>
      `<button role="tab" id="rules-tab-${entry.key}" data-page="${entry.key}" aria-controls="rules-page" class="${entry.boss ? 'is-boss' : ''}${entry.known ? '' : ' unknown'}" aria-label="${entry.title}"><span class="rules-art" aria-hidden="true">${entry.art}</span><b>${entry.name}</b></button>`).join('')}`).join('')}</div>
    <article class="rules-page" id="rules-page" role="tabpanel" aria-live="polite">
      <div class="rules-head"><h3></h3><p class="rules-facts"></p></div>
      <div class="rules-window"></div>
      <ul class="rules-chips"></ul>
      <div class="rules-foot"><button class="plate plate-icon" data-step="-1" aria-label="上一頁">${icon('chase')}</button><p class="rules-text"></p><button class="plate plate-icon next" data-step="1" aria-label="下一頁">${icon('chase')}</button></div>
      <ol class="rules-read" aria-label="示意的步驟"></ol>
    </article></div></div>`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const nav_ = part('.rules-nav'), pane = part('.rules-window'), page = part('.rules-page');
  const tabs = [...nav_.querySelectorAll<HTMLButtonElement>('[role=tab]')];

  let at = 0, timer = 0, alive = true;
  const stop = () => clearTimeout(timer);
  const fit = () => {
    const panes = pane.querySelectorAll<HTMLElement>('.rules-scale');
    const scale = stillness() ? Math.min(1.4, pane.clientWidth / width) : Math.min(1.5, pane.clientWidth / width, pane.clientHeight / height);
    if (!scale) return;
    for (const box of panes) { box.style.width = width * scale + 'px'; box.style.height = height * scale + 'px'; (box.firstElementChild as HTMLElement).style.scale = String(scale); }
  };
  const sized = new ResizeObserver(fit);

  function frameBox() {
    const box = html(`<div class="rules-scale" aria-hidden="true"></div>`);
    box.inert = true;
    return box;
  }
  /** 會動的循環播放；減少動態時改成分格，一格一步。 */
  function play(demo: Demo) {
    stop();
    pane.replaceChildren();
    const calm = stillness();
    pane.classList.toggle('still', calm);
    pane.dataset.mode = calm ? 'still' : 'moving';
    if (calm) {
      demo.frames.filter(frame => frame.still).forEach((frame, i) => {
        const box = frameBox(), stage = createStage(demo);
        stage.show(frame);
        box.append(stage.el, html(`<b class="rules-no">${i + 1}</b>`));
        pane.append(box);
      });
      pane.tabIndex = 0;
      fit();
      return;
    }
    pane.removeAttribute('tabindex');
    let i = 0, box = frameBox(), stage = createStage(demo);
    box.append(stage.el); pane.append(box); fit();
    const tick = () => {
      if (!alive) return;
      // 從頭再演一次時換一個新舞台，牌才不會倒著飛回來。
      if (i === demo.frames.length) { i = 0; stage = createStage(demo); box.replaceChildren(stage.el); fit(); }
      const frame = demo.frames[i++]!;
      stage.show(frame);
      pane.dataset.frame = String(i - 1);
      timer = window.setTimeout(tick, frame.ms);
    };
    tick();
  }

  /** 只捲目錄自己。`scrollIntoView` 會連外面裁掉多餘部分的框一起捲，進場時整本書就歪了。 */
  function reveal(tab: HTMLElement) {
    nav_.scrollTop = Math.min(tab.offsetTop, Math.max(nav_.scrollTop, tab.offsetTop + tab.offsetHeight - nav_.clientHeight));
  }

  function open(index: number, focus = false) {
    at = (index + entries.length) % entries.length;
    const entry = entries[at]!, concept = concepts.find(item => item.id === entry.key), boss = entry.boss;
    last = entry.key;
    for (const [i, tab] of tabs.entries()) { const on = tab.dataset.page === entry.key; tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1; if (on) { reveal(tab); if (focus) tabs[i]!.focus({ preventScroll: true }); } }
    page.setAttribute('aria-labelledby', 'rules-tab-' + entry.key);
    page.dataset.page = entry.key;
    part('.rules-head h3').textContent = entry.title;
    const facts = part('.rules-facts'), chips = part('.rules-chips'), text = part('.rules-text'), read = part('.rules-read');
    let demo: Demo | null = null;
    facts.innerHTML = ''; chips.innerHTML = ''; chips.hidden = true;
    if (concept) {
      text.textContent = concept.text;
      demo = concept.demo();
      if (concept.id === 'skill') demo = withHeroes(demo);
    } else if (boss && entry.known) {
      const data = bosses[boss];
      const chip = (label: string, element: number) => `<span><b>${label}</b><i style="--m:var(--${kinds[element]});--m-lo:var(--${kinds[element]}-lo)">${icon(kindIcon[kinds[element]!])}</i>${elements[element]}</span>`;
      facts.innerHTML = chip('弱點', data.weak) + chip('抗性', data.resist);
      text.textContent = data.hint;
      demo = bossDemos[boss]();
      chips.innerHTML = data.moves.map((move, i) => `<li><em>${i + 1}</em>${move.short}</li>`).join('');
      chips.hidden = false;
    } else text.textContent = unknownText;
    // 螢幕閱讀器讀這一份：示意的每一步，首領頁再加四招的全名和說明。
    const moves = boss && entry.known ? bosses[boss].moves.map((move, i) => `第 ${i + 1} 階「${move.title}」：${move.line}`) : [];
    read.replaceChildren(...[...(demo?.frames ?? []).map(frame => frame.say), ...moves].map(say => { const item = document.createElement('li'); item.textContent = say; return item; }));
    if (demo) play(demo);
    else {
      stop();
      pane.className = 'rules-window unknown';
      delete pane.dataset.mode;
      pane.removeAttribute('tabindex');
      pane.innerHTML = `<span class="rules-shadow" aria-hidden="true">${portrait(boss!, 'big')}</span><b class="ol" aria-hidden="true">？</b>`;
      return;
    }
    pane.classList.remove('unknown');
  }

  part('.rules-close').onclick = () => nav.back();
  for (const tab of tabs) tab.onclick = () => open(entries.findIndex(entry => entry.key === tab.dataset.page));
  for (const button of el.querySelectorAll<HTMLButtonElement>('[data-step]')) button.onclick = () => open(at + Number(button.dataset.step));

  // 方向鍵換頁；面板被蓋住時不理。
  const keys = (event: KeyboardEvent) => {
    if (el.closest('[inert]') || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
    // 分格圖拿著焦點時，上下鍵用來捲。
    if (!step || document.activeElement === pane && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) return;
    event.preventDefault();
    open(at + step, nav_.contains(document.activeElement));
  };
  // 左右滑換頁。
  let from: { id: number; x: number; y: number } | null = null;
  page.addEventListener('pointerdown', event => { from = (event.target as Element).closest('button, .rules-chips') ? null : { id: event.pointerId, x: event.clientX, y: event.clientY }; });
  page.addEventListener('pointerup', event => {
    if (from?.id !== event.pointerId) return;
    const dx = event.clientX - from.x, dy = event.clientY - from.y;
    from = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) open(at + (dx < 0 ? 1 : -1));
  });
  page.addEventListener('pointercancel', () => { from = null; });

  let calm = stillness();
  const unset = settings.on(() => { if (stillness() !== calm) { calm = stillness(); open(at); } });
  const first = fighting ? 'boss-' + fighting : last;

  // 外層的框只是裁掉多出來的部分，不該捲動；進場滑動途中瀏覽器偶爾會把它捲偏（港口有牌子停在畫面下緣外），整本書就歪了。
  const straighten = () => { for (let box = el.parentElement; box; box = box.parentElement) if (box.scrollTop || box.scrollLeft) box.scrollTo(0, 0); };

  return {
    el,
    enter() {
      addEventListener('keydown', keys);
      addEventListener('scroll', straighten, { capture: true });
      straighten();
      sized.observe(pane);
      open(Math.max(0, entries.findIndex(entry => entry.key === first)), false);
    },
    dispose() { alive = false; stop(); sized.disconnect(); unset(); removeEventListener('keydown', keys); removeEventListener('scroll', straighten, { capture: true }); },
  };
}
