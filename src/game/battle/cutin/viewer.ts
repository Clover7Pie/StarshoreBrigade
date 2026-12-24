import { heroes, type Hero } from '../../../hunt/heroes';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html } from '../../ui/dom';
import { type Cutin, cutinSwords, loadCutin, performers } from '.';
import './viewer.css';

/** 特寫檢視頁：換人、換劍、逐格看、點畫面跳過，背後是真正的戰場。 */
export async function openCutinViewer({ stage, scope, layer }: ScreenContext): Promise<ScreenView> {
  const query = new URLSearchParams(location.search), swords = cutinSwords(), pick = (name: string, list: readonly string[], other: string) => list.find(id => id === query.get(name)) ?? other;
  let who = pick('cutin', [...performers.keys()], 'chidori'), sword = pick('sword', swords, 'basic'), calm = query.has('calm') || stage.calm;
  let cutin: Cutin | null = null, playing = !query.has('t'), at = Number(query.get('t')) || 0, last = 0, request = 0, order = 0, speed = 1;
  const endings: string[] = [];
  const el = html(`<div class="cutin-viewer"><button class="skip" aria-label="跳過特寫"></button><div class="bar"><div class="row" data-kind="who"></div><div class="row" data-kind="sword"></div>
    <div class="row"><button data-do="play">重播</button><button data-do="back">上一格</button><button data-do="next">下一格</button><button data-do="slow">慢速</button><button data-do="calm">減少動態</button><output></output></div></div></div>`);
  const clock = el.querySelector('output')!;
  if (query.has('bare')) el.classList.add('bare');
  const title = () => query.get('title') ?? heroes[who as Hero].active;
  const mark = () => {
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-kind] button')) button.setAttribute('aria-pressed', String(button.value === who || button.value === sword));
    el.querySelector('[data-do=calm]')!.setAttribute('aria-pressed', String(calm));
    clock.textContent = `${(at / 1000).toFixed(2)} 秒 ${endings.at(-1) ?? ''}`;
  };
  const start = () => { const mine = cutin; if (!mine) return; void mine.play({ title: title() }).then(how => { if (mine === cutin) { endings.push(how); mark(); } }); };
  const seek = (ms: number) => { playing = false; at = Math.min((cutin?.seconds ?? Infinity) * 1000, Math.max(0, ms)); if (cutin && !cutin.playing) start(); cutin?.seek(at); mark(); };
  const replay = () => { playing = true; at = 0; start(); };
  const change = async () => {
    const mine = ++order, next = await loadCutin(scope, who, { sword, calm, title: title() }).catch(() => null);
    // 沒載到就留著原本那張，按鈕也跳回來。
    if (!next && cutin && mine === order) { who = cutin.who.id; sword = cutin.sword.id; mark(); return; }
    if (mine !== order) { next?.dispose(); return; }
    cutin?.dispose(); cutin = next;
    if (cutin) layer.add(cutin.root);
    if (playing) replay(); else seek(at);
    mark();
  };
  const walk = (now: number) => {
    request = requestAnimationFrame(walk);
    const passed = Math.min(100, now - (last || now)) * speed; last = now;
    if (!playing || !cutin?.playing || stage.paused) return;
    at += passed; cutin.advance(passed); mark();
  };
  const fill = (kind: string, items: readonly (readonly [string, string])[], use: (id: string) => void) => el.querySelector(`[data-kind=${kind}]`)!.append(...items.map(([value, label]) => { const button = document.createElement('button'); button.value = value; button.textContent = label; button.onclick = () => { use(value); void change(); }; return button; }));
  fill('who', [...performers.values()].map(({ id, name }) => [id, name]), id => { who = id; });
  fill('sword', swords.map(id => [id, id]), id => { sword = id; });
  el.querySelector<HTMLButtonElement>('.skip')!.onclick = () => cutin?.skip();
  el.querySelector('.bar')!.addEventListener('click', event => {
    const what = (event.target as HTMLElement).dataset.do;
    if (what === 'play') replay();
    if (what === 'back' || what === 'next') seek(at + (what === 'next' ? 50 : -50));
    if (what === 'slow') speed = speed === 1 ? .2 : 1;
    if (what === 'calm') { calm = !calm; void change(); }
  });
  await change();
  return {
    el,
    enter() {
      request = requestAnimationFrame(walk);
      // 測試與截圖用。
      Object.assign(window, { cutin: { get now() { return cutin; }, endings, seek, replay, async change(id: string, blade: string) { who = id; sword = blade; await change(); } } });
    },
    dispose() { cancelAnimationFrame(request); order++; cutin?.dispose(); delete (window as { cutin?: unknown }).cutin; },
  };
}
