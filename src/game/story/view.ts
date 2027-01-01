import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import type { Boss } from '../bosses/boss';
import { loadBoss } from '../bosses/load';
import { loadPortrait, people } from '../portrait/load';
import type { Portrait, View } from '../portrait/portrait';
import { assets, assetUrl } from '../shell/catalog';
import { readDevice } from '../shell/device';
import { disposeTree } from '../stage/resources';
import type { Standee } from '../stage/standee';
import type { ScreenContext } from '../shell/types';
import { html, icon } from '../ui/dom';
import { loadPicture, type Painting } from './picture';
import './story.css';
import { tableau, Teller } from './teller';
import type { Script } from './types';

export interface TellOptions {
  /** 從第幾句開始，0 起算。 */
  readonly start?: number;
  /** 只放立繪和對話框，不動鏡頭、不放首領。戰場上已經有巨蟹時用。 */
  readonly bare?: boolean;
  /** 看完或略過的那一刻，只會呼叫一次。 */
  readonly seen?: () => void;
}

export type Ending = 'read' | 'skipped' | 'left';
/** 對話中換天色要多久，秒。 */
const skySeconds = 4;
/** 開演時鏡頭不在鏡位，先花幾秒回去。 */
const homeSeconds = .5;
/** 前情剛蓋上來時，連點「略過」的第二下不算。 */
const settleMs = 400;

/** 演一段劇情。`el` 放進畫面，準備好就 `start()`，等 `done`。畫面離開時要 `dispose()`；three 的資源跟著 scope 釋放。 */
export interface Telling {
  readonly el: HTMLElement;
  readonly teller: Teller;
  readonly portraits: ReadonlyMap<string, Portrait>;
  readonly paintings: ReadonlyMap<string, Painting>;
  /** 看完、略過，或還沒演完就被 `dispose()` 收掉（left）。 */
  readonly done: Promise<Ending>;
  /** 用到的圖全部載好了。 */
  readonly loaded: Promise<void>;
  start(): void;
  dispose(): void;
}

/** 只把圖檔先抓進瀏覽器，下一幕才不用等；抓不到沒關係。 */
function warm(id: string) { const art = assets.get(id); if (art) new Image().src = assetUrl(art, readDevice().textures); }

export async function tellStory({ stage, scope, layer }: Pick<ScreenContext, 'stage' | 'scope' | 'layer'>, script: Script, { start = 0, bare = false, seen }: TellOptions = {}): Promise<Telling> {
  const { calm } = stage, teller = new Teller(script, calm, start), first = tableau(script, teller.index);
  const portraits = new Map<string, Portrait>(), paintings = new Map<string, Painting>();
  const cast = Object.keys(script.sides), shots = [...new Set(script.lines.map(line => line.picture).filter(id => typeof id === 'string'))];

  // 第一句要用的先載好才開演，其餘在背景載。慢的網路上圖晚到就晚出現，對話照樣能看。
  const person = async (id: string) => { const portrait = await loadPortrait(scope, id, { calm, seed: cast.indexOf(id) + 1 }); portraits.set(id, portrait); layer.add(portrait.root); };
  const picture = async (id: string) => { const painting = await loadPicture(scope, id, calm); paintings.set(id, painting); layer.add(painting.root); };
  let boss: Boss | null = null, extra: Standee | null = null, sleeper: Group | null = null;
  const company = async () => {
    const { extra: who } = script;
    if (!who || bare) return;
    if (who.boss) { boss = await loadBoss(scope, who.boss); boss.join(stage, who); boss.play('idle'); }
    if (who.image) {
      const map = await scope.texture(who.image), { width, height } = map.image as { width: number; height: number }, wide = who.height * width / height, foot = who.foot ?? 0;
      sleeper = new Group();
      sleeper.add(new Mesh(new PlaneGeometry(wide, who.height).translate(0, who.height * (.5 - foot), 0), new MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
      extra = stage.stand({ art: sleeper, height: who.height * 1.04, width: wide * 1.02, foot }).place(who.x, who.z);
    }
  };
  // 開頭三句就要看到的圖也先等它，免得台詞講完了圖才出來；沒載到照樣開演。下一幕的圖趁這一幕先抓好。
  const soon = new Set(script.lines.slice(start, start + 3).map(line => line.picture).filter(id => typeof id === 'string' && id !== first.picture)), early = [...soon].map(id => picture(id!).catch(error => console.warn(error)));
  const urgent = [...first.picture ? [picture(first.picture)] : [...first.cast.keys()].map(person), ...early];
  const dismiss = () => { boss?.leave(); if (extra) stage.dismiss(extra); if (sleeper) disposeTree(sleeper); };
  // 有一樣沒載到就全部收掉再報錯。還在載的要等它載完，不然收完才站上去，重試後會有兩隻。
  const failed = (await Promise.allSettled([...urgent, company()])).find(job => job.status === 'rejected');
  if (failed) { dismiss(); throw failed.reason; }
  const later = [...shots.filter(id => id !== first.picture && !soon.has(id)).map(picture), ...cast.filter(id => first.picture || !first.cast.has(id)).map(person)].map(job => job.catch(error => console.warn(error)));
  const loaded = Promise.all(later).then(() => { for (const { picture: id } of script.then?.lines ?? []) if (id) warm('story/' + id); });

  const el = html(`<div class="story" data-story="${script.id}">
    <button class="story-tap" aria-label="下一句" autofocus></button>
    <div class="story-box"><b class="plate story-name"><span class="ol"></span></b><p class="story-text" aria-live="polite"><span class="said"></span><span class="rest"></span></p><i class="story-more"></i></div>
    <div class="story-tools"><button class="plate" data-do="auto" aria-pressed="false"><span class="plate-row">${icon('auto')}自動</span></button><button class="plate" data-do="skip"><span class="plate-row">${icon('skip')}略過</span></button></div>
  </div>`);
  const part = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const box = part('.story-box'), name = part('.story-name'), label = part('.story-name .ol'), said = part('.said'), rest = part('.rest'), auto = part('[data-do=auto]');

  let finish: (how: Ending) => void = () => {}, told = false, line = -1, phase = '', letters: string[] = [], count = -1, last = 0, request = 0, alive = true;
  const done = new Promise<Ending>(resolve => { finish = resolve; });
  const tell = () => { if (!told) { told = true; seen?.(); } };

  const view = (): View => {
    const { clientWidth: width, clientHeight: height } = stage.canvas, unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
    return { width, height, unit, floor: floor || height - 110 * unit };
  };
  let floor = 0, seenView = view();
  /** 對話框上緣在畫面多高，立繪和劇情圖都照它擺。 */
  const measure = () => {
    let top = 0;
    for (let node: HTMLElement | null = box; node && node !== document.body && !node.classList.contains('screen'); node = node.offsetParent as HTMLElement | null) top += node.offsetTop;
    const unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 1;
    if (box.offsetHeight) floor = top * unit;
    seenView = view();
  };

  /** 照現在演到的地方擺好畫面。instant 是一開場，表情和明暗直接到位；人還是從旁邊走進來。 */
  const compose = (instant = false) => {
    const now = tableau(script, teller.index), over = teller.phase === 'recap' || teller.phase === 'done';
    // 停在劇情圖上演完的，圖留到換畫面為止，中間才不會閃過空場景。
    const shut = teller.phase === 'recap' || teller.skipped;
    for (const [id, painting] of paintings) { painting.show(!shut && id === now.picture); if (id === now.picture) painting.near(!!now.close); }
    el.dataset.picture = !over && now.picture && paintings.has(now.picture) ? now.picture : '';
    for (const [id, portrait] of portraits) {
      const one = now.cast.get(id), here = !over && !!one && !now.picture;
      if (one) { portrait.stand(one.side, seenView); portrait.figure.feel(one.mood, instant || !portrait.shown); }
      portrait.figure.speak(id === now.speaker, instant || !portrait.shown);
      if (here !== portrait.shown) portrait.show(here);
    }
  };
  let known = 0, { sky } = first;
  const render = (instant = false) => {
    const { index } = teller;
    if (index !== line) {
      line = index;
      const { who, text, loud } = teller.line, one = who ? people.get(who) : undefined;
      letters = [...text]; count = -1;
      box.classList.toggle('aside', !who);
      name.hidden = !who; label.textContent = one?.name ?? ''; name.dataset.tone = one?.tone ?? '';
      box.dataset.side = who ? script.sides[who] : '';
      box.classList.remove('loud');
      if (loud && !calm) { void box.offsetWidth; box.classList.add('loud'); stage.shake(.45, .3); }
      el.dataset.line = String(index + 1);
      const { sky: next } = tableau(script, index);
      if (next !== sky && next !== null && !bare) stage.phase(next, calm ? 0 : skySeconds);
      sky = next;
      compose(instant);
    }
    // 沒跑到的字先佔好位置，換行才不會跳。
    if (teller.shown !== count) { count = teller.shown; said.textContent = letters.slice(0, count).join(''); rest.textContent = letters.slice(count).join(''); }
    if (portraits.size + paintings.size !== known) { known = portraits.size + paintings.size; compose(instant); }
    if (teller.phase !== phase) {
      phase = el.dataset.phase = teller.phase;
      for (const [id, portrait] of portraits) portrait.figure.chat(phase === 'typing' && id === teller.line.who);
      if (phase === 'recap') { tell(); recap(); compose(); }
      if (phase === 'done') { tell(); compose(); auto.closest<HTMLElement>('.story-tools')!.inert = true; finish(teller.skipped ? 'skipped' : 'read'); }
    } else if (phase === 'typing' && count <= 1) for (const [id, portrait] of portraits) portrait.figure.chat(id === teller.line.who);
  };
  const recap = () => {
    const card = html(`<button class="story-recap"><span class="sheet"><span class="plate sheet-title"><span>前情</span></span><span class="story-recap-text"></span><span class="story-recap-go">點一下繼續</span></span></button>`);
    // 一句一行，不會斷在詞的中間。
    card.querySelector('.story-recap-text')!.append(...script.recap.split(/(?<=。)/).map(text => Object.assign(document.createElement('span'), { textContent: text })));
    const since = performance.now();
    card.onclick = event => { if (!event.detail || performance.now() - since > settleMs) tap(); };
    el.append(card);
    card.focus({ preventScroll: true });
  };

  const tap = () => { teller.tap(); render(); };
  const skip = () => { teller.skip(); render(); };
  const setAuto = (on: boolean) => { teller.auto = on; auto.classList.toggle('on', on); auto.setAttribute('aria-pressed', String(on)); };
  part('.story-tap').onclick = tap;
  auto.onclick = () => setAuto(!teller.auto);
  part('[data-do=skip]').onclick = skip;
  // 比外殼先收到按鍵：Esc 在這裡是略過，不是返回。
  const key = (event: KeyboardEvent) => {
    // 直拿手機、有面板蓋住或還沒進場時不收。
    if (el.closest('[inert]')) return;
    const { key } = event, press = key === 'Enter' || key === ' ';
    if (key !== 'Escape' && !press) return;
    // 焦點在「自動」「略過」上時，Enter 和空白鍵照一般按鈕用。
    if (press && (event.target as HTMLElement).closest?.('.story-tools')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.repeat) return;
    if (press) tap(); else skip();
  };

  const walk = (now: number) => {
    request = requestAnimationFrame(walk);
    const passed = Math.min(100, now - (last || now));
    last = now;
    if (stage.paused) return;
    step(passed);
  };
  const step = (ms: number) => {
    const { clientWidth, clientHeight } = stage.canvas;
    if (clientWidth !== seenView.width || clientHeight !== seenView.height || !floor) { measure(); compose(); }
    teller.advance(ms);
    render();
    for (const portrait of portraits.values()) portrait.advance(ms);
    for (const painting of paintings.values()) painting.advance(ms, seenView);
    boss?.advance(calm ? 0 : ms);
    if (homing && !stage.away) lean();
    if (sleeper && !calm) { time += ms / 1000; const air = .5 - .5 * Math.cos(time * Math.PI * 2 / 5.2); sleeper.scale.set(1 + .004 * air, 1 + .016 * air, 1); }
  };
  let time = 0;

  const { place } = script;
  /** 鏡頭還在回鏡位的路上，到了才開始慢慢推近。 */
  let homing = false;
  const lean = () => { homing = false; if (!calm) stage.push({ to: place.toward, by: place.by, seconds: place.seconds, hold: Infinity }); };
  if (!bare && first.sky !== null) stage.phase(first.sky, 0);
  const foot = !bare && place.footing !== undefined ? stage.footing(place.footing) : null;
  return {
    el, teller, portraits, paintings, done, loaded,
    start() {
      if (!alive || request) return;
      measure(); render(true);
      addEventListener('keydown', key, { capture: true });
      // 剛打完的鏡頭還停在推近的地方，先回到鏡位，首領才不會被壓到對話框後面。本來就在原位的不用等。
      if (!bare) { if (stage.away) { homing = true; stage.home(homeSeconds, true); } else lean(); }
      request = requestAnimationFrame(walk);
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(request);
      removeEventListener('keydown', key, { capture: true });
      if (!bare) stage.home(.4);
      if (foot !== null) stage.unfoot(foot);
      dismiss();
      for (const item of [...portraits.values(), ...paintings.values()]) item.dispose();
      el.remove();
      finish('left');
    },
  };
}
