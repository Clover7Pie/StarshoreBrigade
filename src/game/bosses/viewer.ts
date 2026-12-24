import { loadPuppet } from '../puppet/load';
import type { ScreenContext, ScreenView } from '../shell/types';
import { html } from '../ui/dom';
import { bossIds, loadBoss } from './load';
import './viewer.css';

/** 一格 0.05 秒，和總覽圖相同。 */
const frame = 50;
/** 首領和對照用的千鳥站在哪裡，公尺。 */
const spot = { x: 3.4, z: -3.4 }, hero = { x: -3.6, height: 2.4 };
/** 連續播放的順序。 */
const tour = ['enter', 'idle', 'claws', 'hurt', 'broken'];

/**
 * 首領檢視頁：換動作、換階段、逐格往前往後，站在真正的戰場裡看，旁邊可以放千鳥比大小。
 * 往前往後都是從動作開頭重新算到那一刻，所以同一格永遠長得一樣。
 */
export async function openViewer({ stage, scope }: ScreenContext): Promise<ScreenView> {
  const query = new URLSearchParams(location.search), who = bossIds().find(id => id === query.get('boss')) ?? bossIds()[0]!, heard: [string, string, number][] = [];
  const [boss, friend] = await Promise.all([loadBoss(scope, who, (moment, action, ms) => { heard.push([action, moment, ms]); }), loadPuppet(scope, 'chidori', { sword: 'basic' })]);
  const standee = boss.join(stage, spot), partner = stage.stand(friend.standing(hero.height)).place(hero.x), { motions } = boss.player;
  let action = motions.has(query.get('act') ?? '') ? query.get('act')! : 'idle', all = false, form = Math.min(3, Math.max(0, Number(query.get('form')) || 0)), at = 0, speed = 1, playing = true, last = 0, request = 0;

  const start = () => {
    boss.player.reset(); friend.player.reset(); heard.length = 0; at = 0;
    const next = (i: number): void => { const id = tour[i]; if (!id) return; if (id === 'idle') { boss.play('idle'); rest = i + 1; until = boss.player.now + 2000; } else boss.play(id, { on: moment => { if (moment === 'end') next(i + 1); } }); };
    rest = 0; until = Infinity; go = next;
    if (all) next(0); else boss.play(action);
  };
  let rest = 0, until = Infinity, go: (i: number) => void = () => {};
  const forward = (ms: number) => {
    for (let left = ms; left > 1e-6;) { const step = Math.min(left, until - boss.player.now); boss.advance(step); friend.advance(step); left -= step; if (boss.player.now >= until) { until = Infinity; go(rest); } }
    at += ms; clock.textContent = `${(at / 1000).toFixed(2)} 秒`;
  };
  const length = () => all ? [...tour].reduce((sum, id) => sum + (id === 'idle' ? 2000 : motions.get(id)!.seconds * 1000), 1500) : motions.get(action)!.seconds * 1000 + (motions.get(action)!.spec.loop ? 0 : 900);
  const seek = (ms: number) => { start(); forward(Math.max(0, ms)); boss.draw(); };
  const walk = (now: number) => {
    request = requestAnimationFrame(walk);
    const passed = Math.min(100, now - (last || now));
    last = now;
    if (!playing || stage.paused) return;
    if (at > length()) start();
    forward(passed * speed);
  };

  const el = html(`<div class="boss-viewer"><div class="row" data-kind="act"></div><div class="row" data-kind="form"></div>
    <div class="row"><button data-do="back">上一格</button><button data-do="play">暫停</button><button data-do="next">下一格</button><button data-do="slow">慢速</button><button data-do="friend">千鳥</button><output></output></div></div>`);
  const clock = el.querySelector('output')!, mark = () => {
    for (const row of el.querySelectorAll<HTMLElement>('[data-kind]')) for (const button of row.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value === (row.dataset.kind === 'act' ? all ? 'all' : action : String(form))));
    el.querySelector('[data-do=play]')!.textContent = playing ? '暫停' : '播放';
  };
  const change = (kind: string, value: string) => {
    if (kind === 'form') { form = Number(value); boss.form(form); stage.phase(form, 0); } else { all = value === 'all'; if (!all) action = value; seek(0); }
    mark();
  };
  const fill = (kind: string, items: readonly (readonly [string, string])[]) => el.querySelector(`[data-kind=${kind}]`)!.append(...items.map(([value, label]) => { const button = document.createElement('button'); button.value = value; button.textContent = label; button.onclick = () => change(kind, value); return button; }));
  fill('act', [...[...motions.values()].map(({ id, spec }) => [id, spec.name] as const), ...tour.every(id => motions.has(id)) ? [['all', '連續播放'] as const] : []]);
  fill('form', boss.grades.map(({ name }, i) => [String(i), `${i + 1} ${name}`]));
  let company = !query.has('alone');
  el.addEventListener('click', event => {
    const what = (event.target as HTMLElement).dataset.do;
    if (what === 'play') playing = !playing;
    if (what === 'back' || what === 'next') { playing = false; seek(at + (what === 'next' ? frame : -frame)); }
    if (what === 'slow') speed = speed === 1 ? .2 : 1;
    if (what === 'friend') partner.root.visible = company = !company;
    mark();
  });

  partner.root.visible = company;
  boss.form(form);
  if (query.get('act') === 'all') all = true;
  if (query.has('t')) { playing = false; seek(Number(query.get('t')) || 0); } else start();
  mark();
  return {
    el,
    enter() {
      stage.footing(.69); stage.phase(form, 0);
      request = requestAnimationFrame(walk);
      // 測試與截圖用。
      Object.assign(window, { boss: { boss, standee, partner, heard, change, seek, set playing(on: boolean) { playing = on; mark(); } } });
    },
    dispose() { cancelAnimationFrame(request); boss.leave(); stage.dismiss(partner); delete (window as { boss?: unknown }).boss; },
  };
}
