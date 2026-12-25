import { heroes, type Hero } from '../../hunt/heroes';
import { audio } from '../audio';
import type { SoundName } from '../audio/names';
import { loadPortrait } from '../portrait/load';
import type { ScreenContext, ScreenView } from '../shell/types';
import { html, icon } from '../ui/dom';
import type { Summoning } from './flow';
import { Rite } from './rite';
import { eye, lens } from './set';
import './summon.css';
import { beats, frameAt, settled } from './timeline';

/** 立繪站在畫面右邊的這裡，和對話時同一邊。光也以這裡為中心。 */
const spot = .765;
/** 剛跳到最後時，連點的第二下不算。 */
const settleMs = 350;
/** 預兆、爆光、角色從剪影亮起來。減少動態時沒有前兩段，只留最後一聲。 */
const cues: readonly (readonly [at: number, sound: SoundName])[] = [[.2, 'summon-omen'], [beats.burst, 'summon-burst'], [beats.lit, 'summon-appear']];

export interface ShowView extends ScreenView { seek(t: number): void; readonly time: number }

export async function openShow({ nav, stage, scope, layer }: ScreenContext, { show, options }: Summoning, still: number | null): Promise<ShowView> {
  const { calm } = stage, rite = new Rite(show), portrait = await loadPortrait(scope, show.who, { calm, seed: 5 });
  layer.add(rite.root, portrait.root);
  const name = heroes[show.who as Hero]?.name ?? portrait.person.name;
  const el = html(`<div class="summon" data-tone="${show.tone}">
    <button class="summon-tap" aria-label="跳到最後" autofocus></button>
    <div class="summon-name" aria-live="polite"><p class="summon-title"><span></span></p><h2></h2>
      ${show.rarity ? `<p class="summon-stars" aria-label="${show.rarity} 星">${`<i></i>`.repeat(show.rarity)}</p>` : ''}
      <p class="summon-line"></p></div>
    <p class="summon-go">點一下繼續</p>
    <button class="plate summon-skip"><span class="plate-row">${icon('skip')}略過</span></button>
  </div>`);
  const tapper = el.querySelector<HTMLButtonElement>('.summon-tap')!;
  el.querySelector('.summon-title span')!.textContent = show.title;
  el.querySelector('h2')!.append(...[...name].map((letter, i) => { const span = html('<span class="ol"></span>'); span.textContent = letter; span.style.setProperty('--i', String(i)); return span; }));
  el.querySelector('.summon-line')!.textContent = `「${show.line}」`;

  let t = 0, clock = 0, played = 0, left = false, ready = 0, stop = () => {}, shook = false, width = 0, height = 0, x = 0;
  const view = () => {
    ({ clientWidth: width, clientHeight: height } = stage.canvas);
    const unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
    portrait.stand('right', { width, height, unit, floor: height + 4 * unit });
    // 進場前鏡位還沒擺好，直接用場景自己的鏡位算。
    x = (spot * 2 - 1) * Math.tan(lens * Math.PI / 360) * width / height * eye[2];
  };
  const draw = () => {
    if (stage.canvas.clientWidth !== width || stage.canvas.clientHeight !== height || !x) view();
    const frame = frameAt(t, calm);
    rite.pose(t, frame, clock, x);
    if (frame.here !== portrait.shown) { portrait.show(frame.here, !frame.here); if (frame.here) portrait.figure.feel('normal', true); }
    portrait.figure.speak(frame.lit);
    // 名字、台詞、可以繼續，照順序打開。
    const step = !frame.here ? '' : calm || t >= beats.rest ? 'rest' : t >= beats.line ? 'line' : t >= beats.name ? 'name' : 'here';
    if (el.dataset.step !== step) {
      el.dataset.step = step;
      if (step === 'rest') { ready = performance.now(); tapper.setAttribute('aria-label', '繼續'); }
    }
  };
  const step = (ms: number) => {
    clock += ms / 1000;
    if (still === null) t += ms / 1000;
    draw();
    portrait.advance(ms);
    if (still !== null) return;
    for (; played < cues.length && cues[played]![0] <= t; played++) audio.play(cues[played]![1]);
    if (!calm && !shook && t >= beats.burst) { shook = true; stage.shake(1.1, .55); stage.push({ to: [x, 2.1, 0], by: .10, seconds: .5, hold: Infinity }); }
  };
  const go = () => { if (left) return; left = true; if (options.next) options.next(nav); else nav.back(); };
  /** 演到一半先跳到最後，讓人看清楚是誰；已經演完才往下。 */
  const tap = () => {
    if (settled(t, calm)) { if (performance.now() - ready > settleMs) go(); return; }
    // 跳過去的聲音不補放，只有人出現的那一聲還沒放過才放。
    if (played < cues.length) audio.play(cues.at(-1)![1]);
    played = cues.length; shook = true;
    t = beats.rest;
    el.classList.add('rushed');
    stage.home(.3);
    draw(); portrait.show(true, true);
  };
  tapper.onclick = tap;
  el.querySelector<HTMLElement>('.summon-skip')!.onclick = go;
  // Esc 是略過，不是返回；和對話一樣。
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || el.closest('[inert]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!event.repeat) go();
  };
  view(); draw();
  const began = !calm && still === null;
  return {
    el,
    get time() { return t; },
    seek(to) { still = to; if (to < t) { portrait.show(false, true); clock = 0; } t = to; clock = to; draw(); },
    enter() {
      addEventListener('keydown', key, { capture: true });
      if (still !== null) t = still; else audio.music('summon');
      if (calm && still === null) { played = cues.length; audio.play(cues.at(-1)![1]); }
      // 預兆時鏡頭慢慢靠近，爆發前剛好停住。
      if (began) stage.push({ to: [0, 1.4, 0], by: .13, seconds: beats.hush, hold: Infinity });
      stop = stage.onFrame(step);
    },
    leave() { left = true; stop(); stop = stage.onFrame(ms => portrait.advance(ms)); },
    dispose() { left = true; stop(); removeEventListener('keydown', key, { capture: true }); stage.home(0); portrait.dispose(); },
  };
}
