import { html } from '../ui/dom';
import type { AidBook, AidPreview } from './aid';
import { cardImage, layers, mendTag, sealed } from './faces';
import { bosses, cardName, kinds } from './facts';
import { fortArt } from './fort';
import { type Frame, type HandLayout, layoutHand, slotAt } from './layout';
import type { BattleSession } from './session';
import { battleOf } from '../bosses/battle';
import { gatherKey, gatherMark, gatherOf, gatherSaid } from './show/gather';
import { moonKey, moonMark, moonSaid } from './show/lunar';
import { favored, forecastOf, shine } from './show/weather';
import type { Web } from './show/web';
import { casingOf, crack, linkBody } from './show/casing';
import { FlowBed, flowOf, zoneOf } from './show/flow';

export interface RescueHost {
  readonly boss: Parameters<typeof cardName>[0];
  readonly web?: Web | null;
  /** 確定要斬這一張（代號）。 */
  cut(id: number): void;
  changed(): void;
}

/**
 * 選援護斬的牌：把求援那一席的牌放到手牌的位置。援護整場只有一次，所以第一下只選起來看結果，
 * 同一張再點一次（或按「斬！」）才出手。
 */
export class Rescue {
  readonly el = html(`<div class="hand rescue" role="group" hidden><div class="hand-back"></div></div>`);
  seat: number | null = null;
  pick: number | null = null;
  layout: HandLayout;
  private over: number | null = null;
  private active = 0;
  private frame: Frame = { width: 844, height: 390, left: 18, right: 18, bottom: 14 };
  private readonly cards = new Map<number, HTMLButtonElement>();
  /** 她的流沙也看得到範圍，斬掉哪一張才有得選。援護斬不會讓流沙移動。 */
  private readonly sand: FlowBed;

  constructor(private readonly session: BattleSession, private readonly book: AidBook, private readonly host: RescueHost) {
    this.layout = layoutHand(8, 6, this.frame);
    this.sand = new FlowBed(host.boss);
    if (flowOf(host.boss)) { this.el.querySelector('.hand-back')!.after(this.sand.bed); this.el.append(this.sand.rim); }
    const at = (event: Event) => { const card = (event.target as Element).closest<HTMLElement>('.hc'); return card ? Number(card.dataset.id) : null; };
    const look = (id: number | null) => { if (this.over !== id) { this.over = id; host.changed(); } };
    this.el.addEventListener('pointerover', event => { if (event.pointerType === 'mouse') look(at(event)); });
    this.el.addEventListener('pointerleave', () => look(null));
    this.el.addEventListener('contextmenu', event => event.preventDefault());
    this.el.addEventListener('click', event => {
      const id = at(event);
      if (id === null) return;
      if (this.pick === id) return host.cut(id);
      this.pick = id; this.over = null; this.active = this.index(id);
      host.changed();
    });
  }

  private get hand() { return this.seat === null ? [] : this.session.battle.state().rows[this.seat]!.hand; }
  index(id: number) { return this.hand.findIndex(card => card.id === id); }
  /** 正在看的那張的結果：滑鼠停著的優先，再來是選起來的。 */
  get plan(): AidPreview | null {
    const id = this.over ?? this.pick, index = id === null ? -1 : this.index(id);
    return this.seat === null || index < 0 ? null : this.book.read(this.seat, index);
  }

  /** 該斬哪一張：選起來的就是它，再點一次就斬；還沒選就挑連最多、框外剩最少的。還沒全部算完是 null。 */
  get advised(): number | null {
    const { seat, hand } = this;
    if (seat === null || this.pick !== null) return this.pick;
    const plans = hand.map((_, index) => this.book.peek(seat, index));
    if (!plans.length || plans.includes(undefined)) return null;
    const worth = (plan: AidPreview | null | undefined) => plan ? plan.chain * 100 - plan.outside : -Infinity;
    return hand[plans.reduce((top, plan, index) => worth(plan) > worth(plans[top]) ? index : top, 0)]!.id;
  }

  open(seat: number, name: string) {
    this.close();
    this.seat = seat;
    this.el.hidden = false;
    this.el.ariaLabel = `${name}的牌，選一張斬`;
    this.fit();
  }
  close() {
    this.seat = this.pick = this.over = null; this.active = 0;
    this.el.hidden = true;
    for (const card of this.cards.values()) card.remove();
    this.cards.clear();
  }
  fit(frame = this.frame) {
    this.frame = frame;
    if (this.seat !== null) this.layout = layoutHand(this.hand.length, this.session.battle.state().rows[this.seat]!.defense, frame);
  }
  /** 每格算一點，傳回要不要重畫。 */
  work(budget: number) { return this.seat !== null && this.book.work(this.seat, this.hand.length, budget); }

  render() {
    const { seat, hand, layout } = this;
    if (seat === null) return;
    const { defense } = this.session.battle.state().rows[seat]!, css = this.el.style, { plan } = this, shown = this.over ?? this.pick, stays = plan && new Set(plan.hand.map(card => card.id));
    css.setProperty('--cw', layout.cw + 'px'); css.setProperty('--ch', layout.ch + 'px');
    css.left = layout.x + 'px'; css.top = layout.y + 'px'; css.width = layout.w + 'px'; css.height = layout.h + 'px';
    this.el.querySelector('.hand-back')!.innerHTML = fortArt(layout, defense, hand.length <= defense);
    const zone = zoneOf(this.host.boss, hand);
    this.sand.render(layout, zone);
    this.el.classList.toggle('flow-idle', !!zone && zone.from === zone.to);
    const chains = hand.map((_, index) => this.book.peek(seat, index)?.chain), top = Math.max(1, ...chains.map(chain => chain ?? 0)), over = layers(this.host.boss, hand);
    const sky = forecastOf(this.host.boss, this.session.shown)?.now;
    hand.forEach((card, index) => {
      let el = this.cards.get(card.id);
      if (!el) {
        el = html<HTMLButtonElement>(`<button class="hc" data-id="${card.id}" data-kind="${kinds[card.color]}"><span class="face"><img src="${cardImage(this.host.boss, card.color)}" alt="" draggable="false"></span>${
          card.mark && !this.host.web ? sealed(this.host.boss, card.mark.icon) : ''}<span class="link"></span></button>`);
        this.cards.set(card.id, el);
        this.sand.rim.isConnected ? this.sand.rim.before(el) : this.el.append(el);
      }
      shine(el, sky, card.color);
      const knot = this.host.web?.knot(card.id);
      if (this.host.web && (el.dataset.seal ?? '') !== (knot?.key ?? '')) { el.dataset.seal = knot?.key ?? ''; el.querySelector('.knot')?.remove(); if (knot) el.append(html(knot.html)); }
      const casing = casingOf(this.host.boss, card.mark?.icon), breaking = !!casing && !!plan && !stays!.has(card.id), freed = this.book.peek(seat, index)?.freed ?? 0;
      crack(el, casing, breaking, battleOf(this.host.boss).mechanic?.marks?.[card.mark?.icon ?? '']?.image);
      const chain = chains[index], best = top > 1 && chain === top, [x, y] = slotAt(layout, index);
      el.style.translate = `${x}px ${y}px`;
      el.style.setProperty('--over', String(over[index] ?? ''));
      el.className = ['hc', card.id === this.pick && 'pick', ...plan ? [stays!.has(card.id) ? 'dim' : 'gone', card.id === shown && 'aim'] : ['lit', best && 'best'], over[index] && 'marked', casing && 'cased', freed && !plan && 'frees'].filter(Boolean).join(' ');
      const link = el.querySelector<HTMLElement>('.link')!;
      const body = linkBody(this.host.boss, chain, plan ? 0 : freed, layout.cw);
      if (link.dataset.body !== body) { link.dataset.body = body; link.innerHTML = body; }
      link.classList.toggle('hot', !!chain && chain >= 3);
      // 看結果時，正在看的那一張寫首領會回幾血。
      const heal = plan && card.id === shown ? plan.heal ?? 0 : 0;
      if ((el.dataset.heal ?? '0') !== String(heal)) { el.dataset.heal = String(heal); el.querySelector('.mend')?.remove(); if (heal) el.append(html(mendTag(this.host.boss, heal))); }
      const gathered = plan ? undefined : this.book.peek(seat, index)?.gathered, way = gathered ? gatherOf(this.host.boss) : undefined, lunar = plan ? undefined : this.book.peek(seat, index)?.moon, gains = way ? gatherKey(gathered) : moonKey(lunar);
      if ((el.dataset.gather ?? '') !== gains) { el.dataset.gather = gains; el.querySelector('.gather')?.remove(); if (way) el.append(html(gatherMark(way, gathered!))); else if (lunar) el.append(html(moonMark(this.host.boss, lunar))); }
      el.ariaLabel = [cardName(this.host.boss, card.color), `第 ${index + 1} 張，共 ${hand.length} 張`, index < defense ? '框內' : '框外', favored(sky, card.color) && '威力上升', this.host.web ? knot?.say : card.mark?.label,
        chain && `斬這張打 ${chain} 連`, best && '最高', freed && `破冰 ${freed} 張`, way && gatherSaid(way, gathered!), lunar && moonSaid(lunar), heal && `會讓${bosses[this.host.boss].short}回 ${heal} 血`, card.id === this.pick && '已選取，再按一次就斬'].filter(Boolean).join('，');
      el.ariaPressed = String(card.id === this.pick);
      el.tabIndex = index === this.active ? 0 : -1;
    });
  }

  /** 方向鍵移動，傳回有沒有用到這個鍵。 */
  key(event: KeyboardEvent): boolean {
    const { per } = this.layout, { length } = this.hand, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -per, ArrowDown: per }[event.key];
    if (!step || !length) return false;
    const inside = this.el.contains(document.activeElement), next = this.active + step;
    if (inside) this.active = next >= 0 && next < length ? next : Math.abs(step) === 1 ? (next + length) % length : this.active;
    this.focus();
    return true;
  }
  focus() {
    const card = this.hand[this.active];
    if (!card) return;
    this.over = card.id;
    this.cards.get(card.id)?.focus({ preventScroll: true });
    this.host.changed();
  }
}
