import { audio } from '../audio';
import { type SeatState, type Command, describeRefusal } from '../core';
import { html, icon } from '../ui/dom';
import { battleOf } from '../bosses/battle';
import { cardImage, layers, mendTag, sealed } from './faces';
import { bosses, cardName, kinds } from './facts';
import { settings } from '../shell/settings';
import { fortArt } from './fort';
import { type Frame, type HandLayout, layoutHand, slotAt } from './layout';
import { type PairBook, standout } from './pairs';
import { Picker } from './picker';
import type { BattleSession, Cue } from './session';
import { blastOf, blown, booming, snuffed, snuffing } from './show/bombs';
import { belts, dive, FlowBed, flowOf, flowTime, mound, slides, type Zone, zoneOf } from './show/flow';
import { gatherKey, gatherMark, gatherOf, gatherSaid } from './show/gather';
import { moonKey, moonMark, moonSaid } from './show/lunar';
import { favored, forecastOf, shine } from './show/weather';
import type { Web } from './show/web';
import { casingOf, crack, jolt, linkBody, shaking, shattered, shattering } from './show/casing';

const face = (boss: Parameters<typeof cardImage>[0], color: number) => `<img src="${cardImage(boss, color)}" alt="" draggable="false">`;
type Shown = SeatState['hand'][number];
const byPower = { same: '', sword: '劍技', surge: '引雷' } as const;
/** 記下寫過的值，沒變就不碰網頁元素。28 張牌每次更新才夠快。 */
const put = (el: HTMLElement, name: string, value: string) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

/** 標記枯掉要演多久，毫秒。和 battle.css 的 wilt 一致。 */
const wilting = 1000;

export interface HandHost {
  readonly boss: Parameters<typeof cardName>[0]; notice(text: string): void; touched(): void;
  /** 牌和隊友的牌用絲連著的首領：絲結怎麼畫、會多帶動誰。 */
  readonly web?: Web | null;
  /** 配好一對時怎麼出招。沒寫就直接下給核心。 */
  send?(command: Command): boolean;
}

/** 玩家自己的一排牌：排版、標示、手勢、合攏。 */
export class Hand {
  readonly el = html(`<div class="hand" role="group" aria-label="手牌"><div class="hand-back"></div></div>`);
  readonly picker: Picker;
  layout: HandLayout;
  /** 提示的兩張牌。 */
  hint: readonly [number, number] | null = null;
  private readonly cards = new Map<number, HTMLButtonElement>();
  private readonly back = this.el.querySelector<HTMLElement>('.hand-back')!;
  private frame: Frame = { width: 844, height: 390, left: 18, right: 18, bottom: 14 };
  private active = 0;
  private pointer: { id: number; card: number; x: number; y: number } | null = null;
  private lastUp = -1e9;
  private keys = false;
  private moving = false;
  /** 這一波留著的標記已經爆開了。 */
  private blasted = false;
  /** 流沙正在移動：停下來之前範圍留著，牌陣也先不重排。rest 是這一招已經播完，停下來就接著重排。 */
  private flowing: { readonly zone: Zone; readonly timer: number; readonly extras: readonly Element[]; rest: boolean } | null = null;
  /** 上次畫的牌序。 */
  private order: readonly number[] = [];
  /** 這一招的流沙帶走了幾張、往哪邊。沒有移動是 null。 */
  flowed: { readonly count: number; readonly way: -1 | 1 } | null = null;
  private readonly sand: FlowBed;
  dirty = true;
  /** 上次響過選牌聲的那張。 */
  private heard: number | null = null;

  constructor(private readonly session: BattleSession, private readonly book: PairBook, private seat: number, private readonly host: HandHost) {
    this.layout = layoutHand(18, 6, this.frame);
    this.sand = new FlowBed(host.boss);
    if (flowOf(host.boss)) { this.back.after(this.sand.bed); this.el.append(this.sand.rim); }
    const core = () => session.battle.state().rows[this.seat]!, at = (id: number) => core().hand.findIndex(card => card.id === id);
    this.picker = new Picker({
      has: id => this.selectable && at(id) >= 0,
      can: (first, second) => this.book.partners(at(first)).includes(at(second)),
      print: () => book.print,
      commit: (first, second) => (host.send ?? (command => session.command(command)))({ kind: 'pair', seat: this.seat, indices: [at(first), at(second)] }),
      changed: () => {
        const { pick } = this.picker;
        if (pick !== null && pick !== this.heard) audio.play('select');
        this.heard = pick;
        this.dirty = true; host.touched();
      },
    });
    this.listen();
  }

  private get shown() { return this.session.shown.rows[this.seat]!; }
  /** 這一波還能配對。出招途中也可以先選好下一張。 */
  private get selectable() {
    const state = this.session.battle.state(), row = state.rows[this.seat]!;
    return state.phase === 'play' && row.state === 'free' && row.pairs > 0 && !state.rows[this.seat]!.hand.every(card => card.mark?.locked);
  }

  /** 視窗大小或張數變了。出招途中不重排，合攏才看得清楚，等播完再重新置中。 */
  fit(frame = this.frame) {
    this.frame = frame;
    if (!this.moving) this.layout = layoutHand(this.shown.hand.length, this.shown.defense, frame);
    this.dirty = true;
  }

  private reset() {
    this.still(); this.order = []; this.flowed = null;
    for (const card of this.cards.values()) card.remove();
    // 換人、換波時，還在往下掉的炸彈不能落在別人的牌上。
    for (const el of this.el.querySelectorAll('.snuffed, .shatter')) el.remove();
    this.cards.clear();
    this.moving = this.blasted = false; this.hint = null; this.active = 0; this.pointer = null;
    this.picker.clear();
    this.fit();
  }

  /** 換成操作另一席。她正在出招就等播完再排版。 */
  take(seat: number) {
    this.seat = seat;
    this.reset();
    this.moving = this.session.acting.has(seat);
    this.settled();
    this.el.classList.remove('swap');
    void this.el.offsetWidth;
    this.el.classList.add('swap');
  }

  cue(cue: Cue) {
    if (cue.kind === 'wave') {
      this.reset();
      this.deal();
    } else if (cue.kind === 'step' && cue.step.kind === 'loss') this.blast(cue.step.extra[this.seat] ?? 0);
    else if (cue.kind !== 'control' && cue.kind !== 'end' && cue.entry.type === 'move' && cue.entry.seat === this.seat) {
      if (cue.kind === 'act') { this.still(); this.flowed = null; this.hint = null; this.moving = true; }
      if (cue.kind === 'windup') for (const { id } of cue.step.cards) this.cards.get(id)?.classList.add('rise');
      if (cue.kind === 'step' && cue.step.kind === 'hit') { this.broken = 0; for (const { id } of cue.step.cards) this.burst(id); if (this.broken) audio.play('ice-counter', { level: .8 }); }
      if (cue.kind === 'step' && cue.step.kind === 'shift') this.flow();
      if (cue.kind === 'rest') { if (this.flowing) this.flowing.rest = true; else { this.moving = false; this.fit(); } }
      this.dirty = true;
    }
  }

  /** 戰況整個換過，照現在的重擺。選起來的那張還在手上就留著。 */
  sync() {
    const { pick } = this.picker, core = this.session.battle.state().rows[this.seat]!.hand;
    this.reset(); this.settled();
    if (pick !== null && this.selectable && core.some(card => card.id === pick)) this.picker.tap(pick);
  }

  /** 牌由首領那邊依序飛進來。 */
  deal() {
    // 前一次還沒發完也從頭來。
    this.settled();
    this.el.classList.add('deal');
    this.render();
    void this.el.offsetWidth;
    [...this.cards.values()].forEach((card, i) => card.style.setProperty('--wait', i * 16 + 'ms'));
    this.el.classList.remove('deal');
    this.el.classList.add('dealt');
  }
  settled() { this.el.classList.remove('dealt'); }

  /** 收招扣血的那一刻：還留著的標記全部爆開，前幾顆寫扣幾血，加起來就是核心算的 points。 */
  private blast(points: number) {
    if (!this.session.shown.boss) return;
    let order = 0;
    for (const { id, mark } of this.shown.hand) {
      const look = blastOf(this.host.boss, mark?.icon), card = this.cards.get(id);
      if (!look || !card) continue;
      const el = blown(look, order < points ? 1 : 0, order++);
      card.append(el);
      setTimeout(() => el.remove(), booming + order * 90);
    }
    if (order) this.blasted = this.dirty = true;
  }
  /** 有會爆的標記的牌被打掉：標記熄滅，掉下去。 */
  private snuff(card: HTMLElement) {
    const look = blastOf(this.host.boss, card.dataset.seal);
    if (!look) return;
    const el = snuffed(look), [x, y] = look.at;
    el.style.translate = card.style.translate;
    el.style.setProperty('--x', x + '%'); el.style.setProperty('--y', y + '%');
    this.el.append(el);
    setTimeout(() => el.remove(), snuffing);
  }

  /** 同一刻碎開的第幾張。 */
  private broken = 0;
  /** 封住的牌被打掉：冰當場碎開，蓋在牌上面。 */
  private shatter(card: HTMLElement) {
    const casing = casingOf(this.host.boss, card.dataset.seal);
    if (!casing) return;
    const el = shattered(casing, this.broken++);
    el.style.translate = card.style.translate;
    card.querySelector('.seal')?.remove();
    this.el.append(el);
    setTimeout(() => el.remove(), shattering + 140);
  }
  /** 點了封住的牌：搖一下，說怎麼打破。原本選起來的那張留著。 */
  private locked(id: number): boolean {
    const card = this.shown.hand.find(card => card.id === id), el = this.cards.get(id);
    if (!card?.mark?.locked || !casingOf(this.host.boss, card.mark.icon) || !el) return false;
    this.host.notice(describeRefusal('card-locked'));
    el.classList.remove('nope'); el.querySelector('.jolt')?.remove();
    void el.offsetWidth;
    const lines = jolt();
    el.classList.add('nope'); el.append(lines);
    setTimeout(() => { if (lines.isConnected) el.classList.remove('nope'); lines.remove(); }, shaking);
    return true;
  }

  private burst(id: number) {
    const card = this.cards.get(id);
    if (!card) return;
    this.snuff(card); this.shatter(card);
    this.cards.delete(id);
    // 還在搖頭的冰封牌也要照樣碎開。
    card.classList.remove('rise', 'nope'); card.querySelector('.jolt')?.remove();
    card.classList.add('burst');
    card.inert = true;
    setTimeout(() => card.remove(), 320);
  }

  /** 第一對打完，流沙帶著上面的牌往箭頭方向移一格。這時戰況已經換成新的牌序，標記也拿掉了。 */
  private flow() {
    const { host: { boss }, layout, shown: { hand } } = this, flow = flowOf(boss), now = new Map(hand.map((card, i) => [card.id, i]));
    if (!flow || this.el.hidden) return;
    const before = this.order.filter(id => now.has(id)), on = before.flatMap((id, i) => flow.ways[this.cards.get(id)?.dataset.seal ?? ''] ? [i] : []);
    // 只剩一張就不會動，標記直接收掉。
    if (on.length < 2 || before.length !== hand.length) return;
    const zone: Zone = { from: on[0]!, to: on.at(-1)!, way: flow.ways[this.cards.get(before[on[0]!]!)!.dataset.seal!]! }, calm = settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches, time = flowTime(this.session.speed), extras: Element[] = [];
    this.flowed = { count: on.length, way: zone.way };
    this.el.classList.add('flows'); this.el.classList.toggle('calm', calm);
    this.el.style.setProperty('--flow', time + 'ms');
    this.flowing = { zone, extras, rest: false, timer: window.setTimeout(() => { this.still(); this.dirty = true; }, time) };
    audio.play('sand', { level: .45 });
    this.render();
    if (calm) return;
    extras.push(...belts(boss, layout, zone));
    for (const i of on) {
      const id = before[i]!, card = this.cards.get(id)!, to = now.get(id)!;
      card.classList.add('flowing');
      if (slides(layout, i, to)) continue;
      const a = slotAt(layout, i), b = slotAt(layout, to);
      dive(card, layout, a, b, zone.way, time);
      extras.push(mound(layout, a, zone.way, 0), mound(layout, b, -zone.way, time * .34));
    }
    this.el.append(...extras);
  }
  /** 流沙停下來：收掉沙，把牌陣重排好。還沒停就有新的動作時也直接走到這裡。 */
  private still() {
    const { flowing } = this;
    if (!flowing) return;
    this.flowing = null;
    clearTimeout(flowing.timer);
    for (const el of flowing.extras) el.remove();
    this.el.classList.remove('flows', 'calm');
    for (const card of this.cards.values()) { card.classList.remove('flowing'); for (const move of card.getAnimations()) if (!(move instanceof CSSTransition)) move.cancel(); }
    this.line();
    if (flowing.rest) { this.moving = false; this.fit(); }
  }
  /** 網頁裡的順序跟著牌序，螢幕閱讀器才會照新的順序唸。拿著鍵盤焦點的那張要接回去。 */
  private line() {
    const held = document.activeElement, cards = this.shown.hand.flatMap(({ id }) => this.cards.get(id) ?? []);
    if (cards.every((card, i) => !i || cards[i - 1]!.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
    this.sand.rim.before(...cards);
    void this.el.offsetWidth;
    if (held instanceof HTMLElement && held !== document.activeElement && this.el.contains(held)) held.focus({ preventScroll: true });
  }

  render() {
    this.dirty = false;
    const { shown: { hand, defense }, layout, picker, book } = this, { pick, target } = picker;
    const css = this.el.style;
    css.setProperty('--cw', layout.cw + 'px'); css.setProperty('--ch', layout.ch + 'px');
    css.left = layout.x + 'px'; css.top = layout.y + 'px'; css.width = layout.w + 'px'; css.height = layout.h + 'px';
    this.drawBack(defense, hand.length);
    const zone = this.flowing?.zone ?? zoneOf(this.host.boss, hand);
    this.sand.render(layout, zone);
    this.el.classList.toggle('flow-idle', !!zone && zone.from === zone.to);
    this.order = hand.map(({ id }) => id);
    // 標示用核心的位置查，畫面還在播上一招時不標。
    const core = this.session.battle.state().rows[this.seat]!.hand, live = book.open && !this.moving;
    const first = pick === null || !live ? -1 : core.findIndex(card => card.id === pick);
    const partners = first < 0 ? [] : book.partners(first).map(index => ({ index, preview: book.peek(first, index) }));
    const best = standout(partners), known = new Map(partners.map(item => [core[item.index]!.id, item]));
    const plan = target !== null && first >= 0 ? book.read(first, core.findIndex(card => card.id === target)) : null;
    const stays = plan && new Set(plan.hand.map(card => card.id));
    this.active = Math.min(this.active, Math.max(0, hand.length - 1));
    const { marks } = battleOf(this.host.boss).mechanic ?? {}, over = layers(this.host.boss, hand);
    // 爆過的標記不再畫出來。這一波已經結束才接手的，看到的也是爆完的樣子。
    const spent = this.blasted || this.session.shown.phase === 'end' && this.session.shown.boss > 0;
    const sky = forecastOf(this.host.boss, this.session.shown)?.now;
    const fresh = hand.some(({ id }) => !this.cards.has(id));
    hand.forEach((card, index) => {
      const el = this.cards.get(card.id) ?? this.make(card);
      const [x, y] = slotAt(layout, index), place = `${x}px ${y}px`;
      if (el.style.translate !== place) el.style.translate = place;
      const item = known.get(card.id), chain = item?.preview?.chain ?? 0, by = item?.preview?.by ?? 'same';
      const look = ['hc'];
      if (el.classList.contains('rise')) look.push('rise');
      if (el.classList.contains('nope')) look.push('nope');
      if (this.flowing && el.classList.contains('flowing')) look.push('flowing');
      if (card.id === pick) look.push('pick');
      if (picker.mode === 'drag' && card.id === pick) look.push('drag');
      if (plan) look.push(stays!.has(card.id) ? 'dim' : 'gone', ...card.id === target ? ['aim'] : []);
      else if (item) { look.push('lit'); if (item.index === best) look.push('best'); }
      else if (first >= 0 && card.id !== pick) look.push('dim');
      if (this.hint?.includes(card.id) && !plan) look.push('hint');
      const gathered = item && !plan && item.preview?.gathered, way = gathered ? gatherOf(this.host.boss) : undefined, lunar = item && !plan ? item.preview?.moon : undefined;
      const casing = casingOf(this.host.boss, card.mark?.icon), breaking = !!casing && !!plan && !stays!.has(card.id), freed = item && !plan ? item.preview?.freed ?? 0 : 0;
      if (casing) look.push('cased');
      if (freed) look.push('frees');
      const layer = String(over[index] ?? '');
      shine(el, sky, card.color);
      if (layer) { look.push('marked'); if (el.style.getPropertyValue('--over') !== layer) el.style.setProperty('--over', layer); }
      put(el, 'class', look.join(' '));
      // 記號會在牌還在手上時消失（流沙移動後、枯萎、破冰），每次都照現在的樣子。
      const { web } = this.host, knot = web?.knot(card.id);
      const gone = spent && !!blastOf(this.host.boss, card.mark?.icon), seal = web ? knot?.key ?? '' : gone ? '' : card.mark?.icon ?? '';
      if ((el.dataset.seal ?? '') !== seal) {
        const before = el.querySelector('.seal');
        // 標記自己不見、牌還在手上，就是枯了。
        if (before && !seal && marks?.[el.dataset.seal!]?.wilt) { before.className = 'wilt'; setTimeout(() => before.remove(), wilting); } else before?.remove();
        el.dataset.seal = seal;
        if (seal) el.append(html(knot?.html ?? sealed(this.host.boss, seal)));
      }
      crack(el, casing, breaking, marks?.[seal]?.image);
      const more = web && item && !plan && pick !== null ? web.more(pick, item.preview) : [];
      const mark = item && !plan ? `${more.join('+')}/${chain}/${by}/${item.index === best ? 1 : 0}/${item.preview?.heal ?? 0}/${freed}/${layout.cw < 50}/${gatherKey(gathered || undefined)}${moonKey(lunar)}` : plan?.heal && card.id === target ? `heal/${plan.heal}` : '';
      if (el.dataset.mark !== mark) {
        el.dataset.mark = mark;
        el.querySelectorAll('.link, .art, .mend, .gather, .pull').forEach(node => node.remove());
        const heal = item && !plan ? item.preview?.heal : mark && plan?.heal;
        if (heal) el.append(html(mendTag(this.host.boss, heal)));
        if (way && gathered) el.append(html(gatherMark(way, gathered)));
        if (lunar) el.append(html(moonMark(this.host.boss, lunar)));
        if (web && more.length) el.append(html(web.moreMark(more)));
        if (mark && !plan) el.append(html(`<span class="link ${chain >= 3 ? 'hot' : ''}">${linkBody(this.host.boss, chain, freed, layout.cw)}</span>`));
        if (mark && !plan && by !== 'same') el.append(html(`<span class="art" data-by="${by}">${icon(by === 'sword' ? 'sword' : 'thunder')}</span>`));
      }
      put(el, 'aria-label', [cardName(this.host.boss, card.color), `第 ${index + 1} 張，共 ${hand.length} 張`, index < defense ? '框內' : '框外', favored(sky, card.color) && '威力上升',
        web ? knot?.say : !gone && card.mark?.label, casing && (breaking ? '這一招會破' : '不能直接配'), card.id === pick && '已選取', item && (chain ? `可以配，打 ${chain} 連` : '可以配'), item && byPower[by] && '靠' + byPower[by],
        item && item.index === best && '最高', freed && `破冰 ${freed} 張`, way && gathered && gatherSaid(way, gathered), lunar && moonSaid(lunar), web?.moreSaid(more), item?.preview?.heal && `會讓${bosses[this.host.boss].short}回 ${item.preview.heal} 血`, first >= 0 && !item && card.id !== pick && '不能配', this.hint?.includes(card.id) && '提示'].filter(Boolean).join('，'));
      put(el, 'aria-pressed', String(card.id === pick));
      put(el, 'tabindex', index === this.active ? '0' : '-1');
      put(el, 'data-slot', String(index));
    });
    const ids = new Set(hand.map(card => card.id));
    for (const [id, el] of this.cards) if (!ids.has(id)) { this.cards.delete(id); el.remove(); }
    // 換人操作時重新拿出來的，可能是流沙移過的牌，不能照代號排。
    if (fresh) this.line();
    // 打掉的牌若正好拿著鍵盤焦點，交給同一個位置補上來的那張。
    if (this.keys && !this.moving && live && document.activeElement === document.body) this.focusCard(this.active);
  }

  private make(card: Shown) {
    const el = html<HTMLButtonElement>(`<button class="hc" data-id="${card.id}" data-kind="${kinds[card.color]}"><span class="face">${face(this.host.boss, card.color)}</span></button>`);
    this.cards.set(card.id, el);
    // 網頁順序也照牌序，螢幕閱讀器才會依序唸。
    const next = [...this.cards.keys()].find(id => id > card.id);
    this.el.insertBefore(el, next === undefined ? null : this.cards.get(next)!);
    return el;
  }

  private backKey = '';
  /** 防禦框、空格，以及上排接到下排的繩帶。 */
  private drawBack(defense: number, count: number) {
    const { cw, per, rows, w } = this.layout, safe = count <= defense;
    const key = [cw, per, rows, w, defense, safe].join();
    if (key === this.backKey) return;
    this.backKey = key;
    this.back.innerHTML = fortArt(this.layout, defense, safe);
  }

  // ── 手勢 ──
  private point(event: PointerEvent) {
    const box = this.el.getBoundingClientRect(), scale = box.width / this.el.offsetWidth || 1;
    return { x: (event.clientX - box.left) / scale, y: (event.clientY - box.top) / scale };
  }
  private under(event: PointerEvent): number | null {
    // 牌正在滑動時，玩家瞄準的是眼睛看到的位置，所以量牌現在在哪，不用排版的終點算。
    let found: number | null = null, nearest = Infinity;
    for (const [id, card] of this.cards) {
      const box = card.getBoundingClientRect(), dx = Math.max(box.left - event.clientX, 0, event.clientX - box.right), dy = Math.max(box.top - event.clientY, 0, event.clientY - box.bottom);
      // 間隙算在旁邊那張牌上，手指偏一點仍點得到。
      const gap = Math.hypot(dx, dy);
      if (gap < nearest && gap <= box.width * .12) { nearest = gap; found = id; }
    }
    return found;
  }
  private listen() {
    const { el, picker } = this;
    el.addEventListener('pointerdown', event => {
      this.keys = false;
      // 只認第一根手指，其他手指的按下、移動、放開都不理。
      if (this.pointer || event.button > 0) return;
      const id = this.under(event);
      if (id === null) return;
      this.pointer = { id: event.pointerId, card: id, x: event.clientX, y: event.clientY };
      try { el.setPointerCapture(event.pointerId); } catch { /* 指標已經離開，後面會收到取消 */ }
      this.active = this.shown.hand.findIndex(card => card.id === id);
      const why = this.blocked();
      if (why) this.host.notice(why); else if (this.locked(id)) return void (this.pointer = null);
      picker.down(id);
    });
    el.addEventListener('pointermove', event => {
      if (!this.pointer) { if (event.pointerType === 'mouse') picker.hover(this.under(event)); return; }
      if (event.pointerId !== this.pointer.id) return;
      const over = this.under(event), far = Math.hypot(event.clientX - this.pointer.x, event.clientY - this.pointer.y) > 10;
      // 隊友可能讓牌移位，所以記牌的代號，位置當下再查。
      const { card } = this.pointer, slot = this.shown.hand.findIndex(item => item.id === card);
      if (slot >= 0) this.active = slot;
      picker.move(over, far && over !== card);
      if (picker.mode === 'drag') {
        const { x, y } = this.point(event), [left, top] = slotAt(this.layout, this.active);
        // 拿著的牌放在手指旁邊，才不會蓋住要配的那張，也不會躲到預覽後面。靠左緣時換到右邊。
        const { cw, ch } = this.layout, beside = x < cw * 1.6 ? .75 : -1.75;
        el.style.setProperty('--dx', x - left + cw * beside + 'px');
        el.style.setProperty('--dy', y - top - ch * .5 + 'px');
      }
    });
    el.addEventListener('pointerup', event => {
      // 點到封住的牌時按下就處理完了，放開後跟著來的點擊也不能再算一次。
      this.lastUp = performance.now();
      if (event.pointerId !== this.pointer?.id) return;
      this.pointer = null;
      picker.up();
    });
    const stop = (event: PointerEvent) => { if (event.pointerId === this.pointer?.id) this.abort(); };
    el.addEventListener('pointercancel', stop);
    el.addEventListener('lostpointercapture', stop);
    el.addEventListener('pointerleave', () => { if (!this.pointer) picker.hover(null); });
    el.addEventListener('contextmenu', event => event.preventDefault());
    // 指標的點擊已經在放開時處理，這裡只收鍵盤和螢幕閱讀器送來的。
    el.addEventListener('click', event => {
      const card = (event.target as Element).closest<HTMLElement>('.hc');
      if (!card || event.detail && performance.now() - this.lastUp < 600) return;
      const why = this.blocked();
      if (why) this.host.notice(why); else if (this.locked(Number(card.dataset.id))) return;
      picker.tap(Number(card.dataset.id));
    });
    el.addEventListener('focusin', event => {
      const card = (event.target as Element).closest<HTMLElement>('.hc');
      if (!card || this.pointer || !this.keys) return;
      this.active = Number(card.dataset.slot);
      picker.hover(Number(card.dataset.id));
      this.dirty = true;
    });
  }
  /** 點了牌卻不能選的原因。 */
  private blocked(): string | null {
    const { phase, rows } = this.session.battle.state(), row = rows[this.seat]!;
    return phase !== 'play' ? null : row.state === 'offer' ? '這波配完了' : row.state === 'ready' ? '這一波已經收招' : null;
  }
  abort() { if (this.pointer) { this.pointer = null; this.picker.cancel(); } }

  /** 方向鍵移動，傳回有沒有用到這個鍵。 */
  key(event: KeyboardEvent): boolean {
    this.keys = true;
    const { per } = this.layout, count = this.shown.hand.length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -per, ArrowDown: per }[event.key];
    if (!step || !count) return false;
    const inside = this.el.contains(document.activeElement), next = this.active + step;
    this.focusCard(!inside ? this.active : next >= 0 && next < count ? next : Math.abs(step) === 1 ? (next + count) % count : this.active);
    return true;
  }
  private focusCard(index: number) {
    const id = this.shown.hand[index]?.id;
    if (id !== undefined) this.cards.get(id)?.focus({ preventScroll: true });
  }
}
