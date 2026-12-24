import type { ScreenContext, ScreenView } from '../shell/types';
import { html } from '../ui/dom';
import { actions } from './actions';
import { loadOutfit, loadPuppet, loadSword, outfitsOf, puppets, swordIds } from './load';
import type { PlayOptions } from './player';
import './viewer.css';

/** 檢視頁的角色高度，公尺，和戰場上的角色一樣高。 */
const tall = 2.4;
/** 一格 0.05 秒，和總覽圖相同。 */
const frame = 50;

/**
 * 角色檢視頁：換衣服、換劍、播任何動作、逐格往前往後，站在真正的戰場裡看。
 * 往前往後都是從動作開頭重新算到那一刻，所以同一格永遠長得一樣。
 */
export async function openViewer({ stage, scope }: ScreenContext): Promise<ScreenView> {
  const query = new URLSearchParams(location.search), who = puppets().find(id => id === query.get('puppet')) ?? puppets()[0]!;
  const outfits = outfitsOf(who), swords = swordIds(), pick = (name: string, list: readonly string[]) => list.find(id => id === query.get(name)) ?? list[0]!;
  const puppet = await loadPuppet(scope, who, { outfit: pick('outfit', outfits), sword: pick('sword', swords) });
  // 腳底放高一點，下面留給按鈕。
  const home = -1.2, standee = stage.stand(puppet.standing(tall)).place(home);
  let action = actions.has(query.get('act') ?? '') ? query.get('act')! : 'idle', combo = false, at = 0, speed = 1, playing = true, last = 0, request = 0, left = false;
  const order = { outfit: 0, sword: 0 };

  /** 衝上去、連斬、跳回來，看動作之間接得順不順。 */
  const steps: readonly (readonly [string, PlayOptions])[] = [['dash', { move: 2.2 }], ['slash', {}], ['chop', {}], ['slash', {}], ['chop', {}], ['back', { move: -2.2 }]];
  const start = () => {
    puppet.player.reset();
    const next = (i: number): void => { const step = steps[i]; if (step) puppet.play(step[0], { ...step[1], on: moment => { if (moment === 'end') next(i + 1); } }); };
    if (combo) next(0); else puppet.play(action, { move: action === 'dash' ? 2.2 : 0 });
    at = 0;
  };
  const show = () => { puppet.follow(stage); puppet.draw(); standee.place(home + (left ? -1 : 1) * puppet.travel); clock.textContent = `${(at / 1000).toFixed(2)} 秒`; };
  const length = () => combo ? 2800 : actions.get(action)!.seconds * 1000 + (actions.get(action)!.spec.loop ? 0 : 500);
  const seek = (ms: number) => { start(); at = Math.max(0, ms); puppet.player.advance(at); show(); };
  const walk = (now: number) => {
    request = requestAnimationFrame(walk);
    const passed = Math.min(100, now - (last || now));
    last = now;
    if (!playing || stage.paused) return;
    if (at > length()) start();
    at += passed * speed; puppet.player.advance(passed * speed); show();
  };

  const el = html(`<div class="puppet-viewer"><div class="row" data-kind="outfit"></div><div class="row" data-kind="sword"></div><div class="row" data-kind="act"></div>
    <div class="row"><button data-do="back">上一格</button><button data-do="play">暫停</button><button data-do="next">下一格</button><button data-do="slow">慢速</button><button data-do="turn">翻面</button><output></output></div></div>`);
  const clock = el.querySelector('output')!, mark = () => {
    const now: Record<string, string | null> = { outfit: puppet.wearing, sword: puppet.holding, act: combo ? 'combo' : action };
    for (const row of el.querySelectorAll<HTMLElement>('[data-kind]')) for (const button of row.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value === now[row.dataset.kind!]));
    el.querySelector('[data-do=play]')!.textContent = playing ? '暫停' : '播放';
  };
  const change = async (kind: string, value: string) => {
    if (kind === 'act') { combo = value === 'combo'; if (!combo) action = value; seek(0); mark(); return; }
    // 連按時只套用最後一次。衣服和劍分開算，才不會互相取消。
    const which = kind === 'outfit' ? 'outfit' : 'sword', mine = ++order[which];
    if (kind === 'outfit') { const next = await loadOutfit(scope, who, value); if (mine === order.outfit) puppet.wear(next); }
    else { const next = await loadSword(scope, value); if (mine === order.sword) puppet.hold(next); }
    show(); mark();
  };
  const fill = (kind: string, items: readonly (readonly [string, string])[]) => el.querySelector(`[data-kind=${kind}]`)!.append(...items.map(([value, label]) => { const button = document.createElement('button'); button.value = value; button.textContent = label; button.onclick = () => void change(kind, value); return button; }));
  fill('outfit', outfits.map(id => [id, id])); fill('sword', swords.map(id => [id, id])); fill('act', [...[...actions.values()].map(({ id, spec }) => [id, spec.name] as const), ['combo', '連續出招']]);
  el.addEventListener('click', event => {
    const what = (event.target as HTMLElement).dataset.do;
    if (what === 'play') playing = !playing;
    if (what === 'back' || what === 'next') { playing = false; seek(at + (what === 'next' ? frame : -frame)); }
    if (what === 'slow') speed = speed === 1 ? .2 : 1;
    if (what === 'turn') { standee.face((left = !left) ? 'left' : 'right'); show(); }
    mark();
  });

  if (query.has('t')) { playing = false; seek(Number(query.get('t')) || 0); } else start();
  mark();
  return {
    el,
    enter() {
      stage.footing(.6);
      request = requestAnimationFrame(walk);
      // 測試與截圖用。
      Object.assign(window, { puppet: { puppet, standee, change, seek, set playing(on: boolean) { playing = on; mark(); }, set combo(on: boolean) { void change('act', on ? 'combo' : 'idle'); } } });
    },
    dispose() { cancelAnimationFrame(request); order.outfit++; order.sword++; stage.dismiss(standee); delete (window as { puppet?: unknown }).puppet; },
  };
}
