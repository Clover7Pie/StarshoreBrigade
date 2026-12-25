import { audio } from '../../audio';
import { offlineWanted } from '../../offline/client';
import { offlineSettings } from '../../offline/settings';
import { settings, type Settings } from '../../shell/settings';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { panel } from '../../ui/panel';
import { moveView } from './move';
import './settings.css';

const tabs = [['sound', '聲音', 'sound'], ['battle', '戰鬥', 'swords'], ['view', '畫面', 'screen'], ['save', '進度', 'transfer'], ['offline', '離線', 'spark']] as const;
/** 教學和劇情回顧做好之後，各自用這個代號登記畫面，按鈕就會出現。 */
const replays = [['replay-tutorial', '重看教學', 'hint'], ['replay-story', '重看劇情', 'codex']] as const;
const levelNames = { high: '高', mid: '中', low: '低' } as const;

type Option = readonly [value: string, label: string, patch: Partial<Settings>];
const choices: Record<'speed' | 'follow' | 'calm' | 'quality', readonly Option[]> = {
  speed: [['1', '1 倍', { speed: 1 }], ['2', '2 倍', { speed: 2 }]],
  follow: [['true', '自動追擊', { autoFollow: true }], ['false', '自己選', { autoFollow: false }]],
  calm: [['false', '完整', { calm: false }], ['true', '簡化', { calm: true }]],
  quality: [['auto', '自動', { quality: 'auto' }], ['high', '高', { quality: 'high' }], ['mid', '中', { quality: 'mid' }], ['low', '低', { quality: 'low' }]],
};
const chosen = () => ({ speed: String(settings.speed), follow: String(settings.autoFollow), calm: String(settings.calm), quality: settings.quality });

// 共用圖示裡沒有的兩個，畫法相同：64×64、實心。
const drawn: Record<string, string> = {
  screen: 'M4 9H60V46H38V51H48V57H16V51H26V46H4ZM11 16V39H53V16Z',
  spark: 'M27 4 33 23 52 29 33 35 27 54 21 35 2 29 21 23ZM50 38 53 47 62 50 53 53 50 62 47 53 38 50 47 47Z',
};
const symbolOf = (name: string) => drawn[name] ? `<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="${drawn[name]}"/></svg>` : icon(name);

const row = (symbol: string, label: string, control: string, more = '') =>
  `<div class="set-row"><span class="set-name">${symbolOf(symbol)}<span>${label}${more}</span></span>${control}</div>`;
const group = (key: keyof typeof choices, label: string) =>
  `<div class="set-choice" role="group" aria-label="${label}" data-choice="${key}">${choices[key].map(([value, text]) =>
    `<button class="plate" data-value="${value}" aria-pressed="false"><span>${text}</span></button>`).join('')}</div>`;
const slider = (kind: 'music' | 'sfx', label: string) =>
  `<div class="set-slide"><input type="range" min="0" max="100" step="5" data-volume="${kind}" aria-label="${label}"><output aria-hidden="true"></output></div>`;

/** 上次看的那一塊，關掉再打開還在那裡。 */
let last: typeof tabs[number][0] = 'sound';

export function settingsView(context: ScreenContext): ScreenView {
  const { nav, stage } = context;
  // 這次開啟沒有離線功能（不支援或檢視網址）就不放這一塊。
  const offline = offlineWanted() ? offlineSettings(context) : null;
  const shown = tabs.filter(([id]) => id !== 'offline' || offline);
  if (last === 'offline' && !offline) last = 'sound';
  const body = html(`<div class="settings">
    <div class="set-side"><div class="set-tabs" role="tablist" aria-label="設定分類" aria-orientation="vertical">${shown.map(([id, name, symbol]) =>
      `<button class="plate" role="tab" id="set-tab-${id}" aria-controls="set-page-${id}" data-tab="${id}"><span class="plate-row">${symbolOf(symbol)}${name}</span></button>`).join('')}</div>
    <button class="plate sail set-rules" data-screen="rules"><span class="plate-row">${icon('hint')}圖解規則</span></button></div>
    <div class="set-pages">
      <div class="set-page" role="tabpanel" id="set-page-sound" aria-labelledby="set-tab-sound">
        ${row('sound', '音樂', slider('music', '音樂音量'))}
        ${row('sword', '音效', slider('sfx', '音效音量'))}
        <button class="plate set-mute" aria-pressed="false"><span class="plate-row">${icon('sound')}<span class="set-mute-text"></span></span></button>
      </div>
      <div class="set-page" role="tabpanel" id="set-page-battle" aria-labelledby="set-tab-battle">
        ${row('speed', '戰鬥速度', group('speed', '戰鬥速度'))}
        ${row('shield', '第一對就守住時', group('follow', '第一對守住時'), '<small>可以補一刀追擊</small>')}
      </div>
      <div class="set-page" role="tabpanel" id="set-page-view" aria-labelledby="set-tab-view">
        ${row('spark', '演出', group('calm', '演出'), '<small>簡化：少一點晃動和閃光</small>')}
        ${row('screen', '畫質', group('quality', '畫質'), '<small class="set-level"></small>')}
      </div>
      <div class="set-page set-save" role="tabpanel" id="set-page-save" aria-labelledby="set-tab-save">
        <div class="set-more">
          <button class="plate" data-screen="credits"><span class="plate-row">${icon('credits')}製作名單</span></button>
          ${replays.filter(([id]) => nav.has(id)).map(([id, name, symbol]) =>
            `<button class="plate" data-screen="${id}"><span class="plate-row">${icon(symbol)}${name}</span></button>`).join('')}
        </div>
      </div>
      <div class="set-page" role="tabpanel" id="set-page-offline" aria-labelledby="set-tab-offline" hidden></div>
    </div>
    <p class="set-problem" role="alert" hidden></p>
  </div>`);
  const el = panel(nav, '設定', body);
  el.classList.add('setting');
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => body.querySelector<T>(selector)!;
  const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...body.querySelectorAll<T>(selector)];

  const move = moveView();
  find('.set-save').prepend(move.el);
  if (offline) find('#set-page-offline').append(offline.el);
  body.classList.toggle('many', !!offline);

  // ── 分類 ──
  const tabButtons = all<HTMLButtonElement>('[role=tab]');
  const show = (id: typeof last) => {
    last = id;
    for (const tab of tabButtons) {
      const on = tab.dataset.tab === id;
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      find('#set-page-' + tab.dataset.tab).hidden = !on;
    }
  };
  tabButtons.forEach((tab, i) => {
    tab.onclick = () => show(tab.dataset.tab as typeof last);
    tab.onkeydown = event => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = tabButtons[(i + step + tabButtons.length) % tabButtons.length]!;
      next.click();
      next.focus();
    };
  });
  show(last);
  for (const button of all('[data-screen]')) button.onclick = () => nav.open(button.dataset.screen!);

  // ── 聲音：唯一的來源是 audio ──
  const sliders = all<HTMLInputElement>('input[type=range]'), mute = find('.set-mute');
  const heard = () => {
    const now = audio.settings;
    for (const input of sliders) {
      const value = Math.round(now[input.dataset.volume as 'music' | 'sfx'] * 100);
      input.value = String(value);
      input.style.setProperty('--fill', value + '%');
      input.setAttribute('aria-valuetext', now.muted ? `${value}，目前靜音` : String(value));
      input.nextElementSibling!.textContent = String(value);
    }
    body.classList.toggle('muted', now.muted);
    mute.classList.toggle('on', now.muted);
    mute.setAttribute('aria-pressed', String(now.muted));
    find('.set-mute-text').textContent = now.muted ? '靜音中' : '全部靜音';
  };
  for (const input of sliders) {
    const kind = input.dataset.volume as 'music' | 'sfx';
    // 拖滑桿就是想聽到聲音。
    input.oninput = () => {
      // 先記下拖到哪：解除靜音的通知會把滑桿畫回舊值。
      const value = Number(input.value) / 100;
      if (audio.settings.muted) audio.setMuted(false);
      audio.setVolume(kind, value);
    };
    if (kind === 'sfx') input.onchange = () => audio.play('match', { chain: 2 });
  }
  mute.onclick = () => audio.toggleMute();
  const unheard = audio.onChange(heard);
  heard();

  // ── 其他偏好 ──
  const paint = () => {
    const now = chosen();
    for (const box of all('[data-choice]')) for (const button of box.querySelectorAll<HTMLElement>('button')) {
      const on = button.dataset.value === now[box.dataset.choice as keyof typeof now];
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
    find('.set-level').textContent = `目前：${levelNames[stage.level]}`;
  };
  const problem = find('.set-problem');
  for (const box of all('[data-choice]')) for (const button of box.querySelectorAll<HTMLElement>('button')) {
    button.onclick = () => {
      const key = box.dataset.choice as keyof typeof choices;
      // 按原本就選著的那顆不寫入，系統的「減少動態」才能繼續作主。
      if (chosen()[key] === button.dataset.value) return;
      const failed = settings.set(choices[key].find(([value]) => value === button.dataset.value)![2]);
      problem.hidden = !failed;
      problem.textContent = failed?.message ?? '';
    };
  }
  const unset = settings.on(paint), undone = stage.onDowngrade(paint);
  paint();

  return { el, dispose() { unheard(); unset(); undone(); move.dispose(); offline?.dispose(); } };
}
