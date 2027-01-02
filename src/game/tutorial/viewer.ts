import { bossHealth } from '../battle/facts';
import { AidBook } from '../battle/aid';
import { rehearse } from '../battle/rehearsal';
import { defaultSetup, requestBattle, requestedBattle } from '../battle/request';
import { openBattle } from '../battle/view';
import { type Battle, type BattleSetup, type Command, createBattle, restoreBattle, resumeBattle } from '../core';
import type { ScreenContext, ScreenView } from '../shell/types';
import { Coach, type Field } from './coach';
import { type Beat, lessons, lines } from './lessons';
import { lessonOf } from './tutor';
import { rehearsal, tutorialSetup } from './setup';
import './viewer.css';

type Pair = readonly [number, number];
type Parts = Omit<Field, 'el' | 'setup' | 'aidBook'> & { hand: { picker: { tap(id: number): void } } };

/** 把手上的招播完，隊友也跟著打。 */
const rest = (battle: Battle) => { while (battle.state().busySeats.includes(0)) battle.advance(); };
const pairsOf = (battle: Battle) => battle.state().rows[0]!.hand.flatMap((_, a) => battle.previewPartners(0, a).filter(item => item.index > a).map(item => ({ pair: [a, item.index] as Pair, left: item.outside })));
/** 找出兩對，打完之後符合 want。每次都在複本上試，不動到真正的戰況。 */
function plan(battle: Battle, want: (outside: number) => boolean): Pair[] | null {
  for (const first of pairsOf(battle)) {
    const trial = restoreBattle(battle.snapshot());
    trial.command({ kind: 'pair', seat: 0, indices: first.pair });
    rest(trial);
    if (trial.options(0).pair) continue;
    const second = pairsOf(trial).find(item => want(item.left));
    if (second) return [first.pair, second.pair];
  }
  return null;
}
/** 自動打的時候，一格最多走多少規則時間（毫秒）。隊友求援只等一下子，走太大步會直接跳過。 */
const stride = 100;
/** 畫面上每一手會晚一兩格才下，差這一點也要等得到同一個結果。 */
const paces = [0, stride, stride * 2];
/** 玩家守住、隊友卻要人幫忙的一場。 */
function needing(setup: BattleSetup, seat: number, change: Parameters<typeof rehearse>[2]): Pair[] {
  for (let seed = 1; seed < 2000; seed++) {
    const trial = { ...setup, seed };
    rehearse(trial, createBattle({ ...trial, freeControl: true }), change);
    const start = () => resumeBattle(requestedBattle().resume).battle!, moves = plan(start(), outside => outside === 0);
    if (moves && paces.every(late => asks(start(), trial, seat, moves, late))) return moves;
  }
  throw Error('找不到隊友求援的一場');
}
/** 照這幾手打，每手晚 late 毫秒，隊友最後會不會求援。 */
function asks(battle: Battle, setup: BattleSetup, seat: number, moves: readonly Pair[], late: number) {
  for (const indices of moves) {
    rest(battle);
    if (late) battle.advance(late);
    if (!battle.command({ kind: 'pair', seat: 0, indices }).accepted) return false;
  }
  for (let version = 0; battle.nextIn !== null && battle.state().phase === 'play'; version++) {
    if (new AidBook({ battle, version }, setup).needs(seat)) return true;
    battle.advance();
  }
  return false;
}

/** 打到看得到這一則為止要配的對子，需要時先把戰況擺好。 */
function script(beat: Beat): { moves: Pair[]; tap?: boolean; open?: boolean; next?: boolean } {
  const setup = tutorialSetup(), start = (change: Parameters<typeof rehearse>[2]) => { rehearse(setup, createBattle({ ...setup, freeControl: true }), change); return resumeBattle(requestedBattle().resume).battle!; };
  requestBattle({ setup, practice: true });
  const best = (battle: Battle) => { const [top] = pairsOf(battle).map(({ pair }) => ({ pair, plan: battle.previewPair(0, ...pair)! })).sort((a, b) => b.plan.chain * 100 - b.plan.outside - a.plan.chain * 100 + a.plan.outside); return top!.pair; };
  const fresh = () => createBattle({ ...setup, freeControl: true }), stuck = (battle: Battle, want: (outside: number) => boolean) => plan(battle, want) ?? [];
  switch (beat) {
    case 'pick': return { moves: [] };
    case 'count': return { moves: [], tap: true };
    case 'chain': case 'guard': return { moves: [best(fresh())] };
    case 'charge': start({ seats: { 0: { charge: 20 } } }); return { moves: [] };
    case 'ward': return { moves: stuck(fresh(), outside => outside >= 1 && outside <= 3) };
    case 'aid-me': return { moves: stuck(start({ seats: { 0: { ward: false } } }), outside => outside >= 1) };
    case 'aid': return { moves: needing(setup, 1, { seats: { 1: { ward: false, charge: 0 } } }) };
    case 'aid-cut': return { moves: needing(setup, 1, { seats: { 1: { ward: false, charge: 0 } } }), open: true };
    case 'aid-other': return { moves: needing(defaultSetup, 2, { seats: { 1: { charge: 0 }, 2: { ward: false, charge: 0 }, 3: { charge: 0 } } }) };
    case 'evolve': { const battle = start({ boss: bossHealth('crab', 2).gates[0]! + 6 }), first = best(battle); battle.command({ kind: 'pair', seat: 0, indices: first }); rest(battle); return { moves: battle.options(0).pair ? [first] : [first, best(battle)], next: true }; }
  }
}

/** 用真正的戰鬥畫面當底，接上教學。`lesson=all` 是完整的教學戰，其他只教那一則，前面自動打過去。 */
export async function openViewer(context: ScreenContext): Promise<ScreenView> {
  const asked = new URLSearchParams(location.search).get('lesson') ?? '', beat = Object.hasOwn(lines, asked) ? asked as Beat : null;
  let todo = beat ? script(beat) : (requestBattle({ setup: tutorialSetup(), practice: true }), null);
  const { setup } = requestedBattle(), view = await openBattle(context);
  view.el.classList.add('lesson-view');
  let coach: Coach | null = null, unhook = () => {};
  const memory = beat ? { ...rehearsal(), seen: lessons.filter(lesson => lesson !== lessonOf(beat)) } : rehearsal();
  const reached = (parts: Parts) => {
    parts.session.speed = 1;
    // 連消只演一下子，停在正在合攏的那一格才看得清楚。
    if (beat === 'chain') setTimeout(() => parts.session.hold('view'), 60);
    view.el.dataset.lesson = beat!;
    todo = null;
  };
  /** 每格往前推一點，直到引導出現。 */
  const drive = (parts: Parts) => {
    const { session, hand, book } = parts;
    if (!todo || !coach) return;
    if (coach.guide.showing && (!todo.open || parts.rescue.seat !== null)) return reached(parts);
    if (session.holding('cast')) return session.resume('cast');
    if (coach.guide.showing) { view.el.querySelector<HTMLElement>('.mate-card.need')?.click(); return; }
    const send = (command: Command) => { session.command(command); };
    if (todo.tap) { const best = book.open && book.best(); if (best) { todo.tap = false; hand.picker.tap(session.battle.state().rows[0]!.hand[best[0]]!.id); } return; }
    if (session.shown.phase === 'end') { if (todo.next) send({ kind: 'next' }); return; }
    if (session.battle.state().busySeats.includes(0)) return;
    const [indices] = todo.moves;
    if (indices && !session.battle.options(0).pair) { todo.moves.shift(); return send({ kind: 'pair', seat: 0, indices }); }
    // 換階那一則要把這一波收掉。守不守得住都沒關係。
    if (todo.next && !indices && !session.battle.options(0).finish) send({ kind: 'finish', seat: 0 });
  };
  return {
    el: view.el,
    enter() {
      // 戰鬥會在 enter 時登記 tick。先用當格間隔決定檢視器快進速度，
      // 免得上一格很快、這一格很慢時，一步越過隊友求援的時間。
      const pace = context.stage.onFrame(gap => {
        if (todo) parts.session.speed = beat === 'chain' ? 1 : Math.min(6, stride / Math.max(1, gap));
      });
      view.enter?.();
      const parts = (window as unknown as { battle: Parts }).battle;
      const field: Field = { el: view.el, setup, session: parts.session, book: parts.book, hand: parts.hand, rescue: parts.rescue, aidBook: new AidBook(parts.session, setup), get seat() { return parts.seat; } };
      coach = new Coach(field, memory, { calm: () => context.device.calm, textures: context.device.textures });
      Object.assign(window, { coach });
      const guide = context.stage.onFrame(gap => { drive(parts); coach!.step(gap, view.el.classList.contains('starring') || parts.session.holding('deck')); });
      unhook = () => { pace(); guide(); };
    },
    leave() { unhook(); view.leave?.(); },
    dispose() { unhook(); coach?.dispose(); view.dispose?.(); },
  };
}
