import type { SeatState } from '../core';
import { assets, assetUrl } from '../shell/catalog';
import { html, icon } from '../ui/dom';
import { cardName, kinds } from './facts';
import { type Frame, type HandLayout, layoutHand, slotAt } from './layout';
import { type PairBook, standout } from './pairs';
import { Picker } from './picker';
import type { BattleSession, Cue } from './session';

const face = (color: number) => `<img src="${assetUrl(assets.get('cards/' + kinds[color])!, 'full')}" alt="" draggable="false">`;
type Shown = SeatState['hand'][number];
const byPower = { same: '', sword: '劍技', surge: '引雷' } as const;
/** 記下寫過的值，沒變就不碰網頁元素。28 張牌每次更新才夠快。 */
const put = (el: HTMLElement, name: string, value: string) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

export interface HandHost { readonly boss: Parameters<typeof cardName>[0]; notice(text: string): void; touched(): void }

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
  dirty = true;

  constructor(private readonly session: BattleSession, private readonly book: PairBook, private readonly seat: number, private readonly host: HandHost) {
    this.layout = layoutHand(18, 6, this.frame);
    const core = () => session.battle.state().rows[seat]!, at = (id: number) => core().hand.findIndex(card => card.id === id);
    this.picker = new Picker({
      has: id => this.selectable && at(id) >= 0,
      can: (first, second) => this.book.partners(at(first)).includes(at(second)),
      print: () => book.print,
      commit: (first, second) => this.session.command({ kind: 'pair', seat, indices: [at(first), at(second)] }),
      changed: () => { this.dirty = true; host.touched(); },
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

  cue(cue: Cue) {
    if (cue.kind === 'wave') {
      for (const card of this.cards.values()) card.remove();
      this.cards.clear();
      this.moving = false; this.hint = null; this.active = 0;
      this.picker.clear();
      this.fit();
      this.deal();
    } else if (cue.kind !== 'control' && cue.kind !== 'end' && cue.entry.type === 'move' && cue.entry.seat === this.seat) {
      if (cue.kind === 'act') { this.hint = null; this.moving = true; }
      if (cue.kind === 'windup') for (const { id } of cue.step.cards) this.cards.get(id)?.classList.add('rise');
      if (cue.kind === 'step' && cue.step.kind === 'hit') for (const { id } of cue.step.cards) this.burst(id);
      if (cue.kind === 'rest') { this.moving = false; this.fit(); }
      this.dirty = true;
    }
  }

  /** 牌由首領那邊依序飛進來。 */
  private deal() {
    this.el.classList.add('deal');
    this.render();
    void this.el.offsetWidth;
    [...this.cards.values()].forEach((card, i) => card.style.setProperty('--wait', i * 16 + 'ms'));
    this.el.classList.remove('deal');
    this.el.classList.add('dealt');
  }
  settled() { this.el.classList.remove('dealt'); }

  private burst(id: number) {
    const card = this.cards.get(id);
    if (!card) return;
    this.cards.delete(id);
    card.classList.remove('rise');
    card.classList.add('burst');
    card.inert = true;
    setTimeout(() => card.remove(), 320);
  }

  render() {
    this.dirty = false;
    const { shown: { hand, defense }, layout, picker, book } = this, { pick, target } = picker;
    const css = this.el.style;
    css.setProperty('--cw', layout.cw + 'px'); css.setProperty('--ch', layout.ch + 'px');
    css.left = layout.x + 'px'; css.top = layout.y + 'px'; css.width = layout.w + 'px'; css.height = layout.h + 'px';
    this.drawBack(defense, hand.length);
    // 標示用核心的位置查，畫面還在播上一招時不標。
    const core = this.session.battle.state().rows[this.seat]!.hand, live = book.open && !this.moving;
    const first = pick === null || !live ? -1 : core.findIndex(card => card.id === pick);
    const partners = first < 0 ? [] : book.partners(first).map(index => ({ index, preview: book.peek(first, index) }));
    const best = standout(partners), known = new Map(partners.map(item => [core[item.index]!.id, item]));
    const plan = target !== null && first >= 0 ? book.read(first, core.findIndex(card => card.id === target)) : null;
    const stays = plan && new Set(plan.hand.map(card => card.id));
    this.active = Math.min(this.active, Math.max(0, hand.length - 1));
    hand.forEach((card, index) => {
      const el = this.cards.get(card.id) ?? this.make(card);
      const [x, y] = slotAt(layout, index), place = `${x}px ${y}px`;
      if (el.style.translate !== place) el.style.translate = place;
      const item = known.get(card.id), chain = item?.preview?.chain ?? 0, by = item?.preview?.by ?? 'same';
      const look = ['hc'];
      if (el.classList.contains('rise')) look.push('rise');
      if (card.id === pick) look.push('pick');
      if (picker.mode === 'drag' && card.id === pick) look.push('drag');
      if (plan) look.push(stays!.has(card.id) ? 'dim' : 'gone', ...card.id === target ? ['aim'] : []);
      else if (item) { look.push('lit'); if (item.index === best) look.push('best'); }
      else if (first >= 0 && card.id !== pick) look.push('dim');
      if (this.hint?.includes(card.id) && !plan) look.push('hint');
      put(el, 'class', look.join(' '));
      const mark = item && !plan ? `${chain}/${by}/${item.index === best ? 1 : 0}` : '';
      if (el.dataset.mark !== mark) {
        el.dataset.mark = mark;
        el.querySelectorAll('.link, .art').forEach(node => node.remove());
        if (mark) el.append(html(`<span class="link ${chain >= 3 ? 'hot' : ''}">${chain ? chain + ' 連' : '…'}</span>`));
        if (mark && by !== 'same') el.append(html(`<span class="art" data-by="${by}">${icon(by === 'sword' ? 'sword' : 'thunder')}</span>`));
      }
      put(el, 'aria-label', [cardName(this.host.boss, card.color), `第 ${index + 1} 張，共 ${hand.length} 張`, index < defense ? '框內' : '框外',
        card.mark?.label, card.id === pick && '已選取', item && (chain ? `可以配，打 ${chain} 連` : '可以配'), item && byPower[by] && '靠' + byPower[by],
        item && item.index === best && '最高', first >= 0 && !item && card.id !== pick && '不能配', this.hint?.includes(card.id) && '提示'].filter(Boolean).join('，'));
      put(el, 'aria-pressed', String(card.id === pick));
      put(el, 'tabindex', index === this.active ? '0' : '-1');
      put(el, 'data-slot', String(index));
    });
    const ids = new Set(hand.map(card => card.id));
    for (const [id, el] of this.cards) if (!ids.has(id)) { this.cards.delete(id); el.remove(); }
    // 打掉的牌若正好拿著鍵盤焦點，交給同一個位置補上來的那張。
    if (this.keys && !this.moving && live && document.activeElement === document.body) this.focusCard(this.active);
  }

  private make(card: Shown) {
    const el = html<HTMLButtonElement>(`<button class="hc" data-id="${card.id}" data-kind="${kinds[card.color]}"><span class="face">${face(card.color)}</span></button>`);
    if (card.mark) el.append(html(`<span class="seal" aria-hidden="true">${card.mark.icon}</span>`));
    this.cards.set(card.id, el);
    // 網頁順序也照牌序，螢幕閱讀器才會依序唸。
    const next = [...this.cards.keys()].find(id => id > card.id);
    this.el.insertBefore(el, next === undefined ? null : this.cards.get(next)!);
    return el;
  }

  private backKey = '';
  /** 防禦框、空格，以及上排接到下排的繩帶。 */
  private drawBack(defense: number, count: number) {
    const { cw, ch, gapX, gapY, per, rows, w, h } = this.layout, safe = count <= defense;
    const key = [cw, per, rows, w, defense, safe].join();
    if (key === this.backKey) return;
    this.backKey = key;
    let art = '';
    if (rows > 1) for (let row = 0; row < rows - 1; row++) {
      const top = row * (ch + gapY), a = top + ch / 2, b = top + ch + gapY / 2, c = top + ch * 1.5 + gapY, right = w + 11;
      const path = `M${w - 4} ${a}H${right - 6}Q${right} ${a} ${right} ${a + 7}V${b - 5}Q${right} ${b} ${right - 6} ${b}H-5Q-11 ${b} -11 ${b + 6}V${c - 6}Q-11 ${c} -7 ${c}H-5`;
      art += `<path class="rope" d="${path}"/><path class="cord" d="${path}"/><path class="flow" d="${path}"/><path class="tip" d="M-9 ${c - 7}L3 ${c}L-9 ${c + 7}Z"/>`;
    }
    for (let row = 0; row * per < defense && row < rows; row++) {
      const cells = Math.min(per, defense - row * per), wide = cells * cw + (cells - 1) * gapX + 8, tall = ch + 8, top = row * (ch + gapY) - 4, q = 11;
      const box = `M${q - 4} ${top}H${wide - q - 4}L${wide - 4} ${top + q}V${top + tall - q}L${wide - q - 4} ${top + tall}H${q - 4}L-4 ${top + tall - q}V${top + q}Z`;
      art += `<path class="fort-rim" d="${box}"/><path class="fort" d="${box}"/>`;
      for (let cell = 0; cell < cells; cell++) art += `<rect class="cell" x="${cell * (cw + gapX) + 4}" y="${top + 8}" width="${cw - 8}" height="${ch - 8}" rx="4"/>`;
    }
    this.back.innerHTML = `<svg class="${safe ? 'safe' : ''}" width="${w}" height="${h}" aria-hidden="true">${art}</svg>`;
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
      if (why) this.host.notice(why);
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
      if (event.pointerId !== this.pointer?.id) return;
      this.pointer = null;
      this.lastUp = performance.now();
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
      if (why) this.host.notice(why);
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
    return phase === 'play' && row.state === 'offer' ? '這波配完了' : null;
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
