import './battle.css';
import { createBattle, describeRefusal, type PairPreview, resumeBattle } from '../core';
import { html, icon } from '../ui/dom';
import type { ScreenContext, ScreenView } from '../shell/types';
import { Actions } from './actions';
import { BossBar } from './boss-bar';
import { debugging } from './debug';
import { bosses, heroes, standing } from './facts';
import { Hand } from './hand';
import { PairBook } from './pairs';
import { Rail } from './rail';
import { rehearse } from './rehearsal';
import { requestedBattle } from './request';
import { BattleSession, type Cue } from './session';
import { type Actors, StandIns } from './stand-ins';

/** 每格花在預先試算配對的時間（毫秒）。留大半格給畫面。 */
const thinking = 5;
/** 首領出招、牌飛進來的時間（毫秒）。點一下就跳過。 */
const castTime = 900;

export function openBattle({ nav, stage, device }: ScreenContext): ScreenView {
  const { setup, resume } = requestedBattle(), seat = Math.max(0, setup.seats.findIndex(item => !item.cpu)), { boss } = setup;
  const session = new BattleSession((resume && resumeBattle(resume).battle) || createBattle(setup)), book = new PairBook(session, seat);
  const el = html(`<div class="battle"><div class="tray"></div>
    <div class="tools"><button class="plate" data-act="hint" aria-label="提示一組好配對">${icon('hint')}</button><button class="plate" data-act="leave" aria-label="離開戰鬥">${icon('back')}</button></div>
    <p class="note toast" hidden></p><p class="sr" role="status"></p><i class="probe"></i></div>`);
  const find = <T extends HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const toast = find('.toast'), status = find('.sr'), tray = find('.tray'), probe = find('.probe');

  let toastTimer = 0;
  const say = (text: string) => { if (status.textContent !== text) status.textContent = text; };
  const notice = (text: string, spoken = text) => {
    toast.textContent = text; toast.hidden = false;
    say(spoken);
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 1800);
  };

  const hand = new Hand(session, book, seat, { boss, notice, touched: () => { idle = 0; } });
  const actors: Actors = new StandIns(setup, seat, device.calm), rail = new Rail(boss);
  const foe = new BossBar(boss, setup.seats.length, open => { if (open) session.hold('deck'); else session.resume('deck'); });
  const actions = new Actions(session.battle, seat, command => {
    if (session.command(command)) render(); else notice(describeRefusal(session.battle.refusal(command) ?? 'busy'));
  }, () => nav.back());
  el.prepend(actors.el);
  tray.after(foe.el, rail.el, hand.el, actions.el);

  // 首領外觀的階段：出招當波看這一招，結算換階後看下一招。
  let form = session.shown.attack.form, ended = false, cast = 0, idle = 0, wantHint = false, spoken: PairPreview | null = null, taught = false;

  const measure = () => {
    if (!el.isConnected || !el.clientWidth) return;
    const { paddingLeft, paddingRight, paddingBottom } = getComputedStyle(probe);
    hand.fit({ width: el.clientWidth, height: el.clientHeight, left: parseFloat(paddingLeft), right: parseFloat(paddingRight), bottom: parseFloat(paddingBottom) });
    actors.place(hand.layout, el.clientWidth);
    tray.style.cssText = `top:${hand.layout.rail}px;width:${hand.layout.right + 12}px`;
    toast.style.top = hand.layout.rail + 1 + 'px';
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(el);

  const skipCast = () => { if (session.holding('cast')) { cast = 0; session.resume('cast'); hand.settled(); hand.dirty = true; } };
  const results = (cue: Extract<Cue, { kind: 'end' }>) => {
    const { shown } = session, fallen = shown.rows.filter(row => !row.health).length, loss = shown.rows[seat]!.loss;
    const text = !shown.boss ? '討伐成功！' : fallen ? '有人倒下了' : loss ? `受傷 −${loss}` : '守住了！';
    ended = true;
    actors.shout(text, !shown.boss || !fallen && !loss ? 'good' : 'bad');
    say(`第 ${cue.entry.report.wave} 波結束，${text}。首領剩 ${shown.boss} 血`);
    if (!shown.boss) session.hold('won');
  };

  session.on(cue => {
    hand.cue(cue);
    actors.cue(cue);
    if (cue.kind === 'wave') {
      const { state } = cue.entry;
      form = state.attack.form; ended = false; wantHint = false; cast = device.calm ? 200 : castTime;
      say(`第 ${state.wave} 波，${bosses[boss].name}${state.attack.title}，你有 ${state.rows[seat]!.hand.length} 張牌`);
    } else if (cue.kind === 'end') results(cue);
    else if (cue.kind === 'step') {
      if (cue.step.kind === 'evolve') { form = cue.step.to; actors.shout(bosses[boss].forms[form]!, 'boss'); }
    } else if (cue.kind === 'rest' && cue.entry.seat === seat) {
      const hits = cue.entry.steps.filter(step => step.kind === 'hit').length, now = standing(setup, session.shown, seat);
      if (hits) say(`${hits} 連，${now.safe ? '守住了' : `還差 ${now.outside} 張守住`}。首領剩 ${session.shown.boss} 血`);
    } else if (cue.kind === 'act' && cue.entry.seat !== seat && cue.entry.act === 'aid') say(`${heroes[setup.seats[cue.entry.by]!.hero].name}援護`);
    hand.dirty = true;
  });

  const giveHint = () => {
    const best = book.best();
    if (best === undefined) return;
    wantHint = false;
    if (!best) return notice(book.open ? '沒有能配的牌' : '等這一招播完');
    const cards = session.battle.state().rows[seat]!.hand;
    hand.hint = [cards[best[0]]!.id, cards[best[1]]!.id];
    if (hand.picker.pick !== hand.hint[0]) { hand.picker.clear(); hand.picker.tap(hand.hint[0]); }
    hand.dirty = true;
  };
  find('[data-act=hint]').onclick = () => { if (book.open) { wantHint = true; giveHint(); } else notice('現在不用配牌'); };
  find('[data-act=leave]').onclick = () => nav.back();

  const render = () => {
    hand.render();
    const { shown } = session, now = standing(setup, shown, seat), { pick, target } = hand.picker, cards = session.battle.state().rows[seat]!.hand;
    const at = (id: number) => cards.findIndex(card => card.id === id);
    const plan = pick !== null && target !== null && book.open ? book.read(at(pick), at(target)) : null;
    if (plan || pick !== null) toast.hidden = true;
    rail.render(shown, seat, now, hand.layout, plan);
    if (plan !== spoken) { spoken = plan; if (plan) say(Rail.describe(boss, plan)); }
    foe.render(shown, form);
    actors.render(shown, form);
    actions.render(shown, now, ended);
    hand.el.inert = ended;
    // 打贏了就沒有下一招，也不用再守。
    el.classList.toggle('won', ended && !shown.boss);
    el.dataset.form = String(form);
    el.dataset.state = ended ? 'end' : session.holding('cast') ? 'cast' : book.open ? 'pick' : 'wait';
    find('[data-act=hint]').classList.toggle('call', el.dataset.state === 'pick' && idle > 9000 && pick === null);
  };

  let request = 0, last = 0;
  const timing: number[] = [];
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    const gap = Math.min(250, Math.max(0, now - last)), begun = performance.now();
    last = now;
    // 轉成直拿、切到背景時，舞台會停：規則時間跟著停，進行中的手勢作廢。
    if (stage.paused) { hand.abort(); return; }
    if (cast > 0 && (cast -= gap) <= 0) skipCast();
    session.tick(gap);
    idle += gap;
    if (book.turned()) { hand.picker.sync(); hand.dirty = true; }
    const { pick } = hand.picker, first = pick === null ? null : session.battle.state().rows[seat]!.hand.findIndex(card => card.id === pick);
    if (!session.holding('cast') && book.work(thinking, first) && first !== null) hand.dirty = true;
    if (wantHint) giveHint();
    if (!taught && session.shown.wave === 1 && el.dataset.state === 'pick') { taught = true; if (pick === null) notice('點一張牌，再點發亮的牌', status.textContent!); }
    if (hand.dirty || idle > 9000 && idle - gap <= 9000) render();
    timing.push(performance.now() - begun);
    if (timing.length > 600) timing.shift();
  };

  // Esc 先收掉眼前的東西，不直接離開戰鬥。方向鍵選牌，Enter 或空白鍵確認。
  const keydown = (event: KeyboardEvent) => {
    if (el.closest('[inert]')) return;
    if (event.key === 'Escape') {
      event.stopImmediatePropagation();
      if (foe.showing) foe.close(); else hand.picker.clear();
      return;
    }
    if (foe.showing) { if (event.key === 'Tab') event.preventDefault(); return; }
    skipCast();
    if (hand.key(event)) event.preventDefault();
  };
  const press = () => { idle = 0; skipCast(); };
  const background = () => { if (document.hidden) hand.abort(); };

  return {
    el,
    enter() {
      addEventListener('keydown', keydown, { capture: true });
      el.addEventListener('pointerdown', press, { capture: true });
      document.addEventListener('visibilitychange', background);
      addEventListener('blur', background);
      measure();
      session.start();
      last = performance.now();
      request = requestAnimationFrame(frame);
      if (debugging()) Object.assign(window, { battle: { session, book, hand, timing, seat, rehearse: (change: Parameters<typeof rehearse>[2]) => rehearse(setup, session.battle, change) } });
    },
    leave() { cancelAnimationFrame(request); hand.abort(); },
    dispose() {
      cancelAnimationFrame(request);
      clearTimeout(toastTimer);
      sizes.disconnect();
      removeEventListener('keydown', keydown, { capture: true });
      document.removeEventListener('visibilitychange', background);
      removeEventListener('blur', background);
      hand.picker.clear();
    },
  };
}
